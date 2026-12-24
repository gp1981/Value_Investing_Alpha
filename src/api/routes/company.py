from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Dict, Any, List, Optional
import dataclasses
import logging
import os
import re
import difflib
import math
import json
from collections import Counter
from datetime import date, timedelta
import pandas as pd
import edgar

logger = logging.getLogger(__name__)

from src.api.schemas.company import (
    CompanyDetailResponse,
    MagicFormulaDetails,
    GreenwaldDetails,
    DCFDetails,
    SafetyDetails,
    SECFilingItem,
    StatementRow,
    StatementReport,
    CompanyStatementsResponse,
    FilingSectionItem,
    FilingAttachmentItem,
    FilingContentResponse,
    FilingDiffRequest,
    DiffToken,
    FilingDiffResponse,
    InsiderTransactionItem,
    InsiderRadarResponse,
    MaterialEventItem,
    MaterialEventsResponse,
    GovernanceResponse,
    FilingSearchRequest,
    FilingSearchHit,
    FilingSearchResponse,
    HorizonMetric,
    NonRecurringItem,
    NonRecurringResponse,
    SeasonalityQuarterPoint,
    SeasonalityResponse,
    DebtProfileSummary,
    CriticalAuditMatterItem,
    GovernanceLeadershipSummary,
    CriticalMattersResponse,
)
from src.engine.horizon_metrics import compute_company_horizon_metrics
from src.api.deps import get_integrator, get_sec_provider
from src.api.routes.auth import require_data_user
from src.utils.storage import get_company_data_csv, read_company_data_frame
from src.engine.integrator import DataIntegrator
from src.data.sec_provider import SECProvider
from src.models.magic_formula import MagicFormulaModel
from src.models.greenwald import GreenwaldModel
from src.models.dcf import DCFModel
from src.models.safety import SafetyModel

router = APIRouter(
    prefix="/api/company",
    tags=["Company Deep-Dive"],
    dependencies=[Depends(require_data_user)],
)

# In-Memory caches to prevent redundant SEC downloads & parsing
_company_cache: Dict[str, CompanyDetailResponse] = {}
_statements_cache: Dict[str, CompanyStatementsResponse] = {}
_filing_content_cache: Dict[str, FilingContentResponse] = {}
_filing_diff_cache: Dict[str, FilingDiffResponse] = {}

EDGAR_FORM_CATALOG = [
    {"form": "10-K", "object_name": "TenK", "category": "Financials", "description": "Annual Report — Audited financial statements, business overview, risk factors & MD&A"},
    {"form": "10-Q", "object_name": "TenQ", "category": "Financials", "description": "Quarterly Report — Unaudited quarterly financial statements & interim MD&A"},
    {"form": "8-K", "object_name": "CurrentReport", "category": "Events", "description": "Current Report — Material corporate events, earnings releases, M&A & executive changes"},
    {"form": "13F-HR", "object_name": "ThirteenF", "category": "Ownership", "description": "Institutional Holdings — Quarterly equity positions of >$100M institutional managers"},
    {"form": "DEF 14A", "object_name": "ProxyStatement", "category": "Governance", "description": "Proxy Statement — Executive compensation, board elections & shareholder proposals"},
    {"form": "4", "object_name": "Ownership", "category": "Insiders", "description": "Insider Trading — Statement of changes in beneficial ownership (buys/sells within 2 days)"},
    {"form": "S-1", "object_name": "Registration", "category": "Offerings", "description": "IPO Registration — Initial public offering prospectus & historical financials"},
    {"form": "20-F", "object_name": "TwentyF", "category": "Foreign", "description": "Foreign Private Issuer Annual Report — Equivalent to 10-K for non-US companies"},
]

SEC_ITEM_DESCRIPTIONS: Dict[str, str] = {
    "Item 1": "Item 1 - Business",
    "Item 1A": "Item 1A - Risk Factors",
    "Item 1B": "Item 1B - Unresolved Staff Comments",
    "Item 1C": "Item 1C - Cybersecurity",
    "Item 2": "Item 2 - Properties / MD&A (10-Q)",
    "Item 3": "Item 3 - Legal Proceedings / Market Risk (10-Q)",
    "Item 4": "Item 4 - Mine Safety / Controls & Procedures (10-Q)",
    "Item 5": "Item 5 - Market for Common Equity",
    "Item 6": "Item 6 - Selected Financial Data",
    "Item 7": "Item 7 - Management's Discussion & Analysis (MD&A)",
    "Item 7A": "Item 7A - Quantitative & Qualitative Market Risk",
    "Item 8": "Item 8 - Financial Statements & Supplementary Data",
    "Item 9": "Item 9 - Changes in & Disagreements with Accountants",
    "Item 9A": "Item 9A - Controls and Procedures",
    "Item 9B": "Item 9B - Other Information",
    "Item 10": "Item 10 - Directors, Executive Officers & Governance",
    "Item 11": "Item 11 - Executive Compensation",
    "Item 12": "Item 12 - Security Ownership of Certain Beneficial Owners",
    "Item 13": "Item 13 - Certain Relationships & Related Transactions",
    "Item 14": "Item 14 - Principal Accountant Fees and Services",
    "Item 15": "Item 15 - Exhibits & Financial Statement Schedules",
    "Part I, Item 1": "Part I, Item 1 - Financial Statements",
    "Part I, Item 2": "Part I, Item 2 - MD&A of Financial Condition",
    "Part I, Item 3": "Part I, Item 3 - Quantitative & Qualitative Market Risk",
    "Part I, Item 4": "Part I, Item 4 - Controls and Procedures",
    "Part II, Item 1": "Part II, Item 1 - Legal Proceedings",
    "Part II, Item 1A": "Part II, Item 1A - Risk Factors",
    "Part II, Item 2": "Part II, Item 2 - Unregistered Sales of Equity",
    "Part II, Item 5": "Part II, Item 5 - Other Information",
    "Part II, Item 6": "Part II, Item 6 - Exhibits",
    "Item 1.01": "Item 1.01 - Entry into a Material Definitive Agreement",
    "Item 2.01": "Item 2.01 - Completion of Acquisition or Disposition",
    "Item 2.02": "Item 2.02 - Results of Operations and Financial Condition",
    "Item 5.02": "Item 5.02 - Departure/Appointment of Directors or Officers",
    "Item 7.01": "Item 7.01 - Regulation FD Disclosure",
    "Item 8.01": "Item 8.01 - Other Events",
    "Item 9.01": "Item 9.01 - Financial Statements and Exhibits",
}

def _format_section_title(sec_id: str) -> str:
    clean = str(sec_id).strip()
    if clean in SEC_ITEM_DESCRIPTIONS:
        return SEC_ITEM_DESCRIPTIONS[clean]
    # Try case-insensitive match
    for k, v in SEC_ITEM_DESCRIPTIONS.items():
        if k.lower() == clean.lower():
            return v
    return clean

@router.get("/edgar-forms")
def list_edgar_forms():
    """Return supported SEC EDGAR filing forms and their edgartools data-object descriptions."""
    return {"forms": EDGAR_FORM_CATALOG}


def _load_local_market_snapshot(ticker: str) -> Dict[str, Any]:
    """Read current market fields from the locally generated screener CSV."""
    path = get_company_data_csv()
    if not os.path.isfile(path):
        return {}
    df, read_err, _ = read_company_data_frame(path)
    if read_err and df is None:
        logger.warning("Could not read local market snapshot %s: %s", path, read_err)
        return {}
    if df is None or df.empty:
        return {}

    df.columns = [str(column).lstrip("\ufeff").strip() for column in df.columns]
    ticker_col = next((column for column in df.columns if column.lower() == "ticker"), None)
    if not ticker_col:
        logger.warning("Local market snapshot %s has no ticker column", path)
        return {}
    matches = df[df[ticker_col].astype(str).str.strip().str.upper() == ticker.upper()]
    if matches.empty:
        return {}
    row = matches.iloc[0]

    def numeric_value(columns: tuple[str, ...]) -> Optional[float]:
        for column in columns:
            value = row.get(column)
            if value is None or pd.isna(value):
                continue
            try:
                parsed = float(str(value).replace(",", "").replace("$", "").strip())
            except (TypeError, ValueError):
                continue
            if math.isfinite(parsed) and parsed > 0:
                return parsed
        return None

    market_cap = numeric_value(("market_cap", "Market Cap"))
    if market_cap is None:
        market_cap_musd = numeric_value(("Market Cap MUSD", "market_cap_musd"))
        market_cap = market_cap_musd * 1_000_000 if market_cap_musd is not None else None
    retrieved_at = next(
        (
            str(row[column]).strip()
            for column in ("Market Data Retrieved At", "market_data_retrieved_at", "last_updated")
            if column in row.index and pd.notna(row[column]) and str(row[column]).strip()
        ),
        None,
    )
    status = next(
        (
            str(row[column]).strip().lower()
            for column in ("Market Data Status", "market_data_status")
            if column in row.index and pd.notna(row[column]) and str(row[column]).strip()
        ),
        None,
    )
    period_end_prices = {}
    raw_period_end_prices = next(
        (
            row[column]
            for column in ("Period-End Prices", "period_end_prices")
            if column in row.index and pd.notna(row[column]) and str(row[column]).strip()
        ),
        None,
    )
    if raw_period_end_prices is not None:
        try:
            parsed_prices = (
                json.loads(raw_period_end_prices)
                if isinstance(raw_period_end_prices, str)
                else raw_period_end_prices
            )
            if not isinstance(parsed_prices, dict):
                raise ValueError("period-end prices must be a JSON object")
            for raw_date, raw_price in parsed_prices.items():
                period_end = pd.to_datetime(raw_date, errors="coerce")
                try:
                    price = float(raw_price)
                except (TypeError, ValueError):
                    continue
                if pd.notna(period_end) and math.isfinite(price) and price > 0:
                    period_end_prices[period_end.date().isoformat()] = price
        except (json.JSONDecodeError, TypeError, ValueError) as exc:
            logger.warning("Could not parse period-end prices for %s in %s: %s", ticker, path, exc)
    period_prices_retrieved_at = next(
        (
            str(row[column]).strip()
            for column in (
                "Period-End Prices Retrieved At",
                "period_end_prices_retrieved_at",
            )
            if column in row.index and pd.notna(row[column]) and str(row[column]).strip()
        ),
        None,
    )
    period_prices_status = next(
        (
            str(row[column]).strip().lower()
            for column in ("Period-End Prices Status", "period_end_prices_status")
            if column in row.index and pd.notna(row[column]) and str(row[column]).strip()
        ),
        None,
    )
    return {
        "price": numeric_value(("Price", "price", "Current Price")),
        "shares_outstanding": numeric_value(("Shares Outstanding", "shares_outstanding")),
        "market_cap": market_cap,
        "market_data_retrieved_at": retrieved_at,
        "market_data_status": status,
        "period_end_prices": period_end_prices,
        "period_end_prices_retrieved_at": period_prices_retrieved_at,
        "period_end_prices_status": period_prices_status,
    }


def _period_end_dates_from_facts(facts_df: Optional[pd.DataFrame], periods: List[str]) -> Dict[str, str]:
    """Map fiscal statement labels to the end dates present in SEC XBRL facts."""
    if facts_df is None or facts_df.empty or not periods:
        return {}

    from edgar.dates import calculate_fiscal_year_for_label, fiscal_year_end_month as normalize_fye_month

    fy_end_months = []
    for _, row in facts_df.iterrows():
        if str(row.get("fiscal_period", "")).upper() != "FY":
            continue
        end = pd.to_datetime(row.get("period_end"), errors="coerce")
        if pd.notna(end):
            fy_end_months.append(normalize_fye_month(end.month, end.day))
    fiscal_year_end_month = Counter(fy_end_months).most_common(1)[0][0] if fy_end_months else 12

    period_set = set(periods)
    dates_by_period: Dict[str, List[date]] = {}
    for _, row in facts_df.iterrows():
        period_type = str(row.get("fiscal_period", "")).upper()
        end = pd.to_datetime(row.get("period_end"), errors="coerce")
        if pd.isna(end):
            continue
        end_date = end.date()
        fiscal_year = calculate_fiscal_year_for_label(end_date, fiscal_year_end_month)
        if period_type == "FY":
            label = f"FY {fiscal_year}"
        elif period_type in {"Q1", "Q2", "Q3", "Q4"}:
            label = f"{period_type} {fiscal_year}"
        else:
            continue
        if label in period_set:
            dates_by_period.setdefault(label, []).append(end_date)

    return {
        period: max(period_dates).isoformat()
        for period, period_dates in dates_by_period.items()
    }


def _dataframe_to_statement_report(
    df: Optional[pd.DataFrame],
    period_end_dates: Optional[Dict[str, str]] = None,
) -> Optional[StatementReport]:
    """Helper to convert edgartools MultiPeriodStatement DataFrame to StatementReport schema."""
    if df is None or df.empty:
        return None
    
    df_clean = df.copy()
    if 'concept' not in df_clean.columns:
        df_clean = df_clean.reset_index()
    
    exclude_meta = {
        'concept', 'label', 'depth', 'is_abstract', 'is_total', 'section', 'confidence',
        'level', 'abstract', 'dimension', 'is_breakdown', 'dimension_axis', 'dimension_member',
        'dimension_member_label', 'dimension_label', 'balance', 'weight', 'preferred_sign',
        'parent_concept', 'parent_abstract_concept'
    }
    period_cols = [c for c in df_clean.columns if c not in exclude_meta]
    # Sort period columns descending (e.g. FY 2026, FY 2025...)
    period_cols = sorted(period_cols, reverse=True)
    
    rows = []
    for _, r in df_clean.iterrows():
        concept = str(r.get('concept', ''))
        label = str(r.get('label', concept) or concept)
        depth = int(r.get('depth', 0) if pd.notnull(r.get('depth')) else 0)
        is_abs = bool(r.get('is_abstract', False) if pd.notnull(r.get('is_abstract')) else False)
        is_tot = bool(r.get('is_total', False) if pd.notnull(r.get('is_total')) else False)
        
        vals = {}
        for p in period_cols:
            val = r.get(p)
            if pd.notnull(val) and isinstance(val, (int, float)):
                vals[str(p)] = float(val)
            else:
                vals[str(p)] = None
                
        rows.append(StatementRow(
            concept=concept,
            label=label,
            depth=depth,
            is_abstract=is_abs,
            is_total=is_tot,
            values=vals
        ))
        
    periods = [str(p) for p in period_cols]
    return StatementReport(
        periods=periods,
        period_end_dates={
            period: end_date
            for period, end_date in (period_end_dates or {}).items()
            if period in periods
        },
        rows=rows,
    )

@router.get("/{ticker}", response_model=CompanyDetailResponse)
def get_company_details(
    ticker: str,
    refresh: bool = Query(default=False, description="Bypass memory cache and re-fetch live from SEC"),
    integrator: DataIntegrator = Depends(get_integrator)
):
    """
    Retrieve comprehensive fundamental valuation breakdown for a company.
    Combines Joel Greenblatt's Magic Formula, Bruce Greenwald's EPV & Reproduction Cost,
    and steady-state DCF intrinsic valuation with SEC XBRL financial facts and regulatory filings.
    Results are cached in memory for zero re-download latency.
    """
    clean_ticker = ticker.upper().strip()
    
    # 1. Fast Cache Hit
    if not refresh and clean_ticker in _company_cache:
        cached = _company_cache[clean_ticker].model_copy(update={"data_source": "MEMORY CACHE"})
        return cached
    
    fs = None
    md = None
    market_snapshot: Dict[str, Any] = {}
    # Normalize common share-class tickers (e.g., BRK.B -> BRK-B for yfinance/SEC)
    candidate_tickers = [clean_ticker]
    if "." in clean_ticker:
        candidate_tickers.append(clean_ticker.replace(".", "-"))

    for cand in candidate_tickers:
        try:
            fs = integrator.sec.get_financials(cand, enrich=True)
            market_snapshot = _load_local_market_snapshot(cand)
            if (
                fs is not None
                and market_snapshot.get("price") is not None
                and market_snapshot.get("market_cap") is not None
                and market_snapshot.get("shares_outstanding") is not None
            ):
                from src.data.schemas import MarketData
                md = MarketData(
                    ticker=cand,
                    price=market_snapshot["price"],
                    market_cap=market_snapshot["market_cap"],
                    shares_outstanding=int(market_snapshot["shares_outstanding"]),
                    last_updated=market_snapshot.get("market_data_retrieved_at") or "",
                )
            elif fs is not None:
                # Fall back to live yfinance quote when local company_data.csv is absent or lacks this ticker
                try:
                    md = integrator.market.get_market_data(cand)
                    if md is not None:
                        market_snapshot = {
                            "market_data_retrieved_at": md.last_updated,
                            "market_data_status": "live_yfinance",
                        }
                except Exception as md_exc:
                    logger.warning("Live yfinance fallback failed for %s: %s", cand, md_exc)
                    md = None
            if fs is not None and md is not None:
                clean_ticker = cand
                break
        except Exception as exc:
            logger.warning("Could not assemble SEC and local market data for %s: %s", cand, exc)
            fs = None
            md = None
            market_snapshot = {}

    if fs is None or md is None:
        # Provide sample fallback for demonstration or offline testing
        if clean_ticker in ["AAPL", "DEMO"]:
            from src.data.schemas import FinancialStatement, MarketData
            fs = FinancialStatement(
                ticker="AAPL",
                ebit=123000000000.0,
                total_assets=352000000000.0,
                total_liabilities=290000000000.0,
                current_assets=143000000000.0,
                current_liabilities=145000000000.0,
                cash_and_equivalents=30000000000.0,
                short_term_debt=10000000000.0,
                long_term_debt=95000000000.0,
                net_fixed_assets=43000000000.0,
                shares_outstanding=15300000000,
                company_name="Apple Inc.",
                description="Consumer electronics, software and online services.",
                sic_code=3571,
                industry="Electronic Computers",
                revenue=383000000000.0,
                net_income=97000000000.0,
                depreciation_amortization=11500000000.0,
                capex=11000000000.0,
                goodwill_and_intangible_assets=0.0,
                shareholders_equity=62000000000.0
            )
            md = MarketData(
                ticker="AAPL",
                price=225.50,
                market_cap=3450000000000.0,
                shares_outstanding=15300000000,
                last_updated="2026-11-15T00:00:00"
            )
            market_snapshot = {
                "market_data_retrieved_at": md.last_updated,
                "market_data_status": "sample",
            }
        else:
            # Classify why retrieval failed (non-SEC/foreign issuer vs invalid ticker vs SEC network error)
            err_cat = "ticker_not_found"
            status_code = 404
            comp_name = None
            is_foreign = False
            message = f"No SEC filing data was found for '{clean_ticker}'."
            guidance = "Verify the ticker symbol. If this is a foreign-listed or non-U.S. company, it may not be required to file with the SEC."

            try:
                comp = edgar.Company(clean_ticker)
                if getattr(comp, "not_found", False):
                    err_cat = "ticker_not_found"
                    logger.info("SEC lookup coverage gap (ticker_not_found): %s", clean_ticker)
                else:
                    comp_name = getattr(comp, "name", None)
                    is_foreign = bool(getattr(comp, "is_foreign", False))
                    # Check if company only files 20-F/40-F/6-K (foreign private issuer) or has no 10-K/10-Q
                    all_f = comp.get_filings(form=["10-K", "10-Q"])
                    has_us_gaap = bool(all_f and len(all_f) > 0)
                    foreign_f = comp.get_filings(form=["20-F", "40-F", "6-K"])
                    has_foreign = bool(foreign_f and len(foreign_f) > 0)
                    if is_foreign or (has_foreign and not has_us_gaap):
                        err_cat = "foreign_issuer_no_10k"
                        message = f"No SEC 10-K/10-Q filing data was found for {comp_name or clean_ticker} ({clean_ticker})."
                        guidance = "This company is a Foreign Private Issuer (filing Form 20-F/40-F/6-K) or non-U.S. registrant and does not file standard US-GAAP 10-K/10-Q XBRL statements."
                        logger.info("SEC lookup coverage gap (%s): %s (%s)", err_cat, clean_ticker, comp_name)
                    elif not has_us_gaap:
                        err_cat = "missing_filings"
                        message = f"No SEC filing data was found for {comp_name or clean_ticker} ({clean_ticker})."
                        guidance = "The issuer exists in EDGAR, but no 10-K or 10-Q XBRL filings are available (it may be an ETF, SPAC, or newly registered entity)."
                        logger.info("SEC lookup coverage gap (%s): %s", err_cat, clean_ticker)
                    else:
                        err_cat = "parsing_or_market_gap"
                        message = f"Fundamental or market data could not be assembled for {comp_name or clean_ticker} ({clean_ticker})."
                        guidance = "SEC filings exist, but XBRL tags or market price data were incomplete. Try RE-SYNC SEC or inspect raw filings."
                        logger.warning("SEC assembly gap (%s): %s", err_cat, clean_ticker)
            except Exception as exc:
                exc_name = type(exc).__name__
                exc_str = str(exc).lower()
                if any(k in exc_str for k in ("timeout", "connection", "network", "429", "503", "502", "ssl", "dns")):
                    err_cat = "sec_service_unavailable"
                    status_code = 503
                    message = f"Temporary SEC EDGAR or network failure while fetching '{clean_ticker}'."
                    guidance = "SEC EDGAR may be temporarily throttled or unreachable. Wait a few seconds and retry."
                    logger.warning("SEC network/service failure for %s (%s): %s", clean_ticker, exc_name, exc)
                elif "notfound" in exc_name.lower() or "not found" in exc_str:
                    err_cat = "ticker_not_found"
                    logger.info("SEC lookup coverage gap (ticker_not_found): %s", clean_ticker)
                else:
                    err_cat = "internal_error"
                    status_code = 500
                    message = f"Internal retrieval error for '{clean_ticker}' ({exc_name})."
                    guidance = "An unexpected application or parsing error occurred. Check server logs for details."
                    logger.exception("Unexpected error retrieving %s", clean_ticker)

            raise HTTPException(
                status_code=status_code,
                detail={
                    "error_category": err_cat,
                    "ticker": clean_ticker,
                    "company_name": comp_name,
                    "is_foreign": is_foreign,
                    "message": message,
                    "guidance": guidance,
                },
            )

    # 1. Magic Formula Calculations
    mf_model = MagicFormulaModel()
    ey = mf_model.calculate_earnings_yield(fs, md)
    tangible_cap = mf_model.calculate_tangible_capital_employed(fs)
    roc = fs.ebit / tangible_cap if tangible_cap > 0 else 0.0
    excess_cash = mf_model.calculate_excess_cash(fs)
    total_debt = (fs.short_term_debt or 0) + (fs.long_term_debt or 0)
    ev = md.market_cap + total_debt - fs.cash_and_equivalents

    magic_formula_details = MagicFormulaDetails(
        ebit=round(fs.ebit, 2),
        enterprise_value=round(ev, 2),
        earnings_yield=round(ey, 4),
        tangible_capital_employed=round(tangible_cap, 2),
        return_on_capital=round(roc, 4),
        excess_cash=round(excess_cash, 2)
    )

    # 2. Bruce Greenwald Calculations
    gw_model = GreenwaldModel()
    wacc = 0.10
    tax_rate = 0.25
    rep_val = gw_model.calculate_reproduction_value(fs)
    rep_val_per_share = rep_val / md.shares_outstanding if md.shares_outstanding > 0 else 0.0
    epv = gw_model.calculate_epv(fs, wacc=wacc)
    epv_per_share = epv / md.shares_outstanding if md.shares_outstanding > 0 else 0.0
    franchise_factor = epv / rep_val if rep_val > 0 else 1.0
    epv_mos = (epv_per_share - md.price) / epv_per_share if epv_per_share > 0 else 0.0

    greenwald_details = GreenwaldDetails(
        reproduction_value=round(rep_val, 2),
        reproduction_value_per_share=round(rep_val_per_share, 2),
        epv=round(epv, 2),
        epv_per_share=round(epv_per_share, 2),
        wacc=wacc,
        tax_rate=tax_rate,
        franchise_factor=round(franchise_factor, 2),
        margin_of_safety=round(epv_mos, 4)
    )

    # 3. DCF Calculations
    dcf_model = DCFModel()
    discount_rate = 0.09
    growth_rate = 0.02
    dcf_intrinsic = dcf_model.calculate_intrinsic_value(fs, discount_rate=discount_rate, growth_rate=growth_rate)
    dcf_intrinsic_per_share = dcf_intrinsic / md.shares_outstanding if md.shares_outstanding > 0 else 0.0
    dcf_mos = (dcf_intrinsic_per_share - md.price) / dcf_intrinsic_per_share if dcf_intrinsic_per_share > 0 else 0.0

    dcf_details = DCFDetails(
        intrinsic_value=round(dcf_intrinsic, 2),
        intrinsic_value_per_share=round(dcf_intrinsic_per_share, 2),
        discount_rate=discount_rate,
        growth_rate=growth_rate,
        margin_of_safety=round(dcf_mos, 4)
    )

    # 4. Safety Calculations
    safety_model = SafetyModel()
    traffic_light = safety_model.calculate_traffic_light(fs, md)
    
    quick_ratio = 0.0
    if fs.current_liabilities > 0:
        quick_ratio = ((fs.current_assets or 0) - (fs.inventory or 0)) / fs.current_liabilities

    debt_to_equity = total_debt / fs.shareholders_equity if fs.shareholders_equity and fs.shareholders_equity > 0 else 0.0
    debt_to_assets = total_debt / fs.total_assets if fs.total_assets and fs.total_assets > 0 else 0.0
    revenue_zscore = safety_model.calculate_revenue_zscore_label(fs.revenue_history or {})

    safety_details = SafetyDetails(
        traffic_light=traffic_light,
        quick_ratio=round(quick_ratio, 2),
        debt_to_equity=round(debt_to_equity, 2),
        debt_to_assets=round(debt_to_assets, 2),
        revenue_zscore_label=revenue_zscore,
        wc_anomaly_signal=str(fs.wc_anomaly_signal or "NORMAL")
    )

    # 5. Raw Financial Line Items for Footnote Transparency
    fs_dict = dataclasses.asdict(fs)
    # Exclude complex sub-dictionaries from the raw flat view
    fs_dict.pop("revenue_history", None)

    # 6. Retrieve Recent SEC Regulatory Filings
    filings_list = []
    try:
        raw_filings = integrator.sec.get_filings(clean_ticker, limit=25)
        filings_list = [SECFilingItem(**f) for f in raw_filings]
    except Exception:
        filings_list = []

    origin_label = "LOCAL STORAGE" if integrator.sec.is_storage_populated() else "LIVE SEC EDGAR"
    fcff_ttm, mc_to_fcff_ttm, fcff_5y_avg, mc_to_fcff_5y_avg, h_metrics = compute_company_horizon_metrics(
        clean_ticker, fs_dict, md.market_cap
    )
    res = CompanyDetailResponse(
        ticker=clean_ticker,
        company_name=fs.company_name or clean_ticker,
        description=fs.description or "N/A",
        sic_code=fs.sic_code,
        industry=fs.industry or "N/A",
        price=round(md.price, 2),
        market_cap=round(md.market_cap, 2),
        shares_outstanding=md.shares_outstanding,
        market_data_retrieved_at=market_snapshot.get("market_data_retrieved_at"),
        market_data_status=market_snapshot.get("market_data_status"),
        magic_formula=magic_formula_details,
        greenwald=greenwald_details,
        dcf=dcf_details,
        safety=safety_details,
        financial_statement=fs_dict,
        filings=filings_list,
        data_source=origin_label,
        fcff_ttm=fcff_ttm,
        mc_to_fcff_ttm=mc_to_fcff_ttm,
        fcff_5y_avg=fcff_5y_avg,
        mc_to_fcff_5y_avg=mc_to_fcff_5y_avg,
        horizon_metrics=[HorizonMetric(**m) for m in h_metrics],
    )
    
    # Store in fast memory cache
    _company_cache[clean_ticker] = res
    return res

def _reorder_balance_sheet(bs_rep: Optional[StatementReport]) -> Optional[StatementReport]:
    """
    Ensure US-GAAP Balance Sheet ordering:
      1. Assets (Current + Non-Current + Total Assets)
      2. Liabilities (Current Liabilities + Long-Term Liabilities subcategories & totals)
      3. Stockholders' Equity (after Liabilities) + Total Liabilities & Equity
    """
    if not bs_rep or not bs_rep.rows:
        return bs_rep

    assets_rows: List[StatementRow] = []
    curr_liab_rows: List[StatementRow] = []
    lt_liab_rows: List[StatementRow] = []
    total_liab_row: Optional[StatementRow] = None
    equity_rows: List[StatementRow] = []
    total_l_and_e_row: Optional[StatementRow] = None

    in_equity_block = False
    in_liab_block = False

    for r in bs_rep.rows:
        c_low = (r.concept or "").lower()
        l_low = (r.label or "").lower()

        # Skip top wrapper abstract so we emit clean section order
        if c_low == "liabilitiesandstockholdersequityabstract":
            in_liab_block = True
            continue
        if "liabilitiesandstockholdersequity" in c_low or ("liabilities and" in l_low and "equity" in l_low and r.is_total):
            total_l_and_e_row = r
            continue

        # Equity rows
        is_eq = (
            "stockholdersequity" in c_low
            or "equity" in c_low
            or "retainedearnings" in c_low
            or "preferredstock" in c_low
            or "commonstock" in c_low
            or "additionalpaidincapital" in c_low
            or "treasurystock" in c_low
            or "accumulatedothercomprehensive" in c_low
            or "minorityinterest" in c_low
            or "noncontrolling" in c_low
        )
        if is_eq and "liabilities" not in c_low:
            in_equity_block = True
            equity_rows.append(r)
            continue

        # Total Liabilities row
        if c_low == "liabilities" or (l_low in ("total liabilities", "liabilities") and r.is_total):
            total_liab_row = r
            continue

        # Current vs Non-current Liabilities
        is_liab = (
            "liabilit" in c_low
            or "liabilit" in l_low
            or "payable" in c_low
            or "debt" in c_low
            or "lease" in c_low and "asset" not in c_low and "rightofuse" not in c_low
            or "deferredrevenue" in c_low
            or "accrued" in c_low
            or "commercialpaper" in c_low
        )
        if is_liab:
            in_equity_block = False
            if "noncurrent" in c_low or "longterm" in c_low or "non-current" in l_low or "long-term" in l_low:
                lt_liab_rows.append(r)
            else:
                curr_liab_rows.append(r)
            continue

        if in_equity_block and r.is_abstract:
            equity_rows.append(r)
        elif in_liab_block and not is_eq and "asset" not in c_low and "goodwill" not in c_low and "intangible" not in c_low and "inventory" not in c_low and "cash" not in c_low and "receivable" not in c_low and "property" not in c_low:
            lt_liab_rows.append(r)
        else:
            in_equity_block = False
            assets_rows.append(r)

    # Synthesize Long-Term Liabilities header & subtotal if subcategories exist without a total
    lt_section: List[StatementRow] = []
    if lt_liab_rows:
        has_lt_header = any(r.is_abstract and ("noncurrent" in r.concept.lower() or "non-current" in r.label.lower() or "long-term" in r.label.lower()) for r in lt_liab_rows)
        if not has_lt_header:
            lt_section.append(StatementRow(
                concept="LiabilitiesNoncurrentAbstract",
                label="Non-current / Long-term liabilities:",
                depth=1,
                is_abstract=True,
                values={p: None for p in bs_rep.periods},
            ))
        lt_section.extend(lt_liab_rows)
        has_lt_total = any(r.concept.lower() == "liabilitiesnoncurrent" or ("non-current liabilities" in r.label.lower() and r.is_total) for r in lt_liab_rows)
        if not has_lt_total:
            lt_totals: Dict[str, Optional[float]] = {}
            for p in bs_rep.periods:
                vals = [float(r.values[p]) for r in lt_liab_rows if not r.is_abstract and r.values.get(p) is not None]
                lt_totals[p] = round(sum(vals), 2) if vals else None
            lt_section.append(StatementRow(
                concept="Derived_LiabilitiesNoncurrent",
                label="Total Long-Term Liabilities [SUBTOTAL]",
                depth=1,
                is_total=True,
                is_derived=True,
                values=lt_totals,
            ))

    # Synthesize Total Liabilities if missing
    liab_all = curr_liab_rows + lt_section
    if liab_all and total_liab_row is None:
        curr_tot_row = next((r for r in curr_liab_rows if r.concept.lower() == "liabilitiescurrent"), None)
        lt_tot_row = next((r for r in lt_section if r.concept.lower() in ("liabilitiesnoncurrent", "derived_liabilitiesnoncurrent")), None)
        if curr_tot_row or lt_tot_row:
            tot_liab_vals: Dict[str, Optional[float]] = {}
            for p in bs_rep.periods:
                c_v = curr_tot_row.values.get(p) if curr_tot_row else None
                l_v = lt_tot_row.values.get(p) if lt_tot_row else None
                if c_v is not None or l_v is not None:
                    tot_liab_vals[p] = round((c_v or 0.0) + (l_v or 0.0), 2)
                else:
                    tot_liab_vals[p] = None
            total_liab_row = StatementRow(
                concept="Derived_Liabilities",
                label="Total Liabilities [SUBTOTAL]",
                depth=0,
                is_total=True,
                is_derived=True,
                values=tot_liab_vals,
            )

    ordered: List[StatementRow] = []
    ordered.extend(assets_rows)
    if liab_all:
        ordered.append(StatementRow(
            concept="LiabilitiesAbstract",
            label="LIABILITIES",
            depth=0,
            is_abstract=True,
            values={p: None for p in bs_rep.periods},
        ))
        ordered.extend(liab_all)
        if total_liab_row:
            ordered.append(total_liab_row)
    if equity_rows:
        has_eq_header = any(r.is_abstract and "equity" in r.label.lower() for r in equity_rows)
        if not has_eq_header:
            ordered.append(StatementRow(
                concept="StockholdersEquityAbstract",
                label="STOCKHOLDERS' EQUITY",
                depth=0,
                is_abstract=True,
                values={p: None for p in bs_rep.periods},
            ))
        ordered.extend(equity_rows)
    if total_l_and_e_row:
        ordered.append(total_l_and_e_row)

    return StatementReport(
        periods=bs_rep.periods,
        period_end_dates=bs_rep.period_end_dates,
        rows=ordered,
    )


def _find_row_values(report: Optional[StatementReport], keywords: tuple) -> Dict[str, Optional[float]]:
    """Return {period: val} for the first non-abstract, non-empty row matching any keyword."""
    if not report or not report.rows:
        return {}
    for kw in keywords:
        kw_l = kw.lower()
        for row in report.rows:
            if row.is_abstract:
                continue
            if kw_l in row.concept.lower() or kw_l in row.label.lower():
                if any(v is not None and v != 0 for v in row.values.values()):
                    return row.values
    return {}


def _ensure_derived_ebit_row(is_rep: Optional[StatementReport]) -> Optional[StatementReport]:
    """Ensure Income Statement has an EBIT row (appends Derived EBIT if missing) and tags non-recurring OpEx."""
    if not is_rep or not is_rep.rows:
        return is_rep
    has_ebit = any(
        not r.is_abstract and ("operatingincomeloss" in r.concept.lower() or "ebit" in r.label.lower())
        for r in is_rep.rows
    )
    if not has_ebit:
        pretax = _find_row_values(is_rep, ("incomelossfromcontinuingoperationsbeforeincometaxes", "pretax", "before income taxes"))
        interest = _find_row_values(is_rep, ("interestexpense", "interest expense"))
        if pretax:
            ebit_vals: Dict[str, Optional[float]] = {}
            for p in is_rep.periods:
                pt = pretax.get(p)
                it = abs(interest.get(p) or 0.0) if interest else 0.0
                ebit_vals[p] = round(pt + it, 2) if pt is not None else None
            is_rep.rows.append(StatementRow(
                concept="DerivedEBIT",
                label="EBIT (Operating Income) [DERIVED]",
                depth=0,
                is_abstract=False,
                is_total=True,
                is_derived=True,
                unit_type="currency",
                values=ebit_vals,
            ))
    return is_rep


def _ensure_derived_capex_row(cf_rep: Optional[StatementReport]) -> Optional[StatementReport]:
    """Ensure Cash Flow Statement has a CapEx row (appends Derived CapEx if missing)."""
    if not cf_rep or not cf_rep.rows:
        return cf_rep
    has_capex = any(
        not r.is_abstract and (
            "paymentstoacquirepropertyplantandequipment" in r.concept.lower()
            or "capital expenditure" in r.label.lower()
            or "property, plant, and equipment" in r.label.lower()
        )
        for r in cf_rep.rows
    )
    if not has_capex:
        cf_rep.rows.append(StatementRow(
            concept="DerivedCapEx",
            label="Capital Expenditures (CapEx) [DERIVED]",
            depth=1,
            is_abstract=False,
            is_total=False,
            is_derived=True,
            unit_type="currency",
            values={p: 0.0 for p in cf_rep.periods},
        ))
    return cf_rep


def _extract_period_end_shares(*reports: Optional[StatementReport]) -> Dict[str, float]:
    """Extract only SEC point-in-time common shares from balance-sheet reports."""
    shares_by_period: Dict[str, float] = {}
    for target_concept in ("commonstocksharesoutstanding", "entitycommonstocksharesoutstanding"):
        for report in reports:
            if not report:
                continue
            for row in report.rows:
                concept = row.concept.split(":")[-1].lower()
                if row.is_abstract or concept != target_concept:
                    continue
                for period, value in row.values.items():
                    if value is None:
                        continue
                    shares = float(value)
                    if math.isfinite(shares) and shares > 0:
                        shares_by_period.setdefault(period, shares)
    return shares_by_period


def _extract_period_end_shares_from_facts(
    facts_df: Optional[pd.DataFrame],
    period_end_dates: Dict[str, str],
    target_periods: List[str],
) -> Dict[str, float]:
    """
    Extract SEC point-in-time common shares from EntityFacts (DEI cover-page
    EntityCommonStockSharesOutstanding and US-GAAP CommonStockSharesOutstanding)
    for companies that omit share counts from the Balance Sheet presentation.
    """
    if facts_df is None or facts_df.empty or not target_periods:
        return {}
    if "concept" not in facts_df.columns or "numeric_value" not in facts_df.columns:
        return {}

    from edgar.dates import calculate_fiscal_year_for_label, fiscal_year_end_month as normalize_fye_month

    fy_end_months = []
    if "fiscal_period" in facts_df.columns and "period_end" in facts_df.columns:
        for _, row in facts_df.iterrows():
            if str(row.get("fiscal_period", "")).upper() != "FY":
                continue
            end = pd.to_datetime(row.get("period_end"), errors="coerce")
            if pd.notna(end):
                fy_end_months.append(normalize_fye_month(end.month, end.day))
    fye_month = Counter(fy_end_months).most_common(1)[0][0] if fy_end_months else 12

    by_date_and_concept: Dict[Tuple[str, str], float] = {}
    by_label_and_concept: Dict[Tuple[str, str], float] = {}
    target_set = set(target_periods)

    for _, row in facts_df.iterrows():
        raw_concept = str(row.get("concept") or "")
        concept = raw_concept.split(":")[-1].lower()
        if concept not in ("commonstocksharesoutstanding", "entitycommonstocksharesoutstanding"):
            continue
        raw_val = row.get("numeric_value")
        if raw_val is None or pd.isna(raw_val):
            continue
        try:
            shares = float(raw_val)
        except (TypeError, ValueError):
            continue
        if not (math.isfinite(shares) and shares > 0):
            continue

        end = pd.to_datetime(row.get("period_end"), errors="coerce")
        if pd.notna(end):
            end_iso = end.date().isoformat()
            by_date_and_concept.setdefault((concept, end_iso), shares)

            fp = str(row.get("fiscal_period") or "").upper()
            fy = calculate_fiscal_year_for_label(end.date(), fye_month)
            if fp == "FY":
                lbl = f"FY {fy}"
                if lbl in target_set:
                    by_label_and_concept.setdefault((concept, lbl), shares)
            elif fp in {"Q1", "Q2", "Q3", "Q4"}:
                lbl = f"{fp} {fy}"
                if lbl in target_set:
                    by_label_and_concept.setdefault((concept, lbl), shares)

    out: Dict[str, float] = {}
    for period in target_periods:
        p_date = period_end_dates.get(period)
        for target_concept in ("commonstocksharesoutstanding", "entitycommonstocksharesoutstanding"):
            if p_date and (target_concept, p_date) in by_date_and_concept:
                out[period] = by_date_and_concept[(target_concept, p_date)]
                break
            if (target_concept, period) in by_label_and_concept:
                out[period] = by_label_and_concept[(target_concept, period)]
                break
    return out


def _calculate_period_end_market_caps(
    shares_by_period: Dict[str, float],
    period_end_dates: Dict[str, str],
    period_end_prices: Dict[str, float],
) -> Dict[str, float]:
    """Calculate historical market caps only where SEC shares and local closes align."""
    market_caps = {}
    for period, shares in shares_by_period.items():
        period_end = period_end_dates.get(period)
        price = period_end_prices.get(period_end) if period_end else None
        if (
            price is not None
            and math.isfinite(shares)
            and shares > 0
            and math.isfinite(price)
            and price > 0
        ):
            market_caps[period] = shares * price
    return market_caps


def _build_ttm_statement(
    annual_rep: Optional[StatementReport],
    quarterly_rep: Optional[StatementReport],
    rolling: bool = False,
) -> Optional[StatementReport]:
    """
    Build TTM Income Statement or Cash Flow Statement:
    - rolling=False: Annual statement with prepended 'TTM' column (sum of latest 4 quarters).
    - rolling=True: Rolling 4-quarter TTM across quarterly periods (Q[i] + Q[i+1] + Q[i+2] + Q[i+3]).
    """
    if not quarterly_rep or len(quarterly_rep.periods) < 4:
        return annual_rep if not rolling else None

    if rolling:
        q_periods = quarterly_rep.periods
        valid_len = len(q_periods) - 3
        if valid_len <= 0:
            return None
        new_periods = [f"{p} (TTM)" for p in q_periods[:valid_len]]
        new_rows: List[StatementRow] = []
        for r in quarterly_rep.rows:
            if r.is_abstract:
                new_rows.append(StatementRow(
                    concept=r.concept, label=r.label, depth=r.depth,
                    is_abstract=True, is_total=r.is_total, is_derived=r.is_derived,
                    unit_type=r.unit_type, values={np: None for np in new_periods},
                ))
                continue
            vals: Dict[str, Optional[float]] = {}
            for i in range(valid_len):
                window = [r.values.get(q_periods[i + k]) for k in range(4)]
                if all(v is not None for v in window):
                    vals[new_periods[i]] = round(sum(float(v) for v in window if v is not None), 2)
                else:
                    vals[new_periods[i]] = None
            new_rows.append(StatementRow(
                concept=r.concept, label=r.label, depth=r.depth,
                is_abstract=False, is_total=r.is_total, is_derived=r.is_derived,
                unit_type=r.unit_type, values=vals,
            ))
        return StatementReport(
            periods=new_periods,
            period_end_dates={
                new_period: quarterly_rep.period_end_dates[period]
                for period, new_period in zip(q_periods[:valid_len], new_periods)
                if period in quarterly_rep.period_end_dates
            },
            rows=new_rows,
        )

    if not annual_rep:
        return None

    q4 = quarterly_rep.periods[:4]
    ttm_periods = ["TTM"] + list(annual_rep.periods)
    # Index quarterly rows by concept/label for matching
    q_by_key = {}
    for qr in quarterly_rep.rows:
        if not qr.is_abstract:
            k = (qr.concept.lower() or qr.label.lower())
            q_by_key[k] = qr

    ttm_rows: List[StatementRow] = []
    for ar in annual_rep.rows:
        if ar.is_abstract:
            ttm_rows.append(StatementRow(
                concept=ar.concept, label=ar.label, depth=ar.depth,
                is_abstract=True, is_total=ar.is_total, is_derived=ar.is_derived,
                unit_type=ar.unit_type, values={p: None for p in ttm_periods},
            ))
            continue
        k = (ar.concept.lower() or ar.label.lower())
        qr = q_by_key.get(k)
        ttm_val: Optional[float] = None
        if qr:
            w = [qr.values.get(qp) for qp in q4]
            if all(v is not None for v in w):
                ttm_val = round(sum(float(v) for v in w if v is not None), 2)
        new_vals = {"TTM": ttm_val, **ar.values}
        ttm_rows.append(StatementRow(
            concept=ar.concept, label=ar.label, depth=ar.depth,
            is_abstract=False, is_total=ar.is_total, is_derived=ar.is_derived,
            unit_type=ar.unit_type, values=new_vals,
        ))
    period_end_dates = dict(annual_rep.period_end_dates)
    if quarterly_rep.periods:
        latest_quarter = quarterly_rep.periods[0]
        if latest_quarter in quarterly_rep.period_end_dates:
            period_end_dates["TTM"] = quarterly_rep.period_end_dates[latest_quarter]
    return StatementReport(
        periods=ttm_periods,
        period_end_dates={period: period_end_dates[period] for period in ttm_periods if period in period_end_dates},
        rows=ttm_rows,
    )


def _build_derived_fcff_report(
    is_rep: Optional[StatementReport],
    cf_rep: Optional[StatementReport],
    market_cap: Optional[float],
    annual_fcff_5y_avg: Optional[float] = None,
    market_cap_by_period: Optional[Dict[str, float]] = None,
) -> Optional[StatementReport]:
    """
    Build line-by-line Derived FCFF section (Methodology Sec. 4) across all periods:
      FCFF = CFO - CapEx
    (Interest and taxes are already reflected in Cash Flow from Operations, CFO.)
    Also surfaces Stock-Based Compensation and Working Capital change context from CF.
    """
    if not cf_rep or not cf_rep.periods:
        return None
    periods = list(cf_rep.periods)
    cfo_map = _find_row_values(cf_rep, ("netcashprovidedbyusedinoperatingactivities", "net cash provided by (used in) operating activities", "operating activities"))
    capex_map = _find_row_values(cf_rep, ("paymentstoacquirepropertyplantandequipment", "property, plant, and equipment", "capital expenditure"))
    sbc_map = _find_row_values(cf_rep, ("sharebasedcompensation", "share-based payment"))
    inv_chg_map = _find_row_values(cf_rep, ("increasedecreaseininventories", "inventories"))
    ar_chg_map = _find_row_values(cf_rep, ("increasedecreaseinaccountsreceivable", "accounts receivable"))
    ap_chg_map = _find_row_values(cf_rep, ("increasedecreaseinaccountspayable", "accounts payable"))

    cfo_vals: Dict[str, Optional[float]] = {}
    capex_vals: Dict[str, Optional[float]] = {}
    sbc_vals: Dict[str, Optional[float]] = {}
    wc_vals: Dict[str, Optional[float]] = {}
    fcff_vals: Dict[str, Optional[float]] = {}
    fcff_list: List[float] = []

    for p in periods:
        cfo = cfo_map.get(p)
        capex = abs(capex_map[p]) if capex_map.get(p) is not None else 0.0
        sbc = sbc_map.get(p)
        wc_parts = [m.get(p) for m in (inv_chg_map, ar_chg_map, ap_chg_map) if m.get(p) is not None]
        wc_sum = round(sum(float(x) for x in wc_parts if x is not None), 2) if wc_parts else None

        cfo_vals[p] = round(cfo, 2) if cfo is not None else None
        capex_vals[p] = round(capex, 2) if cfo is not None else None
        sbc_vals[p] = round(sbc, 2) if sbc is not None else None
        wc_vals[p] = wc_sum

        if cfo is not None:
            fcff = round(cfo - capex, 2)
            fcff_vals[p] = fcff
            fcff_list.append(fcff)
        else:
            fcff_vals[p] = None

    fcff_5y_vals: Dict[str, Optional[float]] = {}
    is_quarterly = any(str(p).startswith("Q") for p in periods)
    window_n = 20 if is_quarterly else 5
    for i, p in enumerate(periods):
        if i == 0 and annual_fcff_5y_avg is not None:
            fcff_5y_vals[p] = annual_fcff_5y_avg
            continue
        window_periods = periods[i : i + window_n]
        if len(window_periods) == window_n:
            w_vals = [fcff_vals.get(wp) for wp in window_periods]
            if all(v is not None for v in w_vals):
                avg_v = sum(float(v) for v in w_vals if v is not None) / window_n
                fcff_5y_vals[p] = round(avg_v * 4.0, 2) if is_quarterly else round(avg_v, 2)
                continue
        fcff_5y_vals[p] = None
    market_cap_by_period = market_cap_by_period or {}
    mc_vals = {}
    for period in periods:
        if period == "TTM":
            mc_vals[period] = round(market_cap, 2) if market_cap else None
            continue
        base_period = period.removesuffix(" (TTM)")
        period_market_cap = market_cap_by_period.get(base_period)
        mc_vals[period] = round(period_market_cap, 2) if period_market_cap else None

    rows = [
        StatementRow(concept="Derived_CFO", label="Cash Flow from Operations (CFO)", depth=0, is_derived=True, unit_type="currency", values=cfo_vals),
        StatementRow(concept="Derived_SBC_Note", label="  incl. Stock-Based Compensation (Non-Cash)", depth=1, is_derived=True, unit_type="currency", values=sbc_vals),
        StatementRow(concept="Derived_WC_Note", label="  incl. Working Capital Changes (Inv/AR/AP)", depth=1, is_derived=True, unit_type="currency", values=wc_vals),
        StatementRow(concept="Derived_CapEx", label="Less: Capital Expenditures (CapEx)", depth=0, is_derived=True, unit_type="currency", values=capex_vals),
        StatementRow(concept="Derived_FCFF", label="Derived FCFF = CFO − CapEx", depth=0, is_total=True, is_derived=True, unit_type="currency", values=fcff_vals),
        StatementRow(concept="Derived_FCFF_5Y_Avg", label="FCFF 5-Year Average (Trailing 5 FY)", depth=0, is_derived=True, unit_type="currency", values=fcff_5y_vals),
        StatementRow(concept="Derived_MarketCap", label="Market Capitalization (Period-End; Current TTM)", depth=0, is_derived=True, unit_type="currency", values=mc_vals),
    ]
    return StatementReport(
        periods=periods,
        period_end_dates={
            period: cf_rep.period_end_dates[period]
            for period in periods
            if period in cf_rep.period_end_dates
        },
        rows=rows,
    )


def _extract_filing_wacc_and_risks(comp) -> tuple[Optional[float], Optional[str], List[str], List[str]]:
    """Extract filing-sourced WACC, Bank Debt / Credit Facility, and RSU snippets from latest 10-K."""
    wacc_pct: Optional[float] = None
    wacc_note: Optional[str] = None
    bank_debt: List[str] = []
    rsus: List[str] = []
    try:
        filings = comp.get_filings(form="10-K")
        if not filings:
            return None, None, [], []
        obj = filings[0].obj()
        sections = []
        for sec_name in ("Item 7", "Item 8"):
            try:
                if hasattr(obj, "section") and callable(obj.section):
                    s = obj.section(sec_name, strict=False)
                    if s and hasattr(s, "markdown"):
                        sections.append(str(s.markdown()))
            except Exception:
                continue
        full_txt = "\n".join(sections)
        if not full_txt:
            return None, None, [], []

        # 1. WACC / Discount Rate
        wacc_m = re.search(r"(?:weighted[- ]average cost of capital|WACC)[^.]{0,120}?(\d{1,2}(?:\.\d{1,2})?)\s*%", full_txt, re.IGNORECASE)
        if wacc_m:
            val = float(wacc_m.group(1))
            if 3.0 <= val <= 25.0:
                wacc_pct = val
                start = max(0, wacc_m.start() - 40)
                end = min(len(full_txt), wacc_m.end() + 80)
                wacc_note = re.sub(r"\s+", " ", full_txt[start:end]).strip()

        # 2. Bank Debt / Credit Facilities (clean markdown/pipes)
        for m in re.finditer(r"([^.\n|]{0,100}(?:revolving credit facility|credit agreement|term loan|bank borrowings)[^.\n|]{0,160}\.)", full_txt, re.IGNORECASE):
            snip = re.sub(r"[*_`#|>]+", " ", m.group(1))
            snip = re.sub(r"\s+", " ", snip).strip()
            if len(snip) > 35 and snip not in bank_debt:
                bank_debt.append(snip)
            if len(bank_debt) >= 3:
                break

        # 3. Restricted Stock Units (RSUs) (clean markdown/pipes)
        for m in re.finditer(r"([^.\n|]{0,100}(?:restricted stock units?|RSUs?)[^.\n|]{0,160}\.)", full_txt, re.IGNORECASE):
            snip = re.sub(r"[*_`#|>]+", " ", m.group(1))
            snip = re.sub(r"\s+", " ", snip).strip()
            if len(snip) > 35 and snip not in rsus:
                rsus.append(snip)
            if len(rsus) >= 3:
                break
    except Exception:
        pass
    return wacc_pct, wacc_note, bank_debt, rsus


@router.get("/{ticker}/statements", response_model=CompanyStatementsResponse)
def get_company_multiperiod_statements(
    ticker: str,
    periods: int = Query(default=10, ge=3, le=12),
    include_quarterly: bool = Query(default=True),
    refresh: bool = Query(default=False)
):
    """
    Retrieve up to 10 years of annual and quarterly Balance Sheet (BS), Income Statement (IS),
    and Cash Flow Statement (CF), TTM views, Derived FCFF breakdown, filing-sourced WACC,
    and Bank Debt / RSU risk disclosures.
    """
    clean_ticker = ticker.upper().strip()
    cache_key = f"{clean_ticker}_{periods}_{include_quarterly}"

    if not refresh and cache_key in _statements_cache:
        return _statements_cache[cache_key]

    try:
        comp = edgar.Company(clean_ticker)
        statement_facts_df: Optional[pd.DataFrame] = None
        statement_facts_loaded = False

        def _period_dates(period_labels: List[str]) -> Dict[str, str]:
            nonlocal statement_facts_df, statement_facts_loaded
            if not statement_facts_loaded:
                statement_facts_loaded = True
                try:
                    facts = comp.get_facts()
                    if facts is not None:
                        statement_facts_df = facts.to_dataframe(
                            columns=["period_end", "fiscal_period", "fiscal_year", "concept", "numeric_value"]
                        )
                except Exception as exc:
                    logger.warning("Could not extract SEC period-end dates for %s: %s", clean_ticker, exc)
            return _period_end_dates_from_facts(statement_facts_df, period_labels)

        def _fetch_stmt(fn, **kw):
            try:
                stmt = fn(**kw)
                if not stmt:
                    return None
                period_labels = [str(period) for period in getattr(stmt, "periods", [])]
                return _dataframe_to_statement_report(
                    stmt.to_dataframe(),
                    _period_dates(period_labels),
                )
            except Exception as exc:
                logger.warning("Could not construct SEC statement for %s: %s", clean_ticker, exc)
                return None

        bs_report = _reorder_balance_sheet(_fetch_stmt(comp.balance_sheet, periods=periods))
        is_report = _ensure_derived_ebit_row(_fetch_stmt(comp.income_statement, periods=periods))
        cf_report = _ensure_derived_capex_row(_fetch_stmt(comp.cash_flow_statement, periods=periods))

        q_bs_report = None
        q_is_report = None
        q_cf_report = None
        if include_quarterly:
            q_periods = min(periods * 4, 40)
            q_bs_report = _reorder_balance_sheet(_fetch_stmt(comp.balance_sheet, periods=q_periods, annual=False))
            q_is_report = _ensure_derived_ebit_row(_fetch_stmt(comp.income_statement, periods=q_periods, annual=False))
            q_cf_report = _ensure_derived_capex_row(_fetch_stmt(comp.cash_flow_statement, periods=q_periods, annual=False))

        # TTM Views (Annual + TTM column, and Rolling 4Q TTM)
        ttm_is = _build_ttm_statement(is_report, q_is_report, rolling=False)
        ttm_cf = _build_ttm_statement(cf_report, q_cf_report, rolling=False)
        q_ttm_is = _build_ttm_statement(is_report, q_is_report, rolling=True)
        q_ttm_cf = _build_ttm_statement(cf_report, q_cf_report, rolling=True)

        shares_by_period = _extract_period_end_shares(bs_report, q_bs_report)
        period_end_dates: Dict[str, str] = {}
        all_statement_periods: List[str] = []
        for rep in (bs_report, is_report, cf_report, q_bs_report, q_is_report, q_cf_report):
            if rep:
                period_end_dates.update(rep.period_end_dates)
                for p in rep.periods:
                    if p not in all_statement_periods:
                        all_statement_periods.append(p)

        if statement_facts_df is not None and all_statement_periods:
            facts_shares = _extract_period_end_shares_from_facts(
                statement_facts_df,
                period_end_dates,
                all_statement_periods,
            )
            for p, sh in facts_shares.items():
                shares_by_period.setdefault(p, sh)

        # Backfill FY YYYY <-> Q4 YYYY when they share the fiscal year-end
        for p in list(shares_by_period.keys()):
            if p.startswith("FY "):
                q4_p = "Q4 " + p[3:]
                shares_by_period.setdefault(q4_p, shares_by_period[p])
            elif p.startswith("Q4 "):
                fy_p = "FY " + p[3:]
                shares_by_period.setdefault(fy_p, shares_by_period[p])

        market_snapshot = _load_local_market_snapshot(clean_ticker)
        latest_shares = market_snapshot.get("shares_outstanding")
        if latest_shares is None:
            comp_shares = getattr(comp, "shares_outstanding", None)
            if comp_shares and math.isfinite(float(comp_shares)) and float(comp_shares) > 0:
                latest_shares = float(comp_shares)
        if latest_shares is None:
            try:
                live_md = get_integrator().market.get_market_data(clean_ticker)
                if live_md and live_md.shares_outstanding > 0:
                    latest_shares = float(live_md.shares_outstanding)
            except Exception:
                pass
        if latest_shares is None:
            for p in all_statement_periods:
                if p in shares_by_period:
                    latest_shares = shares_by_period[p]
                    break

        market_cap_val = market_snapshot.get("market_cap")
        market_cap_by_period = _calculate_period_end_market_caps(
            shares_by_period,
            period_end_dates,
            market_snapshot.get("period_end_prices", {}),
        )

        # Derived FCFF Sections (Annual, Quarterly, TTM)
        derived_fcff_annual = _build_derived_fcff_report(
            is_report,
            cf_report,
            market_cap_val,
            market_cap_by_period=market_cap_by_period,
        )
        annual_5y_avg = None
        if derived_fcff_annual:
            for r in derived_fcff_annual.rows:
                if r.concept == "Derived_FCFF_5Y_Avg" and derived_fcff_annual.periods:
                    annual_5y_avg = r.values.get(derived_fcff_annual.periods[0])
                    break
        derived_fcff_quarterly = _build_derived_fcff_report(
            q_is_report,
            q_cf_report,
            market_cap_val,
            annual_5y_avg,
            market_cap_by_period,
        )
        derived_fcff_ttm = _build_derived_fcff_report(
            ttm_is,
            ttm_cf,
            market_cap_val,
            annual_5y_avg,
            market_cap_by_period,
        )

        # Filing-sourced WACC & Risk Disclosures (Bank Debt, RSUs)
        filing_wacc_pct, filing_wacc_note, bank_debt_disclosures, rsu_disclosures = _extract_filing_wacc_and_risks(comp)

        res = CompanyStatementsResponse(
            ticker=clean_ticker,
            company_name=comp.name if hasattr(comp, "name") else clean_ticker,
            balance_sheet=bs_report,
            income_statement=is_report,
            cash_flow=cf_report,
            quarterly_balance_sheet=q_bs_report,
            quarterly_income_statement=q_is_report,
            quarterly_cash_flow=q_cf_report,
            ttm_income_statement=ttm_is,
            ttm_cash_flow=ttm_cf,
            quarterly_ttm_income_statement=q_ttm_is,
            quarterly_ttm_cash_flow=q_ttm_cf,
            derived_fcff_annual=derived_fcff_annual,
            derived_fcff_quarterly=derived_fcff_quarterly,
            derived_fcff_ttm=derived_fcff_ttm,
            filing_wacc_pct=filing_wacc_pct,
            filing_wacc_note=filing_wacc_note,
            bank_debt_disclosures=bank_debt_disclosures,
            rsu_disclosures=rsu_disclosures,
            shares_by_period=shares_by_period,
            latest_shares_outstanding=latest_shares,
            latest_floating_shares=latest_shares,
            market_data_retrieved_at=market_snapshot.get("market_data_retrieved_at"),
            market_data_status=market_snapshot.get("market_data_status"),
            period_end_prices_retrieved_at=market_snapshot.get("period_end_prices_retrieved_at"),
            period_end_prices_status=market_snapshot.get("period_end_prices_status"),
        )
        _statements_cache[cache_key] = res
        return res

    except Exception as e:
        raise HTTPException(
            status_code=404,
            detail=f"Could not retrieve financial statements for {clean_ticker}: {str(e)}"
        )

@router.get("/{ticker}/filing/{accession_number}", response_model=FilingContentResponse)
def get_filing_document(
    ticker: str,
    accession_number: str,
    section: Optional[str] = Query(None, description="Optional specific Item or section name (e.g. 'Item 1')")
):
    """
    Retrieve the in-platform text of an SEC filing or a specific Item/section.
    Supports Forms 10-K, 10-Q, 8-K, 13F and other regulatory documents.
    """
    clean_ticker = ticker.upper().strip()
    cache_key = f"{clean_ticker}_{accession_number}_{section or 'ALL'}"
    if cache_key in _filing_content_cache:
        return _filing_content_cache[cache_key]

    try:
        comp = edgar.Company(clean_ticker)
        filings = comp.get_filings()
        target = None
        for f in filings:
            acc = getattr(f, "accession_number", getattr(f, "accession_no", ""))
            if acc == accession_number:
                target = f
                break

        if not target:
            raise HTTPException(status_code=404, detail=f"Filing {accession_number} not found for {clean_ticker}")

        obj = target.obj()
        available_sections = []
        if hasattr(obj, "items") and obj.items:
            available_sections = list(obj.items)
        elif hasattr(obj, "sections") and obj.sections:
            available_sections = list(obj.sections)

        section_bookmarks = [
            FilingSectionItem(id=str(s), title=_format_section_title(str(s)))
            for s in available_sections
        ]

        # Extract filing attachments / exhibits
        attachments: List[FilingAttachmentItem] = []
        try:
            cik = getattr(comp, "cik", "")
            acc_nodash = accession_number.replace("-", "")
            raw_atts = getattr(target, "attachments", None)
            if raw_atts:
                for att in list(raw_atts)[:40]:
                    doc_name = str(getattr(att, "document", "") or "")
                    if not doc_name:
                        continue
                    desc = str(getattr(att, "description", "") or "")
                    doc_type = str(getattr(att, "document_type", getattr(att, "type", "")) or "")
                    att_url = getattr(att, "url", "") or (
                        f"https://www.sec.gov/Archives/edgar/data/{cik}/{acc_nodash}/{doc_name}"
                        if cik and acc_nodash else ""
                    )
                    attachments.append(FilingAttachmentItem(
                        document=doc_name,
                        description=desc,
                        doc_type=doc_type,
                        url=att_url
                    ))
        except Exception:
            pass

        content = ""
        selected_section = section

        if section:
            # Prefer structured Markdown via obj.section(section).markdown() to preserve tables!
            if hasattr(obj, "section") and callable(obj.section):
                try:
                    sec_item = obj.section(section, strict=False)
                    if sec_item is not None:
                        if hasattr(sec_item, "markdown") and callable(sec_item.markdown):
                            content = str(sec_item.markdown())
                        elif hasattr(sec_item, "text") and callable(sec_item.text):
                            content = str(sec_item.text())
                except Exception:
                    content = ""
            if not content and hasattr(obj, "__getitem__"):
                try:
                    sec_obj = obj[section]
                    if hasattr(sec_obj, "markdown") and callable(sec_obj.markdown):
                        content = str(sec_obj.markdown())
                    else:
                        content = str(sec_obj)
                except Exception:
                    content = f"Section '{section}' could not be extracted directly. Displaying filing text overview."

        if not content:
            if hasattr(target, "markdown") and callable(target.markdown):
                try:
                    content = str(target.markdown())[:120000]
                except Exception:
                    content = ""
            if not content and hasattr(obj, "text") and obj.text:
                content = str(obj.text)[:120000]
            elif not content:
                content = str(obj)[:120000]

        sec_url = getattr(target, "url", getattr(target, "homepage_url", ""))

        res = FilingContentResponse(
            ticker=clean_ticker,
            accession_number=accession_number,
            form=str(target.form),
            filing_date=str(target.filing_date) if target.filing_date else "",
            report_date=str(getattr(target, "report_date", "")) if getattr(target, "report_date", None) else None,
            available_sections=[str(s) for s in available_sections],
            section_bookmarks=section_bookmarks,
            attachments=attachments,
            selected_section=selected_section,
            content=content,
            sec_url=sec_url
        )
        _filing_content_cache[cache_key] = res
        return res

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to load filing content for {accession_number}: {str(e)}"
        )

@router.post("/{ticker}/filing-diff", response_model=FilingDiffResponse)
def compute_filing_redline_diff(
    ticker: str,
    payload: FilingDiffRequest
):
    """
    Compute word-level redline comparison between two filings of the same company
    (e.g. 2026 10-K vs 2025 10-K for 'Item 1 - Business' or 'Item 1A - Risk Factors').
    Returns an inline token stream tagging equal, added, and removed words.
    """
    clean_ticker = ticker.upper().strip()
    cache_key = f"{clean_ticker}_{payload.accession_1}_{payload.accession_2}_{payload.section}"
    if cache_key in _filing_diff_cache:
        return _filing_diff_cache[cache_key]

    try:
        comp = edgar.Company(clean_ticker)
        filings = comp.get_filings(form=payload.form)
        
        f1 = None
        f2 = None
        for f in filings:
            acc = getattr(f, "accession_number", getattr(f, "accession_no", ""))
            if acc == payload.accession_1:
                f1 = f
            elif acc == payload.accession_2:
                f2 = f
            if f1 and f2:
                break

        if not f1 or not f2:
            raise HTTPException(
                status_code=404,
                detail=f"One or both filings ({payload.accession_1}, {payload.accession_2}) not found for {clean_ticker}"
            )

        obj1 = f1.obj()
        obj2 = f2.obj()

        def extract_text(obj, sec):
            if sec and hasattr(obj, "section") and callable(obj.section):
                try:
                    sec_item = obj.section(sec, strict=False)
                    if sec_item is not None and hasattr(sec_item, "markdown"):
                        t = str(sec_item.markdown())
                        if t and len(t) > 20:
                            return t
                except Exception:
                    pass
            if sec and hasattr(obj, "__getitem__"):
                try:
                    t = str(obj[sec])
                    if t and len(t) > 20: return t
                except Exception:
                    pass
            if hasattr(obj, "text") and obj.text:
                return str(obj.text)[:50000]
            return str(obj)[:50000]

        # f2 is considered older/comparison, f1 is considered newer
        text_old = extract_text(obj2, payload.section)
        text_new = extract_text(obj1, payload.section)

        # Preserve newline boundaries so paragraphs and tables remain structured
        words_old = re.findall(r'\S+|\n', text_old)
        words_new = re.findall(r'\S+|\n', text_new)

        matcher = difflib.SequenceMatcher(None, words_old, words_new)
        similarity_pct = round(matcher.ratio() * 100, 1)

        tokens: List[DiffToken] = []
        words_added = 0
        words_removed = 0

        def _join_tokens(seg: List[str]) -> str:
            out = []
            for w in seg:
                if w == "\n":
                    out.append("\n")
                else:
                    if out and out[-1] != "\n":
                        out.append(" ")
                    out.append(w)
            return "".join(out)

        for tag, i1, i2, j1, j2 in matcher.get_opcodes():
            if tag == "equal":
                tokens.append(DiffToken(type="equal", text=_join_tokens(words_old[i1:i2])))
            elif tag == "replace":
                tokens.append(DiffToken(type="removed", text=_join_tokens(words_old[i1:i2])))
                tokens.append(DiffToken(type="added", text=_join_tokens(words_new[j1:j2])))
                words_removed += sum(1 for w in words_old[i1:i2] if w != "\n")
                words_added += sum(1 for w in words_new[j1:j2] if w != "\n")
            elif tag == "delete":
                tokens.append(DiffToken(type="removed", text=_join_tokens(words_old[i1:i2])))
                words_removed += sum(1 for w in words_old[i1:i2] if w != "\n")
            elif tag == "insert":
                tokens.append(DiffToken(type="added", text=_join_tokens(words_new[j1:j2])))
                words_added += sum(1 for w in words_new[j1:j2] if w != "\n")

        res = FilingDiffResponse(
            ticker=clean_ticker,
            form=payload.form,
            section=payload.section,
            accession_1=payload.accession_1,
            accession_2=payload.accession_2,
            date_1=str(f1.filing_date) if f1.filing_date else "",
            date_2=str(f2.filing_date) if f2.filing_date else "",
            similarity_pct=similarity_pct,
            words_added=words_added,
            words_removed=words_removed,
            tokens=tokens
        )
        _filing_diff_cache[cache_key] = res
        return res

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error computing filing diff: {str(e)}"
        )

@router.get("/{ticker}/filings", response_model=List[SECFilingItem])
def get_company_filings(
    ticker: str,
    sec_provider: SECProvider = Depends(get_sec_provider),
    forms: Optional[str] = Query(default=None, description="Comma-separated forms (e.g. 10-K,10-Q,8-K) or ALL"),
    period: Optional[str] = Query(default="all", description="Preset: last_quarter, last_4_quarters, last_year, last_5_years, all"),
    start_date: Optional[str] = Query(default=None, description="YYYY-MM-DD start date"),
    end_date: Optional[str] = Query(default=None, description="YYYY-MM-DD end date"),
    limit: int = Query(default=50, ge=1, le=200)
):
    """Retrieve official SEC filings with form, period preset, and date-range filtering."""
    clean_ticker = ticker.upper().strip()
    form_list: Optional[List[str]] = None
    if forms and forms.upper() != "ALL":
        form_list = [f.strip() for f in forms.split(",") if f.strip()]

    eff_start = start_date
    today = date.today()
    if not eff_start and period and period != "all":
        days_map = {
            "last_quarter": 95,
            "last_4_quarters": 370,
            "last_year": 366,
            "last_5_years": 365 * 5 + 2,
        }
        if period in days_map:
            eff_start = (today - timedelta(days=days_map[period])).isoformat()

    raw = sec_provider.get_filings(
        clean_ticker,
        forms=form_list,
        limit=limit,
        start_date=eff_start,
        end_date=end_date,
    )
    return [SECFilingItem(**f) for f in raw]

@router.get("/{ticker}/sec-facts")
def get_company_sec_facts(ticker: str):
    """Fetch raw filing EntityFacts summary directly from SEC edgartools."""
    clean_ticker = ticker.upper().strip()
    try:
        comp = edgar.Company(clean_ticker)
        facts = comp.facts
        if facts is None:
            return {"ticker": clean_ticker, "status": "no_facts_available"}
        
        # Return summary of available XBRL facts
        facts_summary = {}
        if hasattr(facts, "us_gaap"):
            facts_summary["us_gaap_facts_count"] = len(facts.us_gaap) if hasattr(facts.us_gaap, "__len__") else "available"
        if hasattr(facts, "dei"):
            facts_summary["dei_facts_count"] = len(facts.dei) if hasattr(facts.dei, "__len__") else "available"

        return {
            "ticker": clean_ticker,
            "company_name": comp.name if hasattr(comp, "name") else clean_ticker,
            "cik": comp.cik if hasattr(comp, "cik") else None,
            "is_foreign": getattr(comp, "is_foreign", False),
            "facts_summary": facts_summary
        }
    except Exception as e:
        return {
            "ticker": clean_ticker,
            "status": "error",
            "message": str(e)
        }


# =============================================================================
# STAGE 2 ENDPOINTS: FORM 4 INSIDERS, FORM 8-K EVENTS, DEF 14A, TEXT SEARCH
# =============================================================================

_insider_cache: Dict[str, InsiderRadarResponse] = {}
_events_cache: Dict[str, MaterialEventsResponse] = {}
_governance_cache: Dict[str, GovernanceResponse] = {}


@router.get("/{ticker}/insider-trades", response_model=InsiderRadarResponse)
def get_insider_trades(ticker: str):
    """
    Form 4 Insider Trading & 30-day Cluster Buying Radar.
    Detects open-market purchases ('P') and sales ('S') across recent Form 4 filings.
    """
    clean_ticker = ticker.upper().strip()
    if clean_ticker in _insider_cache:
        return _insider_cache[clean_ticker]

    try:
        comp = edgar.Company(clean_ticker)
        filings = comp.get_filings(form="4")
        if not filings:
            res = InsiderRadarResponse(ticker=clean_ticker)
            _insider_cache[clean_ticker] = res
            return res

        txs: List[InsiderTransactionItem] = []
        recent_buyers = set()
        total_buy_usd = 0.0
        total_sell_usd = 0.0
        cutoff_30d = (date.today() - timedelta(days=30)).isoformat()

        for f in filings[:12]:
            f_date = str(getattr(f, "filing_date", "") or "")
            f_url = str(getattr(f, "url", getattr(f, "homepage_url", "")) or "")
            try:
                ownership = f.obj()
                insider_name = str(
                    getattr(ownership, "reporting_owner_name", None)
                    or getattr(ownership, "insider_name", None)
                    or "Insider"
                )
                title = str(
                    getattr(ownership, "reporting_owner_relationship", None)
                    or getattr(ownership, "position", "")
                    or ""
                )

                # edgartools Ownership exposes non_derivative_table / transactions / get_transactions()
                raw_txs = []
                if hasattr(ownership, "non_derivative_table") and ownership.non_derivative_table is not None:
                    ndt = ownership.non_derivative_table
                    if hasattr(ndt, "transactions") and ndt.transactions is not None:
                        raw_txs = ndt.transactions
                elif hasattr(ownership, "transactions") and ownership.transactions is not None:
                    raw_txs = ownership.transactions

                if isinstance(raw_txs, pd.DataFrame) and not raw_txs.empty:
                    for _, r in raw_txs.iterrows():
                        code = str(r.get("TransactionCode", r.get("transaction_code", r.get("Code", ""))) or "").strip().upper()
                        shares = float(r.get("Shares", r.get("shares", 0)) or 0)
                        price_val = r.get("Price", r.get("price", None))
                        price = float(price_val) if pd.notnull(price_val) and price_val != "" else None
                        tx_date = str(r.get("Date", r.get("transaction_date", f_date)) or f_date)
                        val_usd = round(shares * price, 2) if (shares and price) else None

                        if code == "P" and shares > 0:
                            if val_usd:
                                total_buy_usd += val_usd
                            if f_date >= cutoff_30d:
                                recent_buyers.add(insider_name)
                        elif code == "S" and shares > 0 and val_usd:
                            total_sell_usd += val_usd

                        if code in ("P", "S", "M", "A"):
                            txs.append(InsiderTransactionItem(
                                filing_date=f_date,
                                transaction_date=tx_date,
                                insider_name=insider_name,
                                title=title[:60],
                                transaction_code=code,
                                shares=shares,
                                price=price,
                                value_usd=val_usd,
                                sec_url=f_url,
                            ))
            except Exception:
                continue

        res = InsiderRadarResponse(
            ticker=clean_ticker,
            cluster_buying_detected=len(recent_buyers) >= 3,
            cluster_buyers_count=len(recent_buyers),
            total_purchases_usd=round(total_buy_usd, 2),
            total_sales_usd=round(total_sell_usd, 2),
            transactions=txs[:40],
        )
        _insider_cache[clean_ticker] = res
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load insider trades for {clean_ticker}: {str(e)}")


@router.get("/{ticker}/material-events", response_model=MaterialEventsResponse)
def get_material_events(ticker: str):
    """Form 8-K Material Corporate Events feed with Item classifications."""
    clean_ticker = ticker.upper().strip()
    if clean_ticker in _events_cache:
        return _events_cache[clean_ticker]

    try:
        comp = edgar.Company(clean_ticker)
        filings = comp.get_filings(form="8-K")
        events: List[MaterialEventItem] = []

        if filings:
            for f in filings[:10]:
                acc = str(getattr(f, "accession_no", "") or getattr(f, "accession_number", "") or "")
                f_date = str(getattr(f, "filing_date", "") or "")
                f_url = str(getattr(f, "url", getattr(f, "homepage_url", "")) or "")
                items: List[str] = []
                summary = ""
                attachments: List[Dict[str, str]] = []
                try:
                    obj = f.obj()
                    if hasattr(obj, "items") and obj.items:
                        items = [_format_section_title(str(it)) for it in obj.items]
                    if hasattr(f, "markdown") and callable(f.markdown):
                        summary = str(f.markdown()).strip()
                    elif hasattr(obj, "text") and obj.text:
                        summary = str(obj.text).strip()
                    # Strip stray HTML/XML/XBRL tags so 8-K reads cleanly for humans
                    if summary:
                        summary = re.sub(r"<[^>]+>", " ", summary)
                        summary = re.sub(r"&nbsp;|&#160;", " ", summary)
                        summary = re.sub(r"\n{3,}", "\n\n", summary)[:6000]
                except Exception:
                    pass
                try:
                    if hasattr(f, "attachments") and f.attachments:
                        for att in list(f.attachments)[:20]:
                            att_doc = str(getattr(att, "document", "") or "")
                            att_desc = str(getattr(att, "description", "") or getattr(att, "document_type", "") or att_doc)
                            att_type = str(getattr(att, "document_type", "") or "")
                            att_url = str(getattr(att, "url", "") or "")
                            if not att_url and f_url and att_doc:
                                base_dir = f_url.rsplit("/", 1)[0]
                                att_url = f"{base_dir}/{att_doc}"
                            attachments.append({
                                "title": att_desc,
                                "document": att_doc,
                                "document_type": att_type,
                                "url": att_url,
                            })
                except Exception:
                    pass
                events.append(MaterialEventItem(
                    filing_date=f_date,
                    accession_number=acc or f"{f_date}-8k",
                    items=items,
                    summary=summary,
                    sec_url=f_url,
                    attachments=attachments,
                ))

        res = MaterialEventsResponse(ticker=clean_ticker, events=events)
        _events_cache[clean_ticker] = res
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load 8-K material events for {clean_ticker}: {str(e)}")


@router.get("/{ticker}/governance", response_model=GovernanceResponse)
def get_governance_proxy(ticker: str):
    """DEF 14A Proxy Statement & Executive Compensation summary."""
    clean_ticker = ticker.upper().strip()
    if clean_ticker in _governance_cache:
        return _governance_cache[clean_ticker]

    try:
        comp = edgar.Company(clean_ticker)
        filings = comp.get_filings(form="DEF 14A")
        if not filings:
            res = GovernanceResponse(ticker=clean_ticker, summary="No DEF 14A proxy statement found.")
            _governance_cache[clean_ticker] = res
            return res

        latest = filings[0]
        acc = getattr(latest, "accession_number", getattr(latest, "accession_no", ""))
        f_date = str(getattr(latest, "filing_date", "") or "")
        f_url = str(getattr(latest, "url", getattr(latest, "homepage_url", "")) or "")
        comp_rows: List[Dict[str, Any]] = []
        summary = ""

        try:
            obj = latest.obj()
            df_comp = getattr(obj, "executive_compensation", None)
            if isinstance(df_comp, pd.DataFrame) and not df_comp.empty:
                comp_rows = df_comp.head(15).fillna("").to_dict(orient="records")
            if hasattr(latest, "markdown"):
                summary = str(latest.markdown())[:2000]
        except Exception:
            pass

        res = GovernanceResponse(
            ticker=clean_ticker,
            filing_date=f_date,
            accession_number=acc,
            sec_url=f_url,
            summary=summary or f"DEF 14A Proxy Statement filed {f_date}.",
            compensation_rows=comp_rows,
        )
        _governance_cache[clean_ticker] = res
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load DEF 14A governance for {clean_ticker}: {str(e)}")


@router.post("/{ticker}/search-filing", response_model=FilingSearchResponse)
def search_company_filing(ticker: str, payload: FilingSearchRequest):
    """Full-text keyword search across a company's 10-K/10-Q sections."""
    clean_ticker = ticker.upper().strip()
    try:
        comp = edgar.Company(clean_ticker)
        filings = comp.get_filings(form=payload.form)
        if not filings:
            raise HTTPException(status_code=404, detail=f"No {payload.form} filings found for {clean_ticker}")

        target = filings[0]
        if payload.accession_number:
            for f in filings:
                acc = getattr(f, "accession_number", getattr(f, "accession_no", ""))
                if acc == payload.accession_number:
                    target = f
                    break

        acc = getattr(target, "accession_number", getattr(target, "accession_no", ""))
        f_date = str(getattr(target, "filing_date", "") or "")
        obj = target.obj()
        sections = list(obj.items) if hasattr(obj, "items") and obj.items else ["Document"]

        hits: List[FilingSearchHit] = []
        pattern = re.compile(re.escape(payload.query), re.IGNORECASE)

        for sec in sections:
            try:
                sec_text = str(obj[sec]) if hasattr(obj, "__getitem__") and sec != "Document" else str(target.markdown())
            except Exception:
                continue
            for m in pattern.finditer(sec_text):
                start = max(0, m.start() - 120)
                end = min(len(sec_text), m.end() + 180)
                snippet = sec_text[start:end].replace("\n", " ").strip()
                hits.append(FilingSearchHit(
                    section_id=str(sec) if sec != "Document" else "",
                    section=_format_section_title(str(sec)),
                    snippet=f"...{snippet}...",
                ))
                if len(hits) >= 30:
                    break
            if len(hits) >= 30:
                break

        return FilingSearchResponse(
            ticker=clean_ticker,
            form=str(target.form),
            filing_date=f_date,
            accession_number=acc,
            query=payload.query,
            total_hits=len(hits),
            hits=hits,
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")


_non_recurring_cache: Dict[str, NonRecurringResponse] = {}
_seasonality_cache: Dict[str, SeasonalityResponse] = {}


@router.get("/{ticker}/non-recurring", response_model=NonRecurringResponse)
def get_non_recurring_items(ticker: str):
    """
    Detect non-recurring OpEx (restructuring, impairments, legal settlements, gains/losses)
    and separate estimated maintenance vs. growth CapEx (CapEx vs. D&A).
    """
    clean_ticker = ticker.upper().strip()
    if clean_ticker in _non_recurring_cache:
        return _non_recurring_cache[clean_ticker]

    try:
        comp = edgar.Company(clean_ticker)
        items: List[NonRecurringItem] = []

        is_stmt = comp.income_statement(periods=5)
        cf_stmt = comp.cash_flow_statement(periods=5)
        is_df = is_stmt.to_dataframe() if is_stmt else None
        cf_df = cf_stmt.to_dataframe() if cf_stmt else None

        meta_cols = {
            "concept", "label", "depth", "is_abstract", "is_total", "section", "confidence",
            "level", "abstract", "dimension", "is_breakdown", "dimension_axis", "dimension_member",
            "dimension_member_label", "dimension_label", "balance", "weight", "preferred_sign",
            "parent_concept", "parent_abstract_concept",
        }

        one_off_keywords = (
            "restructuring", "impairment", "goodwillimpairment", "litigation",
            "settlement", "gainlossonsale", "discontinuedoperations", "severance"
        )
        if is_df is not None and not is_df.empty:
            p_cols = sorted([c for c in is_df.columns if c not in meta_cols], reverse=True)
            latest_p = p_cols[0] if p_cols else ""
            for _, r in is_df.iterrows():
                concept = str(r.get("concept", "")).lower()
                label = str(r.get("label", concept))
                if any(kw in concept or kw in label.lower() for kw in one_off_keywords):
                    val = r.get(latest_p)
                    if pd.notnull(val) and float(val) != 0:
                        items.append(NonRecurringItem(
                            category="OPEX_ONE_OFF",
                            label=label,
                            amount=float(val),
                            period=str(latest_p),
                            note="Flagged non-recurring operating item from US-GAAP Income Statement."
                        ))

        capex_to_da = None
        est_maint = None
        est_growth = None
        if cf_df is not None and not cf_df.empty:
            p_cols = sorted([c for c in cf_df.columns if c not in meta_cols], reverse=True)
            latest_p = p_cols[0] if p_cols else ""
            capex_val = 0.0
            da_val = 0.0
            for _, r in cf_df.iterrows():
                c_low = str(r.get("concept", "")).lower()
                l_low = str(r.get("label", "")).lower()
                val = r.get(latest_p)
                if not pd.notnull(val):
                    continue
                if "paymentstoacquirepropertyplantandequipment" in c_low or "capitalexpenditure" in l_low:
                    capex_val = abs(float(val))
                if "depreciation" in c_low or "depreciation" in l_low:
                    da_val = max(da_val, abs(float(val)))
            if capex_val > 0 and da_val > 0:
                capex_to_da = round(capex_val / da_val, 2)
                est_maint = round(min(capex_val, da_val), 2)
                est_growth = round(max(0.0, capex_val - da_val), 2)
                if capex_to_da >= 1.35:
                    items.append(NonRecurringItem(
                        category="CAPEX_SPIKE",
                        label=f"CapEx / D&A = {capex_to_da}x (Growth/Expansion Cycle)",
                        amount=est_growth,
                        period=str(latest_p),
                        note="CapEx exceeds Depreciation by >35%, indicating growth/expansion CapEx above maintenance."
                    ))

        res = NonRecurringResponse(
            ticker=clean_ticker,
            capex_to_da_ratio=capex_to_da,
            estimated_maintenance_capex=est_maint,
            estimated_growth_capex=est_growth,
            items=items,
        )
        _non_recurring_cache[clean_ticker] = res
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Non-recurring analysis failed: {str(e)}")


@router.get("/{ticker}/seasonality", response_model=SeasonalityResponse)
def get_seasonality_analysis(ticker: str):
    """
    Analyze quarterly Revenue & Inventory seasonality and multi-year cyclicality (Q1-Q4).
    """
    clean_ticker = ticker.upper().strip()
    if clean_ticker in _seasonality_cache:
        return _seasonality_cache[clean_ticker]

    try:
        comp = edgar.Company(clean_ticker)
        is_q = comp.income_statement(periods=24, annual=False)
        bs_q = comp.balance_sheet(periods=24, annual=False)
        is_df = is_q.to_dataframe() if is_q else None
        bs_df = bs_q.to_dataframe() if bs_q else None

        meta_cols = {
            "concept", "label", "depth", "is_abstract", "is_total", "section", "confidence",
            "level", "abstract", "dimension", "is_breakdown", "dimension_axis", "dimension_member",
            "dimension_member_label", "dimension_label", "balance", "weight", "preferred_sign",
            "parent_concept", "parent_abstract_concept",
        }

        rev_map: Dict[str, float] = {}
        inv_map: Dict[str, float] = {}

        if is_df is not None and not is_df.empty:
            q_cols = [c for c in is_df.columns if c not in meta_cols]
            for _, r in is_df.iterrows():
                if bool(r.get("is_abstract", False)):
                    continue
                c_low = str(r.get("concept", "")).lower()
                l_low = str(r.get("label", "")).lower()
                if ("revenue" in c_low or "sales" in c_low or "revenue" in l_low) and not rev_map:
                    candidate: Dict[str, float] = {}
                    for p in q_cols:
                        if pd.notnull(r.get(p)):
                            candidate[str(p)] = float(r.get(p))
                    if candidate:
                        rev_map = candidate
                        break

        if bs_df is not None and not bs_df.empty:
            q_cols = [c for c in bs_df.columns if c not in meta_cols]
            for _, r in bs_df.iterrows():
                if bool(r.get("is_abstract", False)):
                    continue
                c_low = str(r.get("concept", "")).lower()
                l_low = str(r.get("label", "")).lower()
                if ("inventory" in c_low or "inventories" in c_low or "inventory" in l_low) and not inv_map:
                    candidate = {}
                    for p in q_cols:
                        if pd.notnull(r.get(p)):
                            candidate[str(p)] = float(r.get(p))
                    if candidate:
                        inv_map = candidate
                        break

        all_periods = sorted(set(list(rev_map.keys()) + list(inv_map.keys())))
        points: List[SeasonalityQuarterPoint] = []
        q_buckets: Dict[str, Dict[str, List[float]]] = {
            f"Q{q}": {"rev": [], "inv": []} for q in (1, 2, 3, 4)
        }

        for p in all_periods:
            # Parse Q1..Q4 and year from strings like 'Q1 2025' or '2025-03-31'
            q_match = re.search(r"Q([1-4])", p, re.IGNORECASE)
            y_match = re.search(r"(20\d{2}|19\d{2})", p)
            if q_match:
                fq = f"Q{q_match.group(1)}"
            else:
                m_match = re.search(r"-(\d{2})-", p)
                month = int(m_match.group(1)) if m_match else 3
                fq = f"Q{((month - 1) // 3) + 1}"
            fy = y_match.group(1) if y_match else p[:4]

            rv = rev_map.get(p)
            iv = inv_map.get(p)
            points.append(SeasonalityQuarterPoint(
                period=p,
                fiscal_quarter=fq,
                fiscal_year=fy,
                revenue=rv,
                inventory=iv,
            ))
            if rv is not None:
                q_buckets[fq]["rev"].append(rv)
            if iv is not None:
                q_buckets[fq]["inv"].append(iv)

        quarter_averages: Dict[str, Dict[str, Optional[float]]] = {}
        for fq, vals in q_buckets.items():
            quarter_averages[fq] = {
                "avg_revenue": round(sum(vals["rev"]) / len(vals["rev"]), 2) if vals["rev"] else None,
                "avg_inventory": round(sum(vals["inv"]) / len(vals["inv"]), 2) if vals["inv"] else None,
            }

        res = SeasonalityResponse(
            ticker=clean_ticker,
            points=points,
            quarter_averages=quarter_averages,
        )
        _seasonality_cache[clean_ticker] = res
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Seasonality analysis failed: {str(e)}")


_critical_matters_cache: Dict[str, CriticalMattersResponse] = {}


def _clean_excerpt(txt: str) -> str:
    txt = re.sub(r"[*_`#|>]+", " ", txt)
    txt = txt.replace("\\.", ".").replace("\\(", "(").replace("\\)", ")")
    return re.sub(r"\s+", " ", txt).strip()


@router.get("/{ticker}/critical-matters", response_model=CriticalMattersResponse)
def get_filing_critical_matters(
    ticker: str,
    integrator: DataIntegrator = Depends(get_integrator),
):
    """
    Issue #7: Extract 3 critical filing intelligence panels for the individual stock view:
      1. Debt & Leverage Profile (10-K BS + Item 7/8 debt, commitments & covenant notes)
      2. Critical Audit Matters (10-K Item 8 Independent Auditor's Report)
      3. CEO & Chairman Roles (DEF 14A Proxy leadership structure, independence & exec comp)
    """
    clean_ticker = ticker.upper().strip()
    if clean_ticker in _critical_matters_cache:
        return _critical_matters_cache[clean_ticker]

    try:
        comp = edgar.Company(clean_ticker)

        # 1. Numeric debt figures from company cache or SECProvider (enrich=True)
        st_debt = 0.0
        lt_debt = 0.0
        tot_liab = 0.0
        try:
            if clean_ticker in _company_cache:
                fs_cached = _company_cache[clean_ticker].financial_statement
                st_debt = float(fs_cached.get("short_term_debt") or 0.0)
                lt_debt = float(fs_cached.get("long_term_debt") or 0.0)
                tot_liab = float(fs_cached.get("total_liabilities") or 0.0)
            else:
                fs = integrator.sec.get_financials(clean_ticker, enrich=True)
                if fs:
                    st_debt = float(fs.short_term_debt or 0.0)
                    lt_debt = float(fs.long_term_debt or 0.0)
                    tot_liab = float(fs.total_liabilities or 0.0)
        except Exception:
            pass

        ten_k_date = ""
        ten_k_acc = ""
        ten_k_url = ""
        debt_excerpts: List[str] = []
        cov_excerpts: List[str] = []
        cam_items: List[CriticalAuditMatterItem] = []

        filings_10k = comp.get_filings(form="10-K")
        if filings_10k and len(filings_10k) > 0:
            latest_k = filings_10k[0]
            ten_k_date = str(getattr(latest_k, "filing_date", "") or "")
            ten_k_acc = str(getattr(latest_k, "accession_number", getattr(latest_k, "accession_no", "")) or "")
            ten_k_url = str(getattr(latest_k, "url", getattr(latest_k, "homepage_url", "")) or "")
            obj_k = latest_k.obj()

            sec7_txt = ""
            sec8_txt = ""
            if hasattr(obj_k, "section") and callable(obj_k.section):
                try:
                    s7 = obj_k.section("Item 7", strict=False)
                    if s7 and hasattr(s7, "markdown"):
                        sec7_txt = str(s7.markdown())
                except Exception:
                    pass
                try:
                    s8 = obj_k.section("Item 8", strict=False)
                    if s8 and hasattr(s8, "markdown"):
                        sec8_txt = str(s8.markdown())
                except Exception:
                    pass

            combined_debt_txt = "\n".join([sec7_txt, sec8_txt])
            for m in re.finditer(
                r"([^.\n|]{0,90}(?:revolving credit|credit facility|senior notes|term loan|commercial paper|commitments and contingencies)[^.\n|]{0,160}\.)",
                combined_debt_txt,
                re.IGNORECASE,
            ):
                ex = _clean_excerpt(m.group(1))
                if len(ex) > 40 and ex not in debt_excerpts:
                    debt_excerpts.append(ex)
                if len(debt_excerpts) >= 3:
                    break

            for m in re.finditer(
                r"([^.\n|]{0,90}(?:covenant|leverage ratio|maturit|due in 20\d{2}|principal payments)[^.\n|]{0,160}\.)",
                combined_debt_txt,
                re.IGNORECASE,
            ):
                ex = _clean_excerpt(m.group(1))
                if len(ex) > 40 and ex not in cov_excerpts:
                    cov_excerpts.append(ex)
                if len(cov_excerpts) >= 3:
                    break

            # 2. Extract Critical Audit Matters (CAMs) from Item 8
            if sec8_txt:
                cam_pos = sec8_txt.lower().find("critical audit matter")
                if cam_pos >= 0:
                    cam_block = sec8_txt[cam_pos : cam_pos + 10000]
                    # Trim at auditor signature (/s/ KPMG, /s/ Ernst & Young, etc.)
                    sig_m = re.search(r"\n\s*/s/\s+[A-Z]", cam_block)
                    if sig_m:
                        cam_block = cam_block[: sig_m.start()]
                    # Strip boilerplate intro paragraph & Table of Contents marker
                    intro_end = re.search(
                        r"accounts or disclosures to which it relates\.?",
                        cam_block,
                        re.IGNORECASE,
                    )
                    cam_body = cam_block[intro_end.end() :].strip() if intro_end else cam_block
                    cam_body = re.sub(r"</?u>|Table of Contents", "", cam_body, flags=re.IGNORECASE).strip()

                    addr_matches = list(re.finditer(
                        r"(?:how (?:the )?(?:critical audit )?matter was addressed[^\n.]*|the following are the primary procedures we performed to address[^\n.]*\.|to address this critical audit matter[^\n.]*)",
                        cam_body,
                        re.IGNORECASE,
                    ))
                    if addr_matches:
                        for idx, am in enumerate(addr_matches[:4]):
                            prev_end = addr_matches[idx - 1].end() if idx > 0 else 0
                            if idx > 0:
                                # Advance past previous response paragraph
                                next_blk = cam_body[prev_end : am.start()]
                                paras = [p.strip() for p in re.split(r"\n\s*\n", next_blk) if p.strip()]
                                pre_slice = "\n\n".join(paras[1:]) if len(paras) > 1 else next_blk
                            else:
                                pre_slice = cam_body[: am.start()]

                            pre_lines = [l.strip() for l in pre_slice.splitlines() if l.strip()]
                            title_cand = "Critical Audit Matter"
                            matter_lines = pre_lines
                            if pre_lines:
                                first_clean = _clean_excerpt(pre_lines[0])
                                if 8 <= len(first_clean) <= 140:
                                    title_cand = first_clean
                                    matter_lines = pre_lines[1:] if len(pre_lines) > 1 else pre_lines
                            matter_txt = _clean_excerpt(" ".join(matter_lines))[:1800]

                            next_start = am.end()
                            next_end = addr_matches[idx + 1].start() if idx + 1 < len(addr_matches) else len(cam_body)
                            resp_txt = _clean_excerpt(cam_body[next_start:next_end])[:1800]
                            cam_items.append(CriticalAuditMatterItem(
                                title=title_cand,
                                matter_summary=matter_txt or _clean_excerpt(pre_slice)[:1800],
                                audit_response=resp_txt,
                            ))
                    else:
                        cam_items.append(CriticalAuditMatterItem(
                            title="Critical Audit Matter(s) Identified",
                            matter_summary=_clean_excerpt(cam_body)[:3500],
                            audit_response="See full 10-K Item 8 Independent Auditor's Report.",
                        ))

        # 3. CEO & Chairman Roles from DEF 14A Proxy
        ceo_is_chair: Optional[bool] = None
        role_label = "Not Explicitly Stated"
        lead_note = ""
        indep_note = ""
        comp_summary = ""
        proxy_date = ""
        proxy_url = ""

        filings_def = comp.get_filings(form="DEF 14A")
        if filings_def and len(filings_def) > 0:
            latest_p = filings_def[0]
            proxy_date = str(getattr(latest_p, "filing_date", "") or "")
            proxy_url = str(getattr(latest_p, "url", getattr(latest_p, "homepage_url", "")) or "")
            try:
                p_txt = str(latest_p.markdown())[:120000] if hasattr(latest_p, "markdown") else ""
                if p_txt:
                    if re.search(r"(?:separate\s+(?:the\s+)?roles\s+of\s+(?:the\s+)?(?:chair|chairman)|non-executive\s+chair|independent\s+chair(?:man)?\s+of\s+the\s+board|does\s+not\s+serve\s+as\s+chair)", p_txt, re.IGNORECASE):
                        ceo_is_chair = False
                        role_label = "Separated (Independent / Non-CEO Chair)"
                    elif re.search(r"(?:serves\s+as\s+(?:both\s+)?(?:chief\s+executive\s+officer|ceo)\s+and\s+chair|combined\s+role\s+of\s+chair(?:man)?\s+and\s+(?:chief\s+executive|ceo)|chairman\s+and\s+chief\s+executive\s+officer)", p_txt, re.IGNORECASE):
                        ceo_is_chair = True
                        role_label = "Combined Dual-Role (CEO = Chairman)"

                    lm = re.search(r"([^.\n|]{0,100}(?:board leadership structure|separate\s+the\s+roles|combined\s+role|non-executive\s+chair|serves\s+as\s+both)[^.\n|]{0,180}\.)", p_txt, re.IGNORECASE)
                    if lm:
                        lead_note = _clean_excerpt(lm.group(1))
                    im = re.search(r"([^.\n|]{0,100}(?:lead independent director|independent directors?\s+constitute|majority\s+of\s+(?:the\s+)?board\s+is\s+independent)[^.\n|]{0,180}\.)", p_txt, re.IGNORECASE)
                    if im:
                        indep_note = _clean_excerpt(im.group(1))
                    cm = re.search(r"([^.\n|]{0,100}(?:executive compensation|named executive officers|pay-for-performance|say-on-pay)[^.\n|]{0,180}\.)", p_txt, re.IGNORECASE)
                    if cm:
                        comp_summary = _clean_excerpt(cm.group(1))
            except Exception:
                pass

        res = CriticalMattersResponse(
            ticker=clean_ticker,
            ten_k_filing_date=ten_k_date,
            ten_k_accession=ten_k_acc,
            ten_k_url=ten_k_url,
            debt_profile=DebtProfileSummary(
                short_term_debt=round(st_debt, 2),
                long_term_debt=round(lt_debt, 2),
                total_debt=round(st_debt + lt_debt, 2),
                total_liabilities=round(tot_liab, 2),
                debt_note_excerpts=debt_excerpts,
                covenant_maturity_excerpts=cov_excerpts,
                source_citation=f"10-K Item 7 & Item 8 (Filed {ten_k_date})" if ten_k_date else "10-K Balance Sheet & Notes",
            ),
            critical_audit_matters=cam_items,
            cam_source_citation=f"10-K Item 8 Auditor's Report (Filed {ten_k_date})" if ten_k_date else "10-K Item 8",
            leadership=GovernanceLeadershipSummary(
                ceo_is_chairman=ceo_is_chair,
                role_status_label=role_label,
                leadership_structure_note=lead_note,
                board_independence_note=indep_note,
                exec_comp_summary=comp_summary,
                proxy_filing_date=proxy_date,
                proxy_url=proxy_url,
            ),
        )
        _critical_matters_cache[clean_ticker] = res
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to extract filing critical matters for {clean_ticker}: {str(e)}")
