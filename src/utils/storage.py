"""
Canonical storage & path resolution utilities for Value Investing Alpha.

Provides resilient fallback from external bulk storage (e.g. /Volumes/T3/edgartools)
to local repo output/ directories when external drives are disconnected,
and centralizes paths for company_data.csv, users.json, and edgar cache.
"""

import io
import logging
import os
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd

logger = logging.getLogger(__name__)

_REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
DEFAULT_OUTPUT_DIR = os.path.join(_REPO_ROOT, "output")

# Per-path cache keyed by (abs_path) -> {"stat_key": (st_ino, st_mtime_ns, st_size), "df": DataFrame, "records": list, "meta": dict}
_csv_cache_by_path: Dict[str, Dict[str, Any]] = {}


def is_path_available(path: str) -> bool:
    """
    Return True if `path` exists and is writable, or can be safely created
    without attempting to create an unmounted volume root (e.g. /Volumes/T3).
    """
    if not path:
        return False
    abs_path = os.path.abspath(path)
    if os.path.exists(abs_path):
        return os.access(abs_path, os.W_OK)

    cur = abs_path
    while cur and not os.path.exists(cur):
        parent = os.path.dirname(cur)
        if parent == cur:
            break
        cur = parent

    # Never attempt to mkdir directly under / or external mount roots
    if cur in ("/", "/Volumes", "/mnt", "/media"):
        return False
    return os.access(cur, os.W_OK)


def resolve_edgar_paths(
    preferred_data_dir: Optional[str] = None,
    preferred_cache_dir: Optional[str] = None,
) -> Tuple[str, str, bool]:
    """
    Resolve (edgar_data_dir, edgar_cache_dir, using_external_storage).

    If `preferred_data_dir` (e.g. /Volumes/T3/edgartools) is mounted and accessible,
    returns its data & cache subdirectories without double-nesting `/data/data`.
    Otherwise, gracefully falls back to `output/edgar_data` and `output/edgar_cache`.
    """
    env_data = preferred_data_dir or os.getenv("EDGAR_LOCAL_DATA_DIR")
    env_cache = preferred_cache_dir or (None if preferred_data_dir else os.getenv("EDGAR_CACHE_DIR"))

    using_external = False
    data_dir = None
    cache_dir = None

    if env_data and is_path_available(env_data):
        clean = os.path.abspath(env_data).rstrip("/")
        if os.path.basename(clean) == "data":
            data_dir = clean
            cache_dir = os.path.join(os.path.dirname(clean), "cache")
        else:
            data_dir = os.path.join(clean, "data") if os.path.exists(os.path.join(clean, "data")) or not os.path.exists(clean) else clean
            cache_dir = os.path.join(clean, "cache")
        using_external = True
    else:
        if env_data:
            logger.warning(
                f"Configured EDGAR_LOCAL_DATA_DIR '{env_data}' is not mounted or writable. "
                f"Falling back to local '{DEFAULT_OUTPUT_DIR}/edgar_data' + live SEC queries."
            )
        data_dir = os.path.join(DEFAULT_OUTPUT_DIR, "edgar_data")
        cache_dir = os.path.join(DEFAULT_OUTPUT_DIR, "edgar_cache")

    if env_cache and is_path_available(env_cache):
        cache_dir = os.path.abspath(env_cache)

    os.makedirs(data_dir, exist_ok=True)
    os.makedirs(cache_dir, exist_ok=True)
    return data_dir, cache_dir, using_external


def get_company_data_csv() -> str:
    """Return the canonical path to company_data.csv, checking standard locations."""
    env_csv = os.getenv("SCREENER_CSV_PATH", "").strip()
    candidates = ([env_csv] if env_csv else []) + [
        os.path.join(DEFAULT_OUTPUT_DIR, "company_data.csv"),
        "output/company_data.csv",
        "output/data/data/company_data.csv",
        "output/data/company_data.csv",
    ]
    for path in candidates:
        if path and os.path.exists(path) and os.path.getsize(path) > 100:
            return path
    return env_csv or os.path.join(DEFAULT_OUTPUT_DIR, "company_data.csv")


def _detect_csv_delimiter(sample_text: str) -> str:
    """Detect whether a CSV header uses comma, semicolon, or tab."""
    first_line = ""
    for line in sample_text.splitlines():
        stripped = line.strip()
        if stripped:
            first_line = stripped
            break
    if not first_line:
        return ","
    counts = {",": first_line.count(","), ";": first_line.count(";"), "\t": first_line.count("\t")}
    best = max(counts, key=lambda ch: counts[ch])
    return best if counts[best] > 0 else ","


def read_company_data_frame(
    csv_path: Optional[str] = None,
    max_retries: int = 3,
) -> Tuple[Optional[pd.DataFrame], Optional[str], Dict[str, Any]]:
    """
    Resiliently read company_data.csv (handles GCS FUSE overwrite retries/ESTALE,
    UTF-8 BOM, Excel cp1252/latin-1 encodings, semicolon/tab delimiters, and
    malformed lines without silently discarding all rows).

    Caches per absolute path keyed by (st_ino, st_mtime_ns, st_size) so overwrites
    are detected immediately on every request. If a transient read/parse failure
    occurs after a previous valid load of the same path, serves the last-known-good
    DataFrame and surfaces the error message in metadata/return value.
    """
    path = csv_path or get_company_data_csv()
    abs_path = os.path.abspath(path)
    meta: Dict[str, Any] = {
        "path": path,
        "mtime": None,
        "size_bytes": 0,
        "encoding": None,
        "delimiter": None,
        "columns_preview": [],
        "using_last_known_good": False,
    }

    if not path or not os.path.isfile(path):
        cached = _csv_cache_by_path.get(abs_path)
        if cached:
            cached_meta = dict(cached["meta"])
            cached_meta["using_last_known_good"] = True
            return cached["df"], f"CSV file temporarily missing: {path}", cached_meta
        return None, f"CSV file not found: {path}", meta

    last_exc: Optional[Exception] = None
    raw_bytes: Optional[bytes] = None
    stat_key: Optional[Tuple[int, int, int]] = None

    for attempt in range(max_retries):
        try:
            st = os.stat(path)
            stat_key = (st.st_ino, st.st_mtime_ns, st.st_size)
            meta["size_bytes"] = st.st_size
            meta["mtime"] = datetime.fromtimestamp(st.st_mtime, tz=timezone.utc).isoformat()

            cached = _csv_cache_by_path.get(abs_path)
            if cached and cached.get("stat_key") == stat_key:
                return cached["df"], None, dict(cached["meta"])

            if st.st_size == 0:
                raise OSError("CSV file is empty (possible mid-upload overwrite)")

            with open(path, "rb") as fh:
                raw_bytes = fh.read()
            if not raw_bytes.strip():
                raise OSError("CSV file contains only whitespace")
            break
        except OSError as exc:
            last_exc = exc
            if attempt < max_retries - 1:
                time.sleep(0.1 * (attempt + 1))

    if raw_bytes is None:
        err_msg = f"Failed reading CSV '{path}' after {max_retries} attempt(s): {last_exc}"
        logger.error(err_msg)
        cached = _csv_cache_by_path.get(abs_path)
        if cached:
            cached_meta = dict(cached["meta"])
            cached_meta["using_last_known_good"] = True
            return cached["df"], err_msg, cached_meta
        return None, err_msg, meta

    df: Optional[pd.DataFrame] = None
    chosen_encoding: Optional[str] = None
    chosen_delim: Optional[str] = None
    parse_errors: List[str] = []

    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            decoded = raw_bytes.decode(enc)
        except UnicodeDecodeError as exc:
            parse_errors.append(f"{enc}: {exc}")
            continue
        delim = _detect_csv_delimiter(decoded[:8192])
        try:
            candidate = pd.read_csv(io.StringIO(decoded), sep=delim, low_memory=False)
            df = candidate
            chosen_encoding = enc
            chosen_delim = delim
            break
        except pd.errors.ParserError as exc:
            logger.warning("Strict CSV parse failed for %s (%s, sep=%r): %s; retrying with on_bad_lines='skip'", path, enc, delim, exc)
            try:
                candidate = pd.read_csv(io.StringIO(decoded), sep=delim, on_bad_lines="skip", low_memory=False)
                df = candidate
                chosen_encoding = enc
                chosen_delim = delim
                break
            except Exception as inner_exc:
                parse_errors.append(f"{enc}/{delim!r}: {inner_exc}")
        except Exception as exc:
            parse_errors.append(f"{enc}/{delim!r}: {exc}")

    if df is None or df.empty:
        err_msg = (
            f"Could not parse valid rows from CSV '{path}'"
            + (f" ({'; '.join(parse_errors[:3])})" if parse_errors else " (0 data rows)")
        )
        logger.error(err_msg)
        cached = _csv_cache_by_path.get(abs_path)
        if cached:
            cached_meta = dict(cached["meta"])
            cached_meta["using_last_known_good"] = True
            return cached["df"], err_msg, cached_meta
        return None, err_msg, meta

    df.columns = [str(c).lstrip("\ufeff").strip() for c in df.columns]
    meta["encoding"] = chosen_encoding
    meta["delimiter"] = chosen_delim
    meta["columns_preview"] = list(df.columns[:15])

    records = df.to_dict(orient="records")
    _csv_cache_by_path[abs_path] = {
        "stat_key": stat_key,
        "df": df,
        "records": records,
        "meta": meta,
    }
    return df, None, dict(meta)


def read_company_data_csv(
    csv_path: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], Optional[str], Dict[str, Any]]:
    """Return (records_list, error_message_or_none, metadata) for company_data.csv."""
    path = csv_path or get_company_data_csv()
    abs_path = os.path.abspath(path)
    df, err, meta = read_company_data_frame(path)
    if df is None:
        return [], err, meta
    cached = _csv_cache_by_path.get(abs_path)
    if cached and cached.get("df") is df:
        return list(cached["records"]), err, meta
    return df.to_dict(orient="records"), err, meta


def clear_company_data_cache() -> None:
    """Clear the in-memory CSV stat cache (primarily for tests)."""
    _csv_cache_by_path.clear()


def get_users_file() -> str:
    """Return canonical path for local users.json inside output/."""
    os.makedirs(DEFAULT_OUTPUT_DIR, exist_ok=True)
    return os.path.join(DEFAULT_OUTPUT_DIR, "users.json")
