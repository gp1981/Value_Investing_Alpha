from fastapi import APIRouter
import sys
import os

from src.utils.storage import get_company_data_csv, read_company_data_frame

router = APIRouter(prefix="/health", tags=["Health"])

def get_cache_file() -> str:
    return get_company_data_csv()

@router.get("")
def health_check():
    """System health check and runtime status (for Cloud Run probes)."""
    return {
        "status": "healthy",
        "service": "Value Investing Alpha API",
        "python_version": sys.version.split(" ")[0],
        "sec_identity_set": bool(os.getenv("EDGAR_IDENTITY")),
        "cache_dir_set": bool(os.getenv("EDGAR_LOCAL_DATA_DIR"))
    }

@router.get("/storage")
def storage_status():
    """Detailed cache and local storage telemetry for UI status indicators."""
    storage_dir = os.getenv("EDGAR_LOCAL_DATA_DIR", "output")
    cache_path = get_cache_file()
    cache_exists = os.path.exists(cache_path)
    cached_count = 0
    valid_tickers_count = 0
    file_size_kb = 0.0
    load_error = None
    meta = {}

    if cache_exists:
        try:
            file_size_kb = round(os.path.getsize(cache_path) / 1024, 1)
        except OSError as exc:
            load_error = f"stat failed: {exc}"
        df, read_err, meta = read_company_data_frame(cache_path)
        if read_err:
            load_error = read_err
        if df is not None and not df.empty:
            cached_count = len(df)
            ticker_col = next(
                (c for c in df.columns if str(c).strip().lower() in ("ticker", "symbol")),
                None,
            )
            if ticker_col:
                valid_tickers_count = int(
                    df[ticker_col]
                    .dropna()
                    .astype(str)
                    .str.strip()
                    .replace({"": None, "nan": None, "NaN": None, "UNKNOWN": None})
                    .notna()
                    .sum()
                )

    return {
        "status": "online",
        "storage_dir": storage_dir,
        "cache_file": cache_path,
        "cache_exists": cache_exists,
        "cached_tickers_count": cached_count,
        "valid_tickers_count": valid_tickers_count,
        "cache_size_kb": file_size_kb,
        "cache_mtime": meta.get("mtime"),
        "csv_encoding": meta.get("encoding"),
        "csv_delimiter": meta.get("delimiter"),
        "columns_preview": meta.get("columns_preview", []),
        "using_last_known_good": bool(meta.get("using_last_known_good", False)),
        "load_error": load_error,
        "sec_identity": os.getenv("EDGAR_IDENTITY", "Default configured")
    }
