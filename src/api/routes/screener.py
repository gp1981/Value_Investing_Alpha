from fastapi import APIRouter, Depends, Query, HTTPException, Response
from typing import Optional, List
import os
import io
import json
import logging
import math
import re
import pandas as pd
from datetime import datetime, timezone

from src.api.schemas.screener import ScreenerRunRequest, ScreenerResultsResponse, ScreenerStockItem
from src.api.deps import get_screener, get_integrator
from src.engine.screener import Screener, is_financial_or_invalid
from src.engine.integrator import DataIntegrator
from src.utils.excel_exporter import ExcelExporter

from src.api.routes.auth import require_data_user
from src.utils.storage import get_company_data_csv, read_company_data_csv

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix="/api/screener",
    tags=["Screener"],
    dependencies=[Depends(require_data_user)],
)

def get_cache_file() -> str:
    """Find the best available company_data.csv cache file."""
    return get_company_data_csv()

def _df_row_to_stock_item(row: dict, rank: int) -> ScreenerStockItem:
    """Helper to convert a dataframe dictionary row into a ScreenerStockItem."""
    ebit = float(row.get("ebit", 0.0) or 0.0)
    market_cap = float(row.get("market_cap", 0.0) or 0.0)
    ev = float(row.get("enterprise_value", market_cap) or market_cap)
    
    # Ratios
    ey = float(row.get("earnings_yield", 0.0) or 0.0)
    roc = float(row.get("return_on_capital", 0.0) or 0.0)
    if ey == 0.0 and ev > 0 and ebit > 0:
        ey = ebit / ev

    raw_shares = float(row.get("shares_outstanding", 0.0) or 0.0)
    shares = raw_shares if math.isfinite(raw_shares) and raw_shares > 0 else None
    raw_price = float(row.get("price", 0.0) or 0.0)
    price = raw_price if math.isfinite(raw_price) and raw_price > 0 else None
    
    # Greenwald / EPV estimates
    epv_total = float(row.get("epv", 0.0) or 0.0)
    epv_per_share = epv_total / shares if epv_total > 0 and shares is not None else None
    
    rep_val = float(row.get("reproduction_value", 0.0) or 0.0)
    rep_per_share = rep_val / shares if rep_val > 0 and shares is not None else None
    
    epv_mos = None
    if price is not None and epv_per_share is not None and epv_per_share > 0:
        epv_mos = (epv_per_share - price) / epv_per_share

    sic = row.get("sic_code", None)
    if pd.isna(sic) or sic == "":
        sic = None
    else:
        try:
            sic = int(float(sic))
        except (ValueError, TypeError):
            sic = None

    # FCFF TTM & Market Cap / FCFF Payback ratios
    # FCFF = CFO - Interest*(1 - TaxRate) - CapEx (when FCF not directly reported)
    ocf = float(row.get("operating_cash_flow", 0.0) or 0.0)
    capex = float(row.get("capex", 0.0) or 0.0)
    interest_exp = float(row.get("interest_expense_ttm", 0.0) or 0.0)
    tax_exp = float(row.get("income_tax_expense_ttm", 0.0) or 0.0)
    pretax = ebit - interest_exp
    eff_tax = max(0.0, min(0.35, tax_exp / pretax)) if pretax > 0 and tax_exp > 0 else 0.25

    raw_fcf = float(row.get("free_cash_flow", 0.0) or 0.0)
    if ocf != 0:
        fcff_ttm = ocf - abs(capex)
    elif raw_fcf != 0:
        fcff_ttm = raw_fcf
    else:
        fcff_ttm = 0.0

    mc_to_fcff_ttm = round(market_cap / fcff_ttm, 1) if fcff_ttm > 0 and market_cap > 0 else None
    raw_fcff_5y = float(row.get("fcff_5y_avg", 0.0) or 0.0)
    mc_to_fcff_5y_avg = round(market_cap / raw_fcff_5y, 1) if raw_fcff_5y > 0 and market_cap > 0 else None

    return ScreenerStockItem(
        rank=rank,
        ticker=str(row.get("ticker", "UNKNOWN")),
        company_name=str(row.get("company_name", row.get("ticker", "N/A"))),
        sector=str(row.get("sector", row.get("industry", "N/A"))),
        sic_code=sic,
        price=round(price, 2) if price is not None else None,
        market_data_retrieved_at=(
            None if pd.isna(row.get("market_data_retrieved_at"))
            else str(row.get("market_data_retrieved_at"))
        ),
        market_data_status=(
            None if pd.isna(row.get("market_data_status"))
            else str(row.get("market_data_status"))
        ),
        market_cap=round(market_cap, 2),
        enterprise_value=round(ev, 2),
        ebit=round(ebit, 2),
        earnings_yield=round(ey, 4),
        return_on_capital=round(roc, 4),
        magic_formula_rank=int(row.get("magic_formula_rank", rank) or rank),
        reproduction_value_per_share=round(rep_per_share, 2) if rep_per_share is not None else None,
        epv_per_share=round(epv_per_share, 2) if epv_per_share is not None else None,
        epv_margin_of_safety=round(epv_mos, 4) if epv_mos is not None else None,
        traffic_light=str(row.get("traffic_light", "YELLOW")),
        wc_anomaly=str(row.get("wc_anomaly_signal", "NORMAL")),
        fcff_ttm=round(fcff_ttm, 2) if fcff_ttm != 0 else None,
        mc_to_fcff_ttm=mc_to_fcff_ttm,
        mc_to_fcff_5y_avg=mc_to_fcff_5y_avg,
    )

def _get_fallback_sample_data() -> List[dict]:
    """Generates a high-quality baseline sample for immediate terminal preview."""
    return [
        {
            "ticker": "AAPL",
            "company_name": "Apple Inc.",
            "sector": "Technology",
            "sic_code": 3571,
            "price": 225.50,
            "market_cap": 3450000000000.0,
            "enterprise_value": 3520000000000.0,
            "ebit": 123000000000.0,
            "earnings_yield": 0.0349,
            "return_on_capital": 0.5820,
            "magic_formula_rank": 1,
            "shares_outstanding": 15300000000,
            "epv": 922500000000.0,
            "reproduction_value": 350000000000.0,
            "traffic_light": "GREEN",
            "wc_anomaly_signal": "NORMAL"
        },
        {
            "ticker": "MSFT",
            "company_name": "Microsoft Corporation",
            "sector": "Technology",
            "sic_code": 7372,
            "price": 420.25,
            "market_cap": 3120000000000.0,
            "enterprise_value": 3150000000000.0,
            "ebit": 109000000000.0,
            "earnings_yield": 0.0346,
            "return_on_capital": 0.4210,
            "magic_formula_rank": 2,
            "shares_outstanding": 7430000000,
            "epv": 817500000000.0,
            "reproduction_value": 410000000000.0,
            "traffic_light": "GREEN",
            "wc_anomaly_signal": "NORMAL"
        },
        {
            "ticker": "GOOGL",
            "company_name": "Alphabet Inc.",
            "sector": "Communication Services",
            "sic_code": 7370,
            "price": 178.10,
            "market_cap": 2210000000000.0,
            "enterprise_value": 2110000000000.0,
            "ebit": 95000000000.0,
            "earnings_yield": 0.0450,
            "return_on_capital": 0.3650,
            "magic_formula_rank": 3,
            "shares_outstanding": 12400000000,
            "epv": 712500000000.0,
            "reproduction_value": 380000000000.0,
            "traffic_light": "GREEN",
            "wc_anomaly_signal": "NORMAL"
        },
        {
            "ticker": "TXN",
            "company_name": "Texas Instruments Inc.",
            "sector": "Semiconductors",
            "sic_code": 3674,
            "price": 195.40,
            "market_cap": 178000000000.0,
            "enterprise_value": 182000000000.0,
            "ebit": 6500000000.0,
            "earnings_yield": 0.0357,
            "return_on_capital": 0.2850,
            "magic_formula_rank": 4,
            "shares_outstanding": 911000000,
            "epv": 48750000000.0,
            "reproduction_value": 32000000000.0,
            "traffic_light": "YELLOW",
            "wc_anomaly_signal": "NORMAL"
        }
    ]

def _parse_clean_float(val, default: float = 0.0) -> float:
    """Safely parse numbers that may contain commas, spaces, %, or Excel error tokens."""
    if val is None or pd.isna(val):
        return default
    if isinstance(val, (int, float)):
        return float(val) if pd.notna(val) else default
    s = str(val).strip()
    if s in ("", "nan", "NaN", "None", "#DIV/0!", "#N/A", "#VALUE!", "#REF!", "N/A", "-"):
        return default
    s = s.replace(",", "").replace("$", "").replace("%", "").strip()
    try:
        return float(s)
    except (ValueError, TypeError):
        return default


def _normalize_csv_row(row: dict) -> dict:
    """Map CSV column names (Python pipeline or Excel-exported) to canonical internal keys."""
    # Strip whitespace and UTF-8 BOM from all column headers
    out = {
        str(k).lstrip("\ufeff").strip(): v
        for k, v in row.items()
    }

    mapping = {
        "ROC (%)": "return_on_capital",
        "Return On Capital (%)": "return_on_capital",
        "EY (%)": "earnings_yield",
        "Earnings Yield (%)": "earnings_yield",
        "Magic Formula Rank": "magic_formula_rank",
        "Magic Rank": "magic_formula_rank",
        "Repro Value": "reproduction_value",
        "EPV": "epv",
        "DCF Intrinsic": "dcf_intrinsic",
        "Output": "traffic_light",
        "WC Anomaly": "wc_anomaly_signal",
        "WC Anomaly Signal": "wc_anomaly_signal",
        "Ticker": "ticker",
        "Company Name": "company_name",
        "SIC": "sic_code",
        "Industry": "sector",
        "Price": "price",
        "Current Price": "price",
        "Shares Outstanding": "shares_outstanding",
        "Shares Outstanding (Period-End / Diluted)": "shares_outstanding",
        "Market Data Retrieved At": "market_data_retrieved_at",
        "Market Data Status": "market_data_status",
        "last_updated": "market_data_retrieved_at",
        "market_data_timestamp": "market_data_retrieved_at",
        "ebit_ttm": "ebit",
        "free_cash_flow_ttm": "free_cash_flow",
        "operating_cash_flow_ttm": "operating_cash_flow",
        "capex_ttm": "capex",
    }

    pct_keys = {"return_on_capital", "earnings_yield"}
    num_keys = {
        "ebit", "free_cash_flow", "operating_cash_flow", "capex",
        "total_debt", "cash_and_equivalents", "total_assets", "total_liabilities",
        "revenue_ttm", "interest_expense_ttm", "income_tax_expense_ttm",
        "reproduction_value", "epv", "dcf_intrinsic", "market_cap", "enterprise_value",
        "price", "shares_outstanding",
    }

    for csv_col, internal_key in mapping.items():
        if csv_col in out and (internal_key not in out or out[internal_key] is None or pd.isna(out[internal_key])):
            val = out[csv_col]
            if internal_key in pct_keys:
                out[internal_key] = _parse_clean_float(val, 0.0) / 100.0
            elif internal_key in num_keys:
                out[internal_key] = _parse_clean_float(val, 0.0)
            else:
                out[internal_key] = val

    # Handle Excel "Market Cap MUSD" column (in millions of USD)
    if ("market_cap" not in out or _parse_clean_float(out.get("market_cap"), 0.0) == 0.0) and "Market Cap MUSD" in out:
        out["market_cap"] = _parse_clean_float(out.get("Market Cap MUSD"), 0.0) * 1_000_000.0

    sic_code = out.get("sic_code")
    if isinstance(sic_code, str) and sic_code.strip():
        parsed_sic = _parse_clean_float(sic_code, float("nan"))
        if pd.notna(parsed_sic) and parsed_sic.is_integer():
            out["sic_code"] = int(parsed_sic)

    # Replace NaN/empty categorical signals with clean defaults
    wc = out.get("wc_anomaly_signal")
    if wc is None or pd.isna(wc) or str(wc).strip() in ("", "nan", "NaN"):
        out["wc_anomaly_signal"] = "NORMAL"
    tl = out.get("traffic_light")
    if tl is None or pd.isna(tl) or str(tl).strip() in ("", "nan", "NaN"):
        out["traffic_light"] = "YELLOW"

    # Clean numeric fields in-place so downstream float() calls never fail on commas/#DIV/0!
    for key in num_keys | pct_keys:
        if key in out:
            if key in pct_keys and isinstance(out[key], str):
                out[key] = _parse_clean_float(out[key], 0.0) / 100.0
            elif not isinstance(out[key], (int, float)):
                out[key] = _parse_clean_float(out[key], 0.0)

    return out


SECTOR_KEYWORDS = {
    "technology": ("software", "computer", "semiconductor", "electronic", "data processing", "telecomm", "communications", "internet", "tech"),
    "healthcare": ("pharmaceutical", "biological", "surgical", "medical", "health", "medicinal", "electromedical", "diagnostic", "biotech"),
    "consumer": ("retail", "beverage", "food", "apparel", "restaurant", "eating", "consumer", "household", "store", "motor vehicle", "auto"),
    "industrial": ("machinery", "equipment", "industrial", "aerospace", "defense", "construction", "metal", "chemical", "railroad", "trucking", "freight", "electrical"),
    "semiconductors": ("semiconductor",),
    "energy": ("petroleum", "oil", "gas", "energy", "coal", "electric services", "utilities"),
}

_PERCENT_COLS = {"earnings_yield", "return_on_capital", "epv_margin_of_safety"}


def _matches_sector(row_sector: str, query_sector: str) -> bool:
    s_low = row_sector.lower()
    q_low = query_sector.strip().lower()
    if q_low in SECTOR_KEYWORDS:
        return any(kw in s_low for kw in SECTOR_KEYWORDS[q_low])
    return q_low in s_low


def _matches_numeric_expr(val: Optional[float], expr: str, is_percent: bool = False) -> bool:
    if val is None:
        return False
    num = val * 100.0 if is_percent else float(val)
    q = expr.strip()
    if ".." in q:
        parts = [p.strip() for p in q.split("..", 1)]
        try:
            lo = float(parts[0]) if parts[0] else float("-inf")
            hi = float(parts[1]) if parts[1] else float("inf")
            return lo <= num <= hi
        except ValueError:
            pass
    m = re.match(r"^(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)$", q)
    if m:
        op, target_s = m.group(1), m.group(2)
        target = float(target_s)
        if op == ">=": return num >= target
        if op == "<=": return num <= target
        if op == ">": return num > target
        if op == "<": return num < target
        if op == "=": return abs(num - target) < 1e-6
    return q.lower() in str(round(num, 2))


def _item_matches_col_filters(item: ScreenerStockItem, parsed_filters: dict) -> bool:
    for col_key, cond in parsed_filters.items():
        if isinstance(cond, list):
            if not cond:
                continue
            val_str = str(getattr(item, col_key, "") or "")
            if val_str not in cond:
                return False
        elif isinstance(cond, str) and cond.strip():
            q = cond.strip()
            if col_key in ("ticker", "company_name", "sector", "traffic_light"):
                val_str = str(getattr(item, col_key, "") or "").lower()
                terms = [t.strip().lower() for t in q.split(",") if t.strip()]
                if terms and not any(t in val_str for t in terms):
                    return False
            else:
                raw_v = getattr(item, col_key, None)
                if not _matches_numeric_expr(raw_v, q, is_percent=(col_key in _PERCENT_COLS)):
                    return False
    return True


def _get_filtered_screener_data(
    limit: int = 50,
    offset: int = 0,
    sort_by: str = "magic_formula_rank",
    sort_order: str = "asc",
    min_market_cap: float = 50_000_000.0,
    max_market_cap: Optional[float] = None,
    exclude_financials: bool = True,
    sector: Optional[str] = None,
    search: Optional[str] = None,
    col_filters: Optional[str] = None,
) -> tuple[List[ScreenerStockItem], str, int, List[str]]:
    """Helper to retrieve, filter (full-dataset), sort, and paginate screener data."""
    source = "cache"
    data = []
    
    cache_path = get_cache_file()
    data, read_err, csv_meta = read_company_data_csv(cache_path)
    if read_err:
        logger.warning("Screener CSV warning (%s): %s", cache_path, read_err)

    if not data:
        source = "sample"
        logger.warning(
            "Screener falling back to %d built-in sample stocks because no valid rows loaded from '%s' (err=%s).",
            len(_get_fallback_sample_data()),
            cache_path,
            read_err,
        )
        data = _get_fallback_sample_data()
    elif csv_meta.get("using_last_known_good"):
        source = "cache"

    # Normalize column names from CSV
    data = [_normalize_csv_row(row) for row in data]

    # Apply filters
    filtered = []
    for row in data:
        cap = float(row.get("market_cap", 0.0) or 0.0)
        if cap < min_market_cap:
            continue
        if max_market_cap and cap > max_market_cap:
            continue
        sic_code = row.get("sic_code")
        has_sic_code = sic_code is not None and not pd.isna(sic_code) and str(sic_code).strip() != ""
        if exclude_financials and has_sic_code and is_financial_or_invalid(sic_code):
            continue
        if sector and not _matches_sector(str(row.get("sector", row.get("industry", ""))), sector):
            continue
        if search and search.strip():
            sq = search.strip().lower()
            t_str = str(row.get("ticker", "")).lower()
            c_str = str(row.get("company_name", "")).lower()
            if sq not in t_str and sq not in c_str:
                continue
        filtered.append(row)

    # Dynamically compute Magic Formula Rank within the active filtered universe:
    # 1. Rank descending by EY (Earnings Yield = EBIT / EV)
    # 2. Rank descending by ROC (Return on Capital = EBIT / Tangible Capital)
    # 3. Sum ranks (EY Rank + ROC Rank) and rank ascending -> magic_formula_rank
    if filtered:
        ey_order = sorted(range(len(filtered)), key=lambda idx: float(filtered[idx].get("earnings_yield", 0.0) or 0.0), reverse=True)
        ey_ranks = [0] * len(filtered)
        for pos, idx in enumerate(ey_order):
            if pos > 0 and float(filtered[idx].get("earnings_yield", 0.0) or 0.0) == float(filtered[ey_order[pos - 1]].get("earnings_yield", 0.0) or 0.0):
                ey_ranks[idx] = ey_ranks[ey_order[pos - 1]]
            else:
                ey_ranks[idx] = pos + 1

        roc_order = sorted(range(len(filtered)), key=lambda idx: float(filtered[idx].get("return_on_capital", 0.0) or 0.0), reverse=True)
        roc_ranks = [0] * len(filtered)
        for pos, idx in enumerate(roc_order):
            if pos > 0 and float(filtered[idx].get("return_on_capital", 0.0) or 0.0) == float(filtered[roc_order[pos - 1]].get("return_on_capital", 0.0) or 0.0):
                roc_ranks[idx] = roc_ranks[roc_order[pos - 1]]
            else:
                roc_ranks[idx] = pos + 1

        mf_order = sorted(range(len(filtered)), key=lambda idx: (ey_ranks[idx] + roc_ranks[idx], roc_ranks[idx], ey_ranks[idx]))
        for mf_rk, idx in enumerate(mf_order, start=1):
            filtered[idx]["magic_formula_rank"] = mf_rk

    # Collect all available sectors from the pre-filtered dataset
    available_sectors = sorted({
        str(r.get("sector") or r.get("industry") or "").strip()
        for r in filtered
        if str(r.get("sector") or r.get("industry") or "").strip()
    })

    # Parse optional per-column filters (applies to ENTIRE pre-filtered dataset)
    parsed_col_filters = {}
    if col_filters:
        try:
            parsed_col_filters = json.loads(col_filters)
        except Exception:
            parsed_col_filters = {}

    reverse = (sort_order.lower() == "desc")
    str_cols = {"ticker", "company_name", "sector", "traffic_light"}
    computed_cols = {"mc_to_fcff_ttm", "mc_to_fcff_5y_avg", "epv_per_share", "reproduction_value_per_share", "epv_margin_of_safety"}

    # If per-column filters or computed-field sorting are active, evaluate on ScreenerStockItems across full dataset
    if parsed_col_filters or sort_by in computed_cols:
        items_all = [_df_row_to_stock_item(row, rank=0) for row in filtered]
        if parsed_col_filters:
            items_all = [it for it in items_all if _item_matches_col_filters(it, parsed_col_filters)]
        total_filtered = len(items_all)

        def _item_sort_val(item: ScreenerStockItem):
            v = getattr(item, sort_by, None)
            if sort_by in str_cols:
                return str(v or "").lower()
            if v is None:
                return float("-inf") if reverse else float("inf")
            return float(v)

        items_all.sort(key=_item_sort_val, reverse=reverse)
        sliced_items = items_all[offset:offset + limit]
        for it in sliced_items:
            if it.magic_formula_rank is not None:
                it.rank = it.magic_formula_rank
        return sliced_items, source, total_filtered, available_sectors

    total_filtered = len(filtered)

    def _row_sort_val(row: dict):
        if sort_by in str_cols:
            val = row.get(sort_by) or (row.get("industry") if sort_by == "sector" else "") or ""
            return str(val).lower()
        try:
            v = row.get(sort_by)
            if v is None or (isinstance(v, float) and pd.isna(v)):
                return float("-inf") if reverse else float("inf")
            return float(v)
        except (ValueError, TypeError):
            return 0.0

    try:
        filtered.sort(key=_row_sort_val, reverse=reverse)
    except Exception:
        pass

    # Paginate: apply offset then limit
    sliced = filtered[offset:offset + limit]
    items = [
        _df_row_to_stock_item(row, rank=int(row.get("magic_formula_rank") or (offset + i + 1)))
        for i, row in enumerate(sliced)
    ]
    return items, source, total_filtered, available_sectors

@router.get("/results", response_model=ScreenerResultsResponse)
def get_screener_results(
    limit: int = Query(100, ge=1, le=5000, description="Max results per page"),
    offset: int = Query(0, ge=0, description="Pagination offset"),
    sort_by: str = Query("magic_formula_rank", description="Column to sort by"),
    sort_order: str = Query("asc", pattern="^(asc|desc)$", description="Sort order"),
    min_market_cap: float = Query(50_000_000.0, description="Minimum market cap"),
    max_market_cap: Optional[float] = Query(None, description="Maximum market cap"),
    exclude_financials: bool = Query(True, description="Filter out financial SIC 6000-6999"),
    sector: Optional[str] = Query(None, description="Filter by sector"),
    search: Optional[str] = Query(None, description="Search ticker or company name"),
    col_filters: Optional[str] = Query(None, description="JSON-encoded per-column filters"),
):
    """Retrieve ranked stock screener results from cache or sample database with full-dataset filtering, sorting, and pagination."""
    items, source, total_count, available_sectors = _get_filtered_screener_data(
        limit=limit,
        offset=offset,
        sort_by=sort_by,
        sort_order=sort_order,
        min_market_cap=min_market_cap,
        max_market_cap=max_market_cap,
        exclude_financials=exclude_financials,
        sector=sector,
        search=search,
        col_filters=col_filters,
    )

    return ScreenerResultsResponse(
        total_count=total_count,
        returned_count=len(items),
        source=source,
        timestamp=datetime.now(timezone.utc).isoformat(),
        items=items,
        available_sectors=available_sectors,
    )

@router.get("/export/csv")
def export_screener_csv(
    limit: int = Query(100, ge=1, le=5000),
    sort_by: str = Query("magic_formula_rank"),
    sort_order: str = Query("asc", pattern="^(asc|desc)$"),
    min_market_cap: float = Query(50_000_000.0),
    max_market_cap: Optional[float] = Query(None),
    exclude_financials: bool = Query(True),
    sector: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    col_filters: Optional[str] = Query(None),
):
    """Export currently filtered screener results to CSV."""
    items, _, _, _ = _get_filtered_screener_data(
        limit=limit,
        offset=0,
        sort_by=sort_by,
        sort_order=sort_order,
        min_market_cap=min_market_cap,
        max_market_cap=max_market_cap,
        exclude_financials=exclude_financials,
        sector=sector,
        search=search,
        col_filters=col_filters,
    )
    
    rows = [item.model_dump() for item in items]
    df = pd.DataFrame(rows)
    
    csv_buffer = io.StringIO()
    df.to_csv(csv_buffer, index=False)
    
    filename = f"value_investing_screener_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=csv_buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/export/excel")
def export_screener_excel(
    limit: int = Query(100, ge=1, le=5000),
    sort_by: str = Query("magic_formula_rank"),
    sort_order: str = Query("asc", pattern="^(asc|desc)$"),
    min_market_cap: float = Query(50_000_000.0),
    max_market_cap: Optional[float] = Query(None),
    exclude_financials: bool = Query(True),
    sector: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    col_filters: Optional[str] = Query(None),
):
    """Export currently filtered screener results to a formatted Excel workbook."""
    items, _, _, _ = _get_filtered_screener_data(
        limit=limit,
        offset=0,
        sort_by=sort_by,
        sort_order=sort_order,
        min_market_cap=min_market_cap,
        max_market_cap=max_market_cap,
        exclude_financials=exclude_financials,
        sector=sector,
        search=search,
        col_filters=col_filters,
    )
    
    rows = [item.model_dump() for item in items]
    df = pd.DataFrame(rows)

    excel_buffer = io.BytesIO()
    with pd.ExcelWriter(excel_buffer, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Screener Results", index=False)
        # Apply Table formatting
        exporter = ExcelExporter()
        ws = writer.book["Screener Results"]
        exporter._format_as_table(ws, "AlphaScreener")

    filename = f"value_investing_screener_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return Response(
        content=excel_buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.post("/run", response_model=ScreenerResultsResponse)
def run_screener(
    request: ScreenerRunRequest,
    screener: Screener = Depends(get_screener)
):
    """
    Execute a screener run over target tickers.
    When a custom ticker list is provided (e.g. 1 to 20 tickers), it executes synchronously.
    """
    tickers = request.tickers or ["AAPL", "MSFT", "GOOGL", "TXN"]
    
    try:
        results = screener.screen(
            tickers,
            min_market_cap=request.min_market_cap,
            exclude_foreign=request.exclude_foreign,
            save_benchmark=False
        )
    except Exception as e:
        logger.error("Live screener run failed, falling back to sample data: %s", e)
        results = _get_fallback_sample_data()

    # Format output items
    items = []
    for i, res in enumerate(results[:request.limit]):
        if isinstance(res, dict):
            items.append(_df_row_to_stock_item(res, rank=i+1))
        elif hasattr(res, "__dict__"):
            items.append(_df_row_to_stock_item(res.__dict__, rank=i+1))

    return ScreenerResultsResponse(
        total_count=len(items),
        returned_count=len(items),
        source="live_run",
        timestamp=datetime.now(timezone.utc).isoformat(),
        items=items
    )
