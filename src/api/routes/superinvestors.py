from fastapi import APIRouter, Depends, HTTPException, Query
from concurrent.futures import ThreadPoolExecutor
from typing import Dict, List, Optional, Tuple
from datetime import date, timedelta
import pandas as pd
import yfinance as yf
import edgar

from src.api.routes.auth import require_data_user
from src.api.schemas.superinvestors import (
    SuperinvestorProfile,
    SuperinvestorHolding,
    SuperinvestorPortfolioResponse,
    SuperinvestorStockMatch,
    SuperinvestorStockSearchResponse,
)

router = APIRouter(
    prefix="/api/superinvestors",
    tags=["Superinvestors (13F)"],
    dependencies=[Depends(require_data_user)],
)

_superinvestor_cache: Dict[str, SuperinvestorPortfolioResponse] = {}
_quarter_price_cache: Dict[Tuple[str, str], Tuple[Optional[float], Optional[float]]] = {}


def _fetch_quarter_price_ranges(tickers: List[str], report_period: str) -> Dict[str, Tuple[Optional[float], Optional[float]]]:
    """
    Batch-fetch daily Low/High price ranges from yfinance over the 13F reporting quarter
    ending on `report_period`. Returns {ticker: (min_low, max_high)}.
    """
    clean_tickers = sorted({t.strip().upper().replace(".", "-") for t in tickers if t and t.strip()})
    if not clean_tickers or not report_period:
        return {}

    try:
        end_dt = date.fromisoformat(report_period[:10])
    except Exception:
        return {}
    start_dt = end_dt - timedelta(days=92)
    end_inclusive = end_dt + timedelta(days=1)

    out: Dict[str, Tuple[Optional[float], Optional[float]]] = {}
    to_fetch: List[str] = []
    for t in clean_tickers:
        key = (t, report_period[:10])
        if key in _quarter_price_cache:
            out[t] = _quarter_price_cache[key]
        else:
            to_fetch.append(t)

    if to_fetch:
        try:
            df = yf.download(
                tickers=to_fetch[:50],
                start=start_dt.isoformat(),
                end=end_inclusive.isoformat(),
                progress=False,
                group_by="ticker",
                threads=True,
                auto_adjust=False,
            )
            if df is not None and not df.empty:
                for t in to_fetch[:50]:
                    lo_val, hi_val = None, None
                    try:
                        sub = df if len(to_fetch[:50]) == 1 else (df[t] if t in df.columns.get_level_values(0) else None)
                        if sub is not None and not sub.empty and "Low" in sub.columns and "High" in sub.columns:
                            lows = sub["Low"].dropna()
                            highs = sub["High"].dropna()
                            if not lows.empty and not highs.empty:
                                lo_val = round(float(lows.min()), 2)
                                hi_val = round(float(highs.max()), 2)
                    except Exception:
                        lo_val, hi_val = None, None
                    _quarter_price_cache[(t, report_period[:10])] = (lo_val, hi_val)
                    out[t] = (lo_val, hi_val)
        except Exception:
            pass
    return out

SUPERINVESTORS: List[SuperinvestorProfile] = [
    SuperinvestorProfile(
        cik="0001067983",
        manager="Warren Buffett",
        fund_name="Berkshire Hathaway Inc.",
        style="Quality Compounders & Intrinsic Value",
        note="US 13F holdings only; non-US stakes (e.g. Japanese trading houses) are reported outside 13F."
    ),
    SuperinvestorProfile(
        cik="0001061768",
        manager="Seth Klarman",
        fund_name="The Baupost Group, L.L.C.",
        style="Deep Value & Special Situations",
    ),
    SuperinvestorProfile(
        cik="0001709323",
        manager="Li Lu",
        fund_name="Himalaya Capital Management LLC",
        style="Concentrated Long-Term Value",
        note="13F reflects US-listed equities; Asian holdings are tracked separately."
    ),
    SuperinvestorProfile(
        cik="0001549575",
        manager="Mohnish Pabrai",
        fund_name="Dalal Street, LLC",
        style="Dhandho (Low-Risk, High-Uncertainty Value)",
    ),
    SuperinvestorProfile(
        cik="0000949509",
        manager="Howard Marks",
        fund_name="Oaktree Capital Management, L.P.",
        style="Distressed Debt & Contrarian Value",
    ),
    SuperinvestorProfile(
        cik="0001336528",
        manager="Bill Ackman",
        fund_name="Pershing Square Capital Management, L.P.",
        style="Concentrated Activist Quality Value",
    ),
    SuperinvestorProfile(
        cik="0001079114",
        manager="David Einhorn",
        fund_name="Greenlight Capital, Inc.",
        style="Value & Catalyst-Driven Equities",
    ),
    SuperinvestorProfile(
        cik="0001510387",
        manager="Joel Greenblatt",
        fund_name="Gotham Asset Management, LLC",
        style="Magic Formula Quantitative Value",
    ),
    SuperinvestorProfile(
        cik="0000915191",
        manager="Prem Watsa",
        fund_name="Fairfax Financial Holdings Ltd.",
        style="Insurance Float & Deep Value",
    ),
    SuperinvestorProfile(
        cik="0001112520",
        manager="Chuck Akre",
        fund_name="Akre Capital Management, LLC",
        style="Three-Legged Stool Compounders",
    ),
    SuperinvestorProfile(
        cik="0001096343",
        manager="Tom Gayner",
        fund_name="Markel Group Inc.",
        style="Quality Value Compounders",
    ),
    SuperinvestorProfile(
        cik="0000732905",
        manager="Tweedy, Browne",
        fund_name="Tweedy, Browne Company LLC",
        style="Graham-and-Dodd Deep Value",
    ),
]


def _extract_13f_df(filing) -> pd.DataFrame:
    """Safely extract holdings DataFrame from an edgartools 13F-HR filing."""
    obj = filing.obj() if hasattr(filing, "obj") else None
    if obj is None and hasattr(filing, "thirteenf"):
        obj = filing.thirteenf()
    if obj is None:
        return pd.DataFrame()
    for attr in ("holdings", "infotable", "holdings_data"):
        df = getattr(obj, attr, None)
        if isinstance(df, pd.DataFrame) and not df.empty:
            return df.copy()
    return pd.DataFrame()


@router.get("/list", response_model=List[SuperinvestorProfile])
def list_superinvestors():
    """Return curated roster of renowned Value Investing Superinvestors."""
    return SUPERINVESTORS


@router.get("/stock-search", response_model=SuperinvestorStockSearchResponse)
def search_stock_across_superinvestors(
    q: str = Query(..., min_length=1, description="Ticker symbol or company/issuer name to search across all 13F portfolios"),
):
    """
    Search all curated Superinvestors' latest 13F-HR portfolios for a stock ticker or issuer name.
    Returns matching positions/trades with estimated reporting-quarter price ranges.
    """
    query_clean = q.strip()
    q_low = query_clean.lower()

    # Load any uncached superinvestors in parallel
    missing_ciks = [s.cik for s in SUPERINVESTORS if s.cik not in _superinvestor_cache]
    if missing_ciks:
        def _safe_load(cik_val: str):
            try:
                return get_superinvestor_portfolio(cik_val)
            except Exception:
                return None

        with ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(_safe_load, missing_ciks))

    matches: List[SuperinvestorStockMatch] = []
    methodology_note: Optional[str] = None
    for s in SUPERINVESTORS:
        port = _superinvestor_cache.get(s.cik)
        if not port:
            continue
        if not methodology_note and port.price_estimation_methodology:
            methodology_note = port.price_estimation_methodology
        for h in port.holdings:
            t_str = (h.ticker or "").lower()
            iss_str = (h.issuer or "").lower()
            if (t_str and (t_str == q_low or q_low in t_str)) or (q_low in iss_str):
                matches.append(SuperinvestorStockMatch(
                    cik=port.cik,
                    manager=port.manager,
                    fund_name=port.fund_name,
                    style=port.style,
                    report_period=port.report_period,
                    filing_date=port.filing_date,
                    sec_url=port.sec_url,
                    ticker=h.ticker,
                    issuer=h.issuer,
                    shares=h.shares,
                    value_usd=h.value_usd,
                    weight_pct=h.weight_pct,
                    activity=h.activity,
                    share_change_pct=h.share_change_pct,
                    est_price_min=h.est_price_min,
                    est_price_max=h.est_price_max,
                    price_range_note=h.price_range_note,
                ))

    activity_rank = {"NEW": 0, "ADDED": 1, "REDUCED": 2, "UNCHANGED": 3, "HELD": 4}
    matches.sort(key=lambda m: (activity_rank.get(m.activity, 5), -m.value_usd))

    return SuperinvestorStockSearchResponse(
        query=query_clean,
        total_matches=len(matches),
        price_estimation_methodology=methodology_note,
        matches=matches,
    )


@router.get("/{cik}", response_model=SuperinvestorPortfolioResponse)
def get_superinvestor_portfolio(cik: str):
    """
    Retrieve the latest SEC Form 13F-HR holdings for a superinvestor by CIK,
    computing portfolio weights and quarter-over-quarter share changes.
    Results are cached in memory.
    """
    clean_cik = cik.strip().zfill(10)
    if clean_cik in _superinvestor_cache:
        return _superinvestor_cache[clean_cik]

    profile = next((s for s in SUPERINVESTORS if s.cik == clean_cik), None)
    if not profile:
        profile = SuperinvestorProfile(
            cik=clean_cik,
            manager=f"Manager {clean_cik}",
            fund_name=f"Institutional Manager ({clean_cik})",
            style="13F Institutional Filer",
        )

    try:
        comp = edgar.Company(clean_cik)
        filings = comp.get_filings(form="13F-HR")
        if not filings or len(filings) == 0:
            raise HTTPException(status_code=404, detail=f"No 13F-HR filings found for CIK {clean_cik}")

        latest = filings[0]
        df_curr = _extract_13f_df(latest)
        if df_curr.empty:
            raise HTTPException(status_code=404, detail=f"13F-HR holdings table empty for CIK {clean_cik}")

        # Previous quarter for QoQ diff
        prev_map: Dict[str, float] = {}
        prev_period = None
        if len(filings) > 1:
            try:
                prev = filings[1]
                prev_period = str(getattr(prev, "report_date", "") or getattr(prev, "filing_date", ""))
                df_prev = _extract_13f_df(prev)
                if not df_prev.empty:
                    cusip_col_p = next((c for c in df_prev.columns if c.lower() == "cusip"), None)
                    shares_col_p = next((c for c in df_prev.columns if "share" in c.lower() or c.lower() == "sshprnamt"), None)
                    if cusip_col_p and shares_col_p:
                        grouped = df_prev.groupby(cusip_col_p)[shares_col_p].sum()
                        prev_map = {str(k).strip(): float(v) for k, v in grouped.items() if pd.notnull(v)}
            except Exception:
                pass

        # Identify columns flexibly across edgartools versions
        cusip_col = next((c for c in df_curr.columns if c.lower() == "cusip"), None)
        ticker_col = next((c for c in df_curr.columns if c.lower() == "ticker"), None)
        issuer_col = next((c for c in df_curr.columns if c.lower() in ("issuer", "name of issuer", "nameofissuer", "company")), None)
        shares_col = next((c for c in df_curr.columns if "share" in c.lower() or c.lower() == "sshprnamt"), None)
        val_col = next((c for c in df_curr.columns if c.lower() in ("value", "val", "market_value")), None)

        if not issuer_col or not val_col:
            raise HTTPException(status_code=500, detail=f"Unexpected 13F column schema: {list(df_curr.columns)}")

        # Aggregate by CUSIP or Issuer (13F filings often split by manager sub-accounts)
        group_key = cusip_col if cusip_col else issuer_col
        agg_dict = {val_col: "sum", issuer_col: "first"}
        if shares_col:
            agg_dict[shares_col] = "sum"
        if ticker_col:
            agg_dict[ticker_col] = "first"

        df_agg = df_curr.groupby(group_key, as_index=False).agg(agg_dict)
        df_agg = df_agg.sort_values(by=val_col, ascending=False)

        # edgartools normalizes 13F value to USD or thousands depending on version; detect cleanly
        raw_total = float(df_agg[val_col].sum())
        # SEC 13F XML switched from $1000s to $1s in 2023; edgartools Value is usually in USD (or $1000s if < 1e8 for Berkshire)
        multiplier = 1.0
        if raw_total > 0 and raw_total < 500_000_000 and clean_cik == "0001067983":
            multiplier = 1000.0
        total_val = raw_total * multiplier

        report_period_str = str(getattr(latest, "report_date", "") or "")
        raw_tickers = [
            str(r[ticker_col]).strip()
            for _, r in df_agg.head(100).iterrows()
            if ticker_col and pd.notnull(r[ticker_col]) and str(r[ticker_col]).strip() not in ("", "None", "nan", "N/A")
        ]
        price_ranges = _fetch_quarter_price_ranges(raw_tickers, report_period_str)

        holdings: List[SuperinvestorHolding] = []
        for _, row in df_agg.head(100).iterrows():
            val_usd = float(row[val_col] or 0.0) * multiplier
            shares = float(row[shares_col] or 0.0) if shares_col else 0.0
            cusip = str(row[cusip_col]).strip() if cusip_col and pd.notnull(row[cusip_col]) else ""
            ticker_val = str(row[ticker_col]).strip() if ticker_col and pd.notnull(row[ticker_col]) else None
            if ticker_val in ("", "None", "nan", "N/A"):
                ticker_val = None
            issuer = str(row[issuer_col] or "Unknown").strip()
            weight = round((val_usd / total_val) * 100, 2) if total_val > 0 else 0.0

            activity = "HELD"
            change_pct = None
            if prev_map and cusip:
                prev_sh = prev_map.get(cusip, 0.0)
                if prev_sh == 0 and shares > 0:
                    activity = "NEW"
                    change_pct = 100.0
                elif prev_sh > 0:
                    pct = ((shares - prev_sh) / prev_sh) * 100
                    change_pct = round(pct, 1)
                    if pct > 1.0:
                        activity = "ADDED"
                    elif pct < -1.0:
                        activity = "REDUCED"
                    else:
                        activity = "UNCHANGED"

            norm_t = ticker_val.upper().replace(".", "-") if ticker_val else ""
            p_min, p_max = price_ranges.get(norm_t, (None, None))
            p_note = f"Est. {report_period_str[:10]} Qtr (yfinance Low–High)" if (p_min is not None and p_max is not None) else "Unavailable"

            holdings.append(SuperinvestorHolding(
                cusip=cusip,
                ticker=ticker_val,
                issuer=issuer,
                shares=shares,
                value_usd=val_usd,
                weight_pct=weight,
                activity=activity,
                share_change_pct=change_pct,
                est_price_min=p_min,
                est_price_max=p_max,
                price_range_note=p_note,
            ))

        res = SuperinvestorPortfolioResponse(
            cik=clean_cik,
            manager=profile.manager,
            fund_name=getattr(comp, "name", None) or profile.fund_name,
            style=profile.style,
            filing_date=str(getattr(latest, "filing_date", "") or ""),
            report_period=report_period_str,
            previous_report_period=prev_period,
            total_value_usd=total_val,
            holdings_count=len(df_agg),
            sec_url=str(getattr(latest, "url", getattr(latest, "homepage_url", "")) or ""),
            holdings=holdings,
            price_estimation_methodology=(
                f"Estimated Min–Max share prices reflect daily Low–High market prices (via yfinance) across the 90-day reporting period ending {report_period_str[:10] or 'quarter-end'}. "
                "Form 13F discloses quarter-end holdings only, not exact trade dates or confirmed execution prices."
            ),
        )
        _superinvestor_cache[clean_cik] = res
        return res

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch 13F portfolio for {clean_cik}: {str(e)}")
