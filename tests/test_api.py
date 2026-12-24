from fastapi.testclient import TestClient
from unittest.mock import MagicMock, patch
from datetime import datetime
from src.api.main import app

client = TestClient(app)

def test_root():
    response = client.get("/")
    assert response.status_code == 200
    if "text/html" in response.headers.get("content-type", ""):
        assert "<!doctype html>" in response.text.lower()
    else:
        data = response.json()
        assert data["status"] == "operational"

def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "python_version" in data

def test_storage_health():
    response = client.get("/health/storage")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert "storage_dir" in data

def test_screener_results_endpoint():
    response = client.get("/api/screener/results?limit=5")
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "total_count" in data
    assert len(data["items"]) > 0
    first_item = data["items"][0]
    assert "ticker" in first_item
    assert "ebit" in first_item
    assert "earnings_yield" in first_item
    assert "return_on_capital" in first_item

def test_screener_parses_excel_csv_without_sic_code(tmp_path, monkeypatch):
    import pandas as pd
    from src.api.routes import screener

    cache_path = tmp_path / "company_data.csv"
    pd.DataFrame([{
        "Ticker": "NVR",
        "Company Name": "NVR INC",
        "Industry": "Operative Builders",
        " Market Cap MUSD ": " 14,072 ",
        " Earnings Yield (%) ": "12.5",
        " Return On Capital (%) ": "18.0",
    }]).to_csv(cache_path, index=False, encoding="utf-8-sig")
    monkeypatch.setattr(screener, "get_cache_file", lambda: str(cache_path))

    response = client.get("/api/screener/results?limit=5")

    assert response.status_code == 200
    data = response.json()
    assert data["total_count"] == 1
    assert data["items"][0]["ticker"] == "NVR"
    assert data["items"][0]["company_name"] == "NVR INC"
    assert data["items"][0]["market_cap"] == 14_072_000_000

def test_screener_uses_sic_code_to_exclude_financials(tmp_path, monkeypatch):
    import pandas as pd
    from src.api.routes import screener

    cache_path = tmp_path / "company_data.csv"
    pd.DataFrame([
        {
            "ticker": "NVR",
            "company_name": "NVR INC",
            "market_cap": 14_072_000_000,
            "sic_code": "1531",
        },
        {
            "ticker": "XFIN",
            "company_name": "Example Financial Corp",
            "market_cap": 1_000_000_000,
            "SIC": "6,021",
        },
    ]).to_csv(cache_path, index=False, encoding="utf-8-sig")
    monkeypatch.setattr(screener, "get_cache_file", lambda: str(cache_path))

    response = client.get("/api/screener/results?limit=5")
    include_financials_response = client.get(
        "/api/screener/results?limit=5&exclude_financials=false"
    )

    assert response.status_code == 200
    assert response.json()["total_count"] == 1
    assert [item["ticker"] for item in response.json()["items"]] == ["NVR"]
    assert include_financials_response.status_code == 200
    assert include_financials_response.json()["total_count"] == 2
    financial_item = next(
        item for item in include_financials_response.json()["items"]
        if item["ticker"] == "XFIN"
    )
    assert financial_item["sic_code"] == 6021

def test_screener_does_not_infer_per_share_values_without_shares(tmp_path, monkeypatch):
    import pandas as pd
    from src.api.routes import screener

    cache_path = tmp_path / "company_data.csv"
    pd.DataFrame([{
        "ticker": "NVR",
        "company_name": "NVR INC",
        "market_cap": 14_072_000_000,
        "ebit": 1_000_000_000,
        "total_assets": 5_000_000_000,
    }]).to_csv(cache_path, index=False)
    monkeypatch.setattr(screener, "get_cache_file", lambda: str(cache_path))

    response = client.get("/api/screener/results?limit=5&min_market_cap=0")

    assert response.status_code == 200
    item = response.json()["items"][0]
    assert item["price"] is None
    assert item["reproduction_value_per_share"] is None
    assert item["epv_per_share"] is None
    assert item["epv_margin_of_safety"] is None

def test_screener_calculates_per_share_values_from_supplied_shares(tmp_path, monkeypatch):
    import pandas as pd
    from src.api.routes import screener

    cache_path = tmp_path / "company_data.csv"
    pd.DataFrame([
        {
            "Ticker": "TEST",
            "Market Cap MUSD": "800",
            "Price": "82.50",
            "Shares Outstanding": "10,000,000",
            "Repro Value": "300,000,000",
            "EPV": "600,000,000",
            "Market Data Retrieved At": "2025-01-01T00:00:00+00:00",
            "Market Data Status": "fresh",
        },
        {
            "Ticker": "DERIVED",
            "Market Cap MUSD": "900",
            "Shares Outstanding": "10,000,000",
            "Repro Value": "300,000,000",
            "EPV": "600,000,000",
        },
    ]).to_csv(cache_path, index=False, encoding="utf-8-sig")
    monkeypatch.setattr(screener, "get_cache_file", lambda: str(cache_path))

    response = client.get("/api/screener/results?limit=5&min_market_cap=0")

    assert response.status_code == 200
    items = {item["ticker"]: item for item in response.json()["items"]}
    assert items["TEST"]["price"] == 82.5
    assert items["TEST"]["reproduction_value_per_share"] == 30
    assert items["TEST"]["epv_per_share"] == 60
    assert items["TEST"]["epv_margin_of_safety"] == -0.375
    assert items["TEST"]["market_data_retrieved_at"] == "2025-01-01T00:00:00+00:00"
    assert items["TEST"]["market_data_status"] == "fresh"
    assert items["DERIVED"]["price"] is None

def test_sec_period_end_dates_are_preserved_for_non_calendar_fiscal_years():
    import pandas as pd
    from src.api.routes.company import _period_end_dates_from_facts

    facts = pd.DataFrame([
        {"fiscal_period": "FY", "period_end": "2024-09-28"},
        {"fiscal_period": "FY", "period_end": "2023-09-30"},
        {"fiscal_period": "Q1", "period_end": "2023-12-30"},
    ])

    dates = _period_end_dates_from_facts(facts, ["FY 2024", "FY 2023", "Q1 2024"])

    assert dates == {
        "FY 2024": "2024-09-28",
        "FY 2023": "2023-09-30",
        "Q1 2024": "2023-12-30",
    }

def test_company_market_snapshot_reads_uploaded_csv(tmp_path, monkeypatch):
    import pandas as pd
    from src.api.routes import company

    path = tmp_path / "company_data.csv"
    pd.DataFrame([{
        "Ticker": "ABC",
        "Price": "12.50",
        "Shares Outstanding": "1,000",
        "Market Cap MUSD": "50",
        "Market Data Retrieved At": "2025-01-01T00:00:00+00:00",
        "Market Data Status": "fresh",
        "Period-End Prices": '{"2024-12-31": 10.0, "2024-09-30": 9.5}',
        "Period-End Prices Retrieved At": "2025-01-01T00:00:00+00:00",
        "Period-End Prices Status": "fresh",
    }]).to_csv(path, index=False, encoding="utf-8-sig")
    monkeypatch.setattr(company, "get_company_data_csv", lambda: str(path))

    snapshot = company._load_local_market_snapshot("ABC")

    assert snapshot == {
        "price": 12.5,
        "shares_outstanding": 1000.0,
        "market_cap": 50_000_000.0,
        "market_data_retrieved_at": "2025-01-01T00:00:00+00:00",
        "market_data_status": "fresh",
        "period_end_prices": {"2024-12-31": 10.0, "2024-09-30": 9.5},
        "period_end_prices_retrieved_at": "2025-01-01T00:00:00+00:00",
        "period_end_prices_status": "fresh",
    }

def test_screener_results_sorting():
    response = client.get("/api/screener/results?sort_by=market_cap&sort_order=desc&limit=3")
    assert response.status_code == 200
    data = response.json()
    items = data["items"]
    assert len(items) >= 2
    # Ensure descending order
    assert items[0]["market_cap"] >= items[1]["market_cap"]

def test_screener_export_csv():
    response = client.get("/api/screener/export/csv?limit=5")
    assert response.status_code == 200
    assert "text/csv" in response.headers.get("content-type", "")
    assert "ticker" in response.text
    assert len(response.text.splitlines()) >= 2

def test_screener_export_excel():
    response = client.get("/api/screener/export/excel?limit=5")
    assert response.status_code == 200
    assert "spreadsheetml" in response.headers.get("content-type", "")
    assert len(response.content) > 100

def test_screener_run_endpoint():
    payload = {
        "tickers": ["AAPL", "MSFT"],
        "min_market_cap": 10000000,
        "limit": 10
    }
    response = client.post("/api/screener/run", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert len(data["items"]) > 0

def test_company_details_demo_endpoint():
    response = client.get("/api/company/AAPL")
    assert response.status_code == 200
    data = response.json()
    assert data["ticker"] == "AAPL"
    assert "magic_formula" in data
    assert "greenwald" in data
    assert "dcf" in data
    assert "safety" in data
    assert "financial_statement" in data
    assert data["magic_formula"]["earnings_yield"] > 0
    assert data["greenwald"]["reproduction_value"] > 0
    assert data["safety"]["traffic_light"] in ["GREEN", "YELLOW", "RED"]

def test_company_details_404():
    with patch("src.engine.integrator.DataIntegrator.fetch_company_data", side_effect=Exception("Ticker not found")):
        response = client.get("/api/company/INVALID_TICKER_XYZ999")
        assert response.status_code == 404


def test_auth_login_default_user():
    response = client.post("/api/auth/login", json={
        "email": "analyst@example.com",
        "password": "valuealpha2026"
    })
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == "analyst@example.com"
    assert data["user"]["tier"] == "FREE"

def test_auth_login_invalid_password():
    response = client.post("/api/auth/login", json={
        "email": "analyst@example.com",
        "password": "wrongpassword123"
    })
    assert response.status_code == 401

def test_auth_register_and_me():
    new_email = f"test_{int(datetime.now().timestamp())}@example.com"
    reg_response = client.post("/api/auth/register", json={
        "email": new_email,
        "password": "securepassword123",
        "full_name": "Test Trader"
    })
    assert reg_response.status_code == 200
    token = reg_response.json()["access_token"]

    # Test /api/auth/me with bearer token
    me_response = client.get("/api/auth/me", headers={
        "Authorization": f"Bearer {token}"
    })
    assert me_response.status_code == 200
    user_data = me_response.json()
    assert user_data["email"] == new_email
    assert user_data["full_name"] == "Test Trader"

def test_auth_me_unauthorized():
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_storage_fallback_when_unmounted():
    from src.utils.storage import resolve_edgar_paths, is_path_available
    assert is_path_available("/Volumes/NON_EXISTENT_VOLUME_XYZ/edgartools") is False
    data_dir, cache_dir, using_ext = resolve_edgar_paths("/Volumes/NON_EXISTENT_VOLUME_XYZ/edgartools")
    assert using_ext is False
    assert data_dir.endswith("output/edgar_data")
    assert cache_dir.endswith("output/edgar_cache")


def test_edgar_forms_catalog():
    response = client.get("/api/company/edgar-forms")
    assert response.status_code == 200
    forms = response.json().get("forms", [])
    form_codes = [f["form"] for f in forms]
    assert "10-K" in form_codes
    assert "10-Q" in form_codes
    assert "8-K" in form_codes
    assert "13F-HR" in form_codes


def test_superinvestors_list():
    response = client.get("/api/superinvestors/list")
    assert response.status_code == 200
    investors = response.json()
    assert len(investors) >= 10
    ciks = [i["cik"] for i in investors]
    assert "0001067983" in ciks  # Berkshire Hathaway / Warren Buffett


def test_is_storage_populated_ignores_tcache(tmp_path):
    from src.data.sec_provider import SECProvider
    data_dir = tmp_path / "data"
    (data_dir / "_tcache").mkdir(parents=True)
    (data_dir / "_tcache" / "dummy.db").write_text("x")
    sp = SECProvider(storage_dir=str(tmp_path))
    assert sp.is_storage_populated() is False


def test_fcff_and_roic_horizon_computation():
    from src.engine.horizon_metrics import compute_company_horizon_metrics
    fs_dict = {
        "ebit": 1000.0,
        "operating_cash_flow": 1200.0,
        "capex": 200.0,
        "interest_expense_ttm": 50.0,
        "income_tax_expense_ttm": 200.0,
        "inventory": 300.0,
        "accounts_receivable": 200.0,
        "accounts_payable": 100.0,
        "net_fixed_assets": 1600.0,
    }
    fcff_ttm, mc_to_fcff_ttm, fcff_5y_avg, mc_to_fcff_5y_avg, horizons = compute_company_horizon_metrics("AAPL_TEST_OFFLINE", fs_dict, 10000.0)
    assert fcff_ttm is not None and fcff_ttm > 0
    assert mc_to_fcff_ttm is not None and mc_to_fcff_ttm > 0
    # Offline ticker has <5 full years of SEC history -> 5Y FCFF must be None (never fall back to TTM)
    assert fcff_5y_avg is None
    assert mc_to_fcff_5y_avg is None
    assert len(horizons) == 4
    assert horizons[0]["horizon"] == "TTM"
    assert horizons[0]["roic_pct"] is not None and horizons[0]["roic_pct"] > 0


def test_extract_row_series_skips_abstract_headers():
    import pandas as pd
    from src.engine.horizon_metrics import _extract_row_series

    df = pd.DataFrame([
        {"concept": "NetCashProvidedByUsedInOperatingActivitiesAbstract", "label": "Operating", "is_abstract": True, "FY 2025": None, "FY 2024": None},
        {"concept": "NetCashProvidedByUsedInOperatingActivities", "label": "Net Cash Provided by Operating Activities", "is_abstract": False, "FY 2025": 500.0, "FY 2024": 450.0},
    ])
    res = _extract_row_series(df, ["FY 2025", "FY 2024"], ("netcashprovidedbyusedinoperatingactivities",))
    assert res == {"FY 2025": 500.0, "FY 2024": 450.0}


def test_company_error_classification_non_us_and_invalid():
    """Verify structured error classification for non-US / invalid tickers."""
    resp = client.get("/api/company/INVALID_XYZ_999")
    assert resp.status_code in (404, 503)
    detail = resp.json().get("detail")
    assert isinstance(detail, dict)
    assert detail.get("error_category") in ("ticker_not_found", "sec_service_unavailable", "missing_filings", "foreign_issuer_no_10k")
    assert "message" in detail and "guidance" in detail


def test_screener_magic_formula_rank_preserved_across_sorts():
    """Verify RK / magic_formula_rank is computed via ROC+EY ranks and stays invariant when sorting by market_cap."""
    r_mf = client.get("/api/screener/results?limit=10&sort_by=magic_formula_rank&sort_order=asc")
    assert r_mf.status_code == 200
    items_mf = r_mf.json()["items"]
    assert len(items_mf) > 0
    assert items_mf[0]["rank"] == items_mf[0]["magic_formula_rank"] == 1
    ranks_by_ticker = {it["ticker"]: it["magic_formula_rank"] for it in items_mf}

    r_mc = client.get("/api/screener/results?limit=50&sort_by=market_cap&sort_order=desc")
    assert r_mc.status_code == 200
    items_mc = r_mc.json()["items"]
    for it in items_mc:
        assert it["rank"] == it["magic_formula_rank"]
        if it["ticker"] in ranks_by_ticker:
            assert it["magic_formula_rank"] == ranks_by_ticker[it["ticker"]]


def test_derived_fcff_and_ttm_statement_builders():
    """Verify Issue #2 (Derived FCFF section) & Issue #12 (TTM, Derived EBIT/CapEx)."""
    from src.api.routes.company import (
        _build_ttm_statement,
        _build_derived_fcff_report,
        _calculate_period_end_market_caps,
        _extract_period_end_shares,
        _ensure_derived_ebit_row,
        _ensure_derived_capex_row,
    )
    from src.api.schemas.company import StatementReport, StatementRow

    q_is = StatementReport(
        periods=["Q4 2025", "Q3 2025", "Q2 2025", "Q1 2025", "Q4 2024"],
        period_end_dates={
            "Q4 2025": "2025-12-31",
            "Q3 2025": "2025-09-30",
            "Q2 2025": "2025-06-30",
            "Q1 2025": "2025-03-31",
            "Q4 2024": "2024-12-31",
        },
        rows=[
            StatementRow(concept="Revenues", label="Revenues", values={"Q4 2025": 100, "Q3 2025": 90, "Q2 2025": 80, "Q1 2025": 70, "Q4 2024": 60}),
            StatementRow(concept="IncomeLossFromContinuingOperationsBeforeIncomeTaxes", label="Pretax", values={"Q4 2025": 25, "Q3 2025": 20, "Q2 2025": 15, "Q1 2025": 10, "Q4 2024": 10}),
            StatementRow(concept="InterestExpense", label="Interest Expense", values={"Q4 2025": 2, "Q3 2025": 2, "Q2 2025": 2, "Q1 2025": 2, "Q4 2024": 2}),
            StatementRow(concept="IncomeTaxExpenseBenefit", label="Income Tax", values={"Q4 2025": 5, "Q3 2025": 4, "Q2 2025": 3, "Q1 2025": 2, "Q4 2024": 2}),
        ],
    )
    q_is = _ensure_derived_ebit_row(q_is)
    assert any(r.concept == "DerivedEBIT" and r.is_derived for r in q_is.rows)

    a_is = StatementReport(
        periods=["FY 2024", "FY 2023"],
        period_end_dates={"FY 2024": "2024-12-31", "FY 2023": "2023-12-31"},
        rows=[StatementRow(concept="Revenues", label="Revenues", values={"FY 2024": 300, "FY 2023": 250})],
    )
    ttm_is = _build_ttm_statement(a_is, q_is, rolling=False)
    assert ttm_is.periods[0] == "TTM"
    assert ttm_is.rows[0].values["TTM"] == 340.0
    assert ttm_is.period_end_dates["TTM"] == "2025-12-31"
    assert ttm_is.period_end_dates["FY 2024"] == "2024-12-31"

    roll_is = _build_ttm_statement(a_is, q_is, rolling=True)
    assert roll_is.periods == ["Q4 2025 (TTM)", "Q3 2025 (TTM)"]
    assert roll_is.rows[0].values["Q4 2025 (TTM)"] == 340.0
    assert roll_is.period_end_dates["Q4 2025 (TTM)"] == "2025-12-31"

    cf = StatementReport(
        periods=["FY 2024"],
        rows=[StatementRow(concept="NetCashProvidedByUsedInOperatingActivities", label="CFO", values={"FY 2024": 100})],
    )
    cf = _ensure_derived_capex_row(cf)
    assert any(r.concept == "DerivedCapEx" and r.is_derived for r in cf.rows)

    fcff_rep = _build_derived_fcff_report(a_is, cf, market_cap=1000.0)
    assert fcff_rep is not None
    fcff_row = next(r for r in fcff_rep.rows if r.concept == "Derived_FCFF")
    assert fcff_row.values["FY 2024"] == 100.0
    market_cap_row = next(r for r in fcff_rep.rows if r.concept == "Derived_MarketCap")
    assert market_cap_row.values["FY 2024"] is None
    ttm_cash_flow = StatementReport(
        periods=["TTM", "FY 2024"],
        period_end_dates={"TTM": "2025-12-31", "FY 2024": "2024-12-31"},
        rows=[
            StatementRow(
                concept="NetCashProvidedByUsedInOperatingActivities",
                label="CFO",
                values={"TTM": 120.0, "FY 2024": 100.0},
            )
        ],
    )
    ttm_fcff = _build_derived_fcff_report(a_is, ttm_cash_flow, market_cap=1000.0)
    ttm_market_cap_row = next(r for r in ttm_fcff.rows if r.concept == "Derived_MarketCap")
    assert ttm_market_cap_row.values == {"TTM": 1000.0, "FY 2024": None}

    point_in_time_shares = _extract_period_end_shares(
        StatementReport(
            periods=["FY 2024", "Q3 2024"],
            rows=[
                StatementRow(
                    concept="us-gaap:CommonStockSharesOutstanding",
                    label="Common shares outstanding",
                    values={"FY 2024": 1000, "Q3 2024": 1100},
                ),
                StatementRow(
                    concept="WeightedAverageNumberOfDilutedSharesOutstanding",
                    label="Weighted average diluted shares",
                    values={"FY 2024": 1200},
                ),
            ],
        ),
    )
    assert point_in_time_shares == {"FY 2024": 1000.0, "Q3 2024": 1100.0}
    period_market_caps = _calculate_period_end_market_caps(
        point_in_time_shares,
        {"FY 2024": "2024-12-31", "Q3 2024": "2024-09-30"},
        {"2024-12-31": 10.0},
    )
    assert period_market_caps == {"FY 2024": 10_000.0}

    historical_fcff = _build_derived_fcff_report(
        a_is,
        cf,
        market_cap=1200.0,
        market_cap_by_period={"FY 2024": 900.0},
    )
    historical_market_cap_row = next(
        row for row in historical_fcff.rows if row.concept == "Derived_MarketCap"
    )
    assert historical_market_cap_row.values["FY 2024"] == 900.0
    assert historical_market_cap_row.values.get("TTM") is None

    # Verify rolling 5-year FCFF average computes for every period with 5 trailing years (oldest 4 = None)
    many_periods = [f"FY {y}" for y in range(2025, 2017, -1)]  # 8 years
    many_is = StatementReport(periods=many_periods, rows=[])
    many_cf = StatementReport(
        periods=many_periods,
        rows=[StatementRow(concept="NetCashProvidedByUsedInOperatingActivities", label="CFO", values={p: 100.0 for p in many_periods})],
    )
    many_fcff = _build_derived_fcff_report(many_is, many_cf, market_cap=1000.0)
    avg_row = next(r for r in many_fcff.rows if r.concept == "Derived_FCFF_5Y_Avg")
    for p in many_periods[:4]:
        assert avg_row.values[p] == 100.0
    for p in many_periods[4:]:
        assert avg_row.values[p] is None


def test_csv_loader_handles_semicolon_cp1252_and_overwrites(tmp_path, monkeypatch):
    """Issue #22: resilient parsing for Excel cp1252/semicolon CSVs and immediate reload on overwrite."""
    from src.api.routes import screener, health
    from src.utils.storage import clear_company_data_cache

    clear_company_data_cache()
    cache_path = tmp_path / "company_data.csv"
    content_v1 = (
        "Ticker;Company Name;Market Cap MUSD;Earnings Yield (%);Return On Capital (%);SIC\n"
        "ALPHA;Alpha Café Corp;1,200;11.5;22.0;3571\n"
        "BETA;Beta Industries;900;9.2;18.4;3674\n"
    )
    cache_path.write_bytes(content_v1.encode("cp1252"))
    monkeypatch.setattr(screener, "get_cache_file", lambda: str(cache_path))
    monkeypatch.setattr(health, "get_cache_file", lambda: str(cache_path))

    r1 = client.get("/api/screener/results?limit=10&min_market_cap=0")
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["source"] == "cache"
    assert d1["total_count"] == 2
    assert {it["ticker"] for it in d1["items"]} == {"ALPHA", "BETA"}

    h1 = client.get("/health/storage").json()
    assert h1["valid_tickers_count"] == 2
    assert h1["csv_delimiter"] == ";"
    assert h1["load_error"] is None

    # Overwrite with a new weekly snapshot containing 3 companies
    content_v2 = (
        "Ticker,Company Name,Market Cap MUSD,Earnings Yield (%),Return On Capital (%),SIC\n"
        "ONE,One Corp,500,10.0,20.0,3571\n"
        "TWO,Two Corp,600,12.0,21.0,3571\n"
        "THREE,Three Corp,700,14.0,25.0,3571\n"
    )
    cache_path.write_text(content_v2, encoding="utf-8-sig")
    r2 = client.get("/api/screener/results?limit=10&min_market_cap=0")
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["source"] == "cache"
    assert d2["total_count"] == 3
    assert {it["ticker"] for it in d2["items"]} == {"ONE", "TWO", "THREE"}

    # Simulate empty mid-upload overwrite -> keep last-known-good instead of falling back to 4 sample stocks
    cache_path.write_bytes(b"")
    r3 = client.get("/api/screener/results?limit=10&min_market_cap=0")
    assert r3.status_code == 200
    d3 = r3.json()
    assert d3["source"] == "cache"
    assert d3["total_count"] == 3
    h3 = client.get("/health/storage").json()
    assert h3["using_last_known_good"] is True
    assert h3["load_error"] is not None


def test_firebase_admin_approval_gate(monkeypatch):
    """Issue #20: unapproved Firebase users get 403 with no JWT; approved/admin users succeed."""
    import sys
    import types

    fake_admin = types.ModuleType("firebase_admin")
    fake_admin._apps = [object()]
    fake_auth = types.ModuleType("firebase_admin.auth")

    def fake_verify(token):
        if token == "tok-pending":
            return {"uid": "uid-pending", "email": "newbie@example.com", "name": "New User"}
        if token == "tok-approved":
            return {"uid": "uid-approved", "email": "approved@example.com", "name": "Approved User"}
        if token == "tok-admin":
            return {"uid": "uid-admin", "email": "owner@example.com", "name": "Owner"}
        raise ValueError("Invalid token")

    fake_auth.verify_id_token = fake_verify
    fake_admin.auth = fake_auth
    monkeypatch.setitem(sys.modules, "firebase_admin", fake_admin)
    monkeypatch.setitem(sys.modules, "firebase_admin.auth", fake_auth)
    monkeypatch.setenv("REQUIRE_ADMIN_APPROVAL", "true")
    monkeypatch.setenv("ADMIN_EMAILS", "owner@example.com")
    monkeypatch.setenv("APPROVED_EMAILS", "approved@example.com")
    monkeypatch.setenv("USE_FIRESTORE_APPROVAL", "false")

    # Pending user must be rejected with 403 and NO JWT
    r_pending = client.post("/api/auth/firebase", json={"id_token": "tok-pending"})
    assert r_pending.status_code == 403
    assert r_pending.json()["detail"]["status"] == "pending"
    assert "access_token" not in r_pending.json()

    # Approved user succeeds
    r_approved = client.post("/api/auth/firebase", json={"id_token": "tok-approved"})
    assert r_approved.status_code == 200
    approved_token = r_approved.json()["access_token"]
    assert r_approved.json()["user"]["status"] == "approved"
    assert r_approved.json()["user"]["is_admin"] is False

    # Non-admin cannot access admin endpoints
    r_forbidden = client.get("/api/auth/admin/users", headers={"Authorization": f"Bearer {approved_token}"})
    assert r_forbidden.status_code == 403

    # Admin succeeds and can list users
    r_admin = client.post("/api/auth/firebase", json={"id_token": "tok-admin"})
    assert r_admin.status_code == 200
    admin_token = r_admin.json()["access_token"]
    assert r_admin.json()["user"]["is_admin"] is True
    assert r_admin.json()["user"]["tier"] == "PRO"
    r_list = client.get("/api/auth/admin/users", headers={"Authorization": f"Bearer {admin_token}"})
    assert r_list.status_code == 200


def test_require_auth_for_data_blocks_unauthenticated(monkeypatch):
    """Issue #20: REQUIRE_AUTH_FOR_DATA=true locks screener, company, and superinvestor routes."""
    monkeypatch.setenv("REQUIRE_AUTH_FOR_DATA", "true")
    assert client.get("/api/screener/results?limit=5").status_code == 401
    assert client.get("/api/company/AAPL").status_code == 401
    assert client.get("/api/superinvestors/list").status_code == 401

    login = client.post("/api/auth/login", json={
        "email": "analyst@example.com",
        "password": "valuealpha2026",
    })
    assert login.status_code == 200
    token = login.json()["access_token"]
    r_ok = client.get("/api/superinvestors/list", headers={"Authorization": f"Bearer {token}"})
    assert r_ok.status_code == 200


def test_local_register_locked_when_approval_required(monkeypatch):
    """Issue #20: when REQUIRE_ADMIN_APPROVAL=true, local signup stays locked until admin approval."""
    monkeypatch.setenv("REQUIRE_ADMIN_APPROVAL", "true")
    monkeypatch.setenv("ADMIN_EMAILS", "analyst@example.com")
    monkeypatch.delenv("APPROVED_EMAILS", raising=False)

    email = f"pending_{int(datetime.now().timestamp() * 1000)}@example.com"
    r_reg = client.post("/api/auth/register", json={
        "email": email,
        "password": "securepassword123",
        "full_name": "Pending Analyst",
    })
    assert r_reg.status_code == 403
    assert r_reg.json()["detail"]["status"] == "pending"

    r_login_locked = client.post("/api/auth/login", json={"email": email, "password": "securepassword123"})
    assert r_login_locked.status_code == 403

    admin_login = client.post("/api/auth/login", json={
        "email": "analyst@example.com",
        "password": "valuealpha2026",
    })
    admin_token = admin_login.json()["access_token"]
    r_approve = client.post(
        "/api/auth/admin/approval",
        json={"target": email, "status": "approved", "tier": "FREE"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert r_approve.status_code == 200

    r_login_ok = client.post("/api/auth/login", json={"email": email, "password": "securepassword123"})
    assert r_login_ok.status_code == 200
    assert "access_token" in r_login_ok.json()


def test_company_details_falls_back_to_live_market_data_without_csv(monkeypatch):
    """When local company_data.csv is absent, /api/company/{ticker} falls back to yfinance MarketData."""
    from src.api.routes import company
    from src.data.schemas import FinancialStatement, MarketData

    company._company_cache.pop("GOOGL", None)
    monkeypatch.setattr(company, "_load_local_market_snapshot", lambda _t: {})
    monkeypatch.setattr(company, "compute_company_horizon_metrics", lambda *_a, **_kw: (None, None, None, None, []))
    monkeypatch.setattr(
        "src.data.sec_provider.SECProvider.get_financials",
        lambda _self, ticker, enrich=False: FinancialStatement(
            ticker=ticker,
            ebit=95_000_000_000.0,
            total_assets=400_000_000_000.0,
            total_liabilities=120_000_000_000.0,
            current_assets=160_000_000_000.0,
            current_liabilities=80_000_000_000.0,
            cash_and_equivalents=100_000_000_000.0,
            short_term_debt=2_000_000_000.0,
            long_term_debt=13_000_000_000.0,
            net_fixed_assets=140_000_000_000.0,
            shares_outstanding=12_400_000_000,
            company_name="Alphabet Inc.",
            sic_code=7370,
            industry="Services-Computer Programming, Data Processing, Etc.",
            revenue=320_000_000_000.0,
            net_income=80_000_000_000.0,
            shareholders_equity=280_000_000_000.0,
        ),
    )
    monkeypatch.setattr(
        "src.data.sec_provider.SECProvider.get_filings",
        lambda _self, ticker, limit=25: [],
    )
    monkeypatch.setattr(
        "src.data.market_provider.MarketDataProvider.get_market_data",
        lambda _self, ticker: MarketData(
            ticker=ticker,
            price=180.0,
            market_cap=2_232_000_000_000.0,
            shares_outstanding=12_400_000_000,
            last_updated="2026-12-23T00:00:00",
        ),
    )

    resp = client.get("/api/company/GOOGL")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ticker"] == "GOOGL"
    assert body["price"] == 180.0
    assert body["market_data_status"] == "live_yfinance"
    company._company_cache.pop("GOOGL", None)


def test_extract_period_end_shares_from_facts_fills_missing_balance_sheet():
    """Issue #23: EntityFacts point-in-time share counts populate when BS omits shares."""
    import pandas as pd
    from src.api.routes.company import _extract_period_end_shares_from_facts

    facts_df = pd.DataFrame([
        {
            "concept": "dei:EntityCommonStockSharesOutstanding",
            "numeric_value": 12_300_000_000.0,
            "period_end": "2024-12-31",
            "fiscal_period": "FY",
            "fiscal_year": 2024,
        },
        {
            "concept": "us-gaap:CommonStockSharesOutstanding",
            "numeric_value": 12_450_000_000.0,
            "period_end": "2024-09-30",
            "fiscal_period": "Q3",
            "fiscal_year": 2024,
        },
        {
            "concept": "us-gaap:WeightedAverageNumberOfDilutedSharesOutstanding",
            "numeric_value": 99_999_999_999.0,
            "period_end": "2024-12-31",
            "fiscal_period": "FY",
            "fiscal_year": 2024,
        },
    ])

    shares = _extract_period_end_shares_from_facts(
        facts_df,
        {"FY 2024": "2024-12-31", "Q3 2024": "2024-09-30"},
        ["FY 2024", "Q3 2024"],
    )
    assert shares == {
        "FY 2024": 12_300_000_000.0,
        "Q3 2024": 12_450_000_000.0,
    }
