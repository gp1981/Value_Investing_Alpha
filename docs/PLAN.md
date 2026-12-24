# Value Investing Alpha - Project Master Plan & Roadmap

## Overview & Approach Selection

- **Selected Architecture**: **Approach 3 (Possibility 1)** from `docs/WEB_APP_PROPOSALS.md`.
- **Backend**: FastAPI on Python 3.13, wrapping fundamental SEC XBRL data (`edgartools`) and market data (`yfinance`).
- **Frontend**: High-density "Bloomberg Terminal" aesthetic web UI built with React, Vite, Tailwind CSS, and JetBrains Mono monospace font.
- **Deployment**: Google Cloud Run (containerized, scale-to-zero for zero idle cost, covered by GCP free tier / credits).
- **Quota-Friendly Execution**: The project is partitioned into 5 independent chunks, each runnable in a single session within Gemini free weekly quotas.

---

## Roadmap Chunks

```
Chunk 1: Project Scaffolding, Environment & GitHub Setup   [COMPLETED]
Chunk 2: Backend API Development & Engine Integration     [COMPLETED]
Chunk 3: Terminal Web Frontend (Bloomberg Aesthetic)      [COMPLETED]
Chunk 4: Company Deep-Dive, Charts & Export Features      [COMPLETED]
Chunk 5: Docker Containerization & Cloud Run Hosting      [COMPLETED]
Chunk 6: Auth, Real-Data Live Testing & SSD Engine Run    [COMPLETED]
Chunk 7: Storage Resilience & Data Folder Reconciliation  [COMPLETED]
Chunk 8: SEC Filing Reader & Redline Table Rendering      [COMPLETED]
Chunk 9: Stage 2 - Superinvestors (13F) & Form 4 Radar    [COMPLETED]
Chunk 10: Stage 2 - Form 8-K, DEF 14A & Full-Text Search  [COMPLETED]
Chunk 11: Mac/Windows README, Docs Audit & Final Commit   [COMPLETED]
Chunk 12: Live SEC Fallback, UX Telemetry & 8-K/Proxy Fix [COMPLETED]
Chunk 13: FCFF Payback, TRS, Multi-Horizon ROIC & Growth  [COMPLETED]
Chunk 14: 10Y Quarterly/Annual Statements & Per-Share Mode  [COMPLETED]
Chunk 15: Non-Recurring CapEx/OpEx, Seasonality & Formulas  [COMPLETED]
Chunk 16: Screener Multi-Page, Per-Col Filter, Drawer & 8-K [COMPLETED]
Chunk 17: Guru_Watcher Integration & Monetization Launch  [PENDING]
```

---

### Chunk 1: Foundation, Workspace & GitHub Setup (Completed / In Progress)

- [X] Analyze `Value_Investing_Screener_SEC_Market_Data` and `WEB_APP_PROPOSALS.md`.
- [X] Migrate core calculation models, SEC providers, market data sync, and tests to `Value_Investing_Alpha`.
- [X] Import key skills from `antigravity-awesome-skills` (`data-dense-design`, `fastapi-pro`, `fastapi-router-py`, `git-workflow`).
- [X] Create workspace customization configuration (`.agents/mcp_config.json`).
- [X] Create `GEMINI.md` foundational instructions and operational guidelines.
- [X] Configure `.env.example`, `.gitignore`, and updated `requirements.txt`.
- [X] Scaffold initial FastAPI application structure (`src/api/`).
- [X] Initialize local Git repository with baseline commit (`main`).
- [X] Create and activate Python 3.13 virtual environment (`.venv`) and install all 107 dependencies.
- [X] Verify unit test suite (14 passed, 6 skipped, 0 failures).
- [X] Connect remote GitHub repository (`gh auth login` & `gh repo create`).
- [X] Set `GITHUB_PERSONAL_ACCESS_TOKEN` in `.env` for GitHub MCP integration.

---

### Chunk 2: Backend API Endpoints & Engine Wrapping (Completed)

- [x] Build Pydantic schemas in `src/api/schemas/screener.py` and `src/api/schemas/company.py` for screener queries and results.
- [x] Implement `src/api/routes/screener.py`:
  - `GET /api/screener/results`: Fetch cached or latest screened stocks with sort, limit, and SIC filtering.
  - `POST /api/screener/run`: Run screener with configurable filters (market cap min/max, sector, model weights).
- [x] Implement `src/api/routes/company.py`:
  - `GET /api/company/{ticker}`: Detailed financial facts, Magic Formula ranking, EPV vs Reproduction cost analysis, and DCF steady-state value.
  - `GET /api/company/{ticker}/sec-facts`: Direct SEC entity facts lookup.
- [x] Establish typed dependency injection in `src/api/deps.py`.
- [x] Mount modular routers in `src/api/main.py`.
- [x] Write API tests using `fastapi.testclient.TestClient` and `pytest` (19 passing overall).

---

### Chunk 3: Frontend Terminal UI (React + Vite) (Completed)

- [x] Initialize Vite + React + TypeScript in `frontend/`.
- [x] Install Tailwind CSS and configure the Data-Dense theme (JetBrains Mono, dark background `#0a0c10`, panel `#10141a`, border `#232936`, neon green `#00e676` / amber accents).
- [x] Implement Dense Data Table (`data-dense-design` pattern):
  - Column sorting (Rank, Ticker, Company, Sector, Price, Market Cap, EV, EBIT, Earnings Yield, Return on Capital, Reproduction Value / sh, EPV / sh, EPV MOS, Solvency).
  - Quick text filtering by ticker/company name.
  - Sector filtering buttons and Market Cap minimum threshold selector.
  - Muted red/green visual badges for valuation premiums/discounts and solvency traffic lights.
- [x] Implement slide-over Company Detail Drawer (`CompanyDrawer.tsx`):
  - Deep-dive breakdown of Greenblatt's Magic Formula.
  - Bruce Greenwald EPV vs. Reproduction Cost (franchise moat factor).
  - Steady-state DCF valuation.
  - Solvency & Working capital anomaly checks.
  - Full raw SEC XBRL statement data viewer.
- [x] Build production bundle via `npm run build` and mount static distribution in FastAPI `src/api/main.py`.

---

### Chunk 4: Deep-Dive Views & Reporting (Completed)

- [x] Implement company detail drawer sensitivity matrices:
  - EPV Hurdle Rate Sensitivity Table (varying WACC 8% to 12%).
  - 2D DCF Sensitivity Grid (varying discount rates 8% to 10% vs perpetual growth 1.5% to 2.5%).
  - Franchise Moat indicator ($>1.0\times$ EPV to Reproduction Cost).
- [x] Add CSV and Excel export endpoints in FastAPI (`/api/screener/export/csv`, `/api/screener/export/excel`).
- [x] Connect Export CSV and Export Excel triggers to frontend Toolbar.
- [x] Add cache & storage health telemetry in UI header consuming `/health/storage`.
- [x] Write automated tests for export endpoints and cache status (22 tests passing).

---

### Chunk 5: Containerization & Cloud Run Hosting Guide (Completed)

- [x] Build multi-stage `Dockerfile`:
  - Stage 1: Build React static assets via `node:22-alpine` (`npm run build`).
  - Stage 2: `python:3.13-slim` image with FastAPI, SEC tools, and compiled frontend static mount.
- [x] Create `.dockerignore` to keep image minimal and clean.
- [x] Author comprehensive, beginner-friendly cloud deployment guide:
  - [docs/CLOUD_RUN_HOSTING_GUIDE.md](file:///Users/gabrielepicheo/Documents/Github/gp1981/Value_Investing_Alpha/docs/CLOUD_RUN_HOSTING_GUIDE.md) detailing $300 GCP credit activation, scale-to-zero ($0/month), and one-command deployment.
- [x] Author technical architecture guide for non-professionals:
  - [docs/ARCHITECTURE.md](file:///Users/gabrielepicheo/Documents/Github/gp1981/Value_Investing_Alpha/docs/ARCHITECTURE.md) covering tech stack, user experience lifecycle, memory/cache mechanics, and valuation formulas.
- [x] Author Stage 2 extensibility roadmap:
  - [docs/STAGE_2_EDGARTOOLS_ROADMAP.md](file:///Users/gabrielepicheo/Documents/Github/gp1981/Value_Investing_Alpha/docs/STAGE_2_EDGARTOOLS_ROADMAP.md) detailing post-MVP Form 13F, Form 4 insider cluster buying, Form 8-K material events, and DEF 14A proxy alignment.

---

### Chunk 6: Auth, Real-Data Live Testing & SSD Engine Run (Completed)

- [x] Remove erroneous "CAGR Full Equity w/ Debt (%)" metric across models, export pipelines, and methodology documentation.
- [x] Implement lightweight JWT user authentication:
  - Backend: salted PBKDF2 HMAC-SHA256 password hashing, HS-256 JWT tokens, pre-seeded demo account (`analyst@example.com` / `valuealpha2026`), endpoints `/api/auth/register`, `/api/auth/login`, `/api/auth/me`.
  - Frontend: `AuthModal.tsx` modal, `Header.tsx` displaying user email and tier status.
  - Zero-cost cloud auth strategy documented in `docs/CLOUD_RUN_HOSTING_GUIDE.md` (Firebase Auth / Supabase Auth free tiers).
- [x] Run live end-to-end screener test fetching real SEC data to external SSD (`/Volumes/T3/edgartools`).
- [x] Verify web terminal live data visualization, company drawer, and export features.

---

### Chunk 7: Storage Resilience & Data Folder Reconciliation (Completed)

- [x] Fix `PermissionError` in `src/api/main.py` and `SECProvider` when external SSD (`/Volumes/T3`) is disconnected: detect unreachable/unmounted paths and gracefully fall back to local `output/` + live on-demand SEC fetching.
- [x] Reconcile duplicate `output/data/` and `output/data/data/` directories into a single canonical `output/` layout (`output/company_data.csv`, `output/users.json`, `output/edgar_data/`, `output/edgar_cache/`).
- [x] Ensure `company_data.csv` loads cleanly without T3 attached, while `CompanyDrawer` fetches missing filings/facts live from SEC on-demand with in-memory caching.

---

### Chunk 8: SEC Filing Reader & Redline Table Rendering (Completed)

- [x] Complete manual drag-resize handle in `CompanyDrawer.tsx` (50% default width + smooth drag).
- [x] Upgrade `SEC Filing Reader` backend & UI:
  - Period presets (Last Quarter, Last 4 Quarters, Last Year, Last 5 Years, Date Range) & Form Type dropdown with edgartools data-object descriptions.
  - Scrollable filing list + Attachments links panel.
  - Full section descriptions (`Item 1 - Business`, `Item 1A - Risk Factors`, etc.) as clickable sidebar bookmarks.
  - Structured table/markdown rendering for 10-K/10-Q/8-K content and Redline Diff.

---

### Chunk 9: Stage 2 — Superinvestors (13F) & Form 4 Insider Radar (Completed)

- [x] Build `src/api/routes/superinvestors.py` with curated Value Superinvestor roster (Buffett, Klarman, Li Lu, Pabrai, Marks, Greenblatt, Ackman, Einhorn, Watsa, Akre, Gayner, Tweedy Browne).
- [x] Implement `GET /api/superinvestors/list` and `GET /api/superinvestors/{cik}` with 13F-HR holdings, weights, and QoQ activity.
- [x] Add top-level `SUPERINVESTORS (13F)` view in React frontend.
- [x] Implement `GET /api/company/{ticker}/insider-trades` (Form 4) with 30-day Cluster Buying detection and `INSIDER RADAR` drawer tab.

---

### Chunk 10: Stage 2 — Form 8-K Material Events, DEF 14A Governance & Full-Text Search (Completed)

- [x] Implement `GET /api/company/{ticker}/material-events` (Form 8-K item classification).
- [x] Implement `GET /api/company/{ticker}/governance` (DEF 14A proxy executive compensation & alignment).
- [x] Implement `POST /api/company/{ticker}/search-filing` (10-K section/keyword search).
- [x] Integrate 8-K, DEF 14A, and Search UI into `CompanyDrawer.tsx`.

---

### Chunk 11: Mac/Windows README, Docs Audit & Final Commit (Completed)

- [x] Update `README.md` with full Mac & Windows local installation, T3 vs live SEC mode, and troubleshooting.
- [x] Update `docs/ARCHITECTURE.md` and `docs/CLOUD_RUN_HOSTING_GUIDE.md` for canonical storage and Stage 2 modules.
- [x] Update `docs/LOGS/SESSION_LOG.md`, run full `pytest` + `npm run build`, and commit cleanly.

---

### Chunk 12: Live SEC Fallback, UX Telemetry & 8-K/Proxy Fix (Completed)

- [x] Fix `CompanyDrawer.tsx` loading banner: replace `SYNCING EDGAR & T3 STORAGE...` with `LINKING EDGAR & LOCAL STORAGE...` / live SEC vs local storage indicator.
- [x] Fix `SECProvider.is_storage_populated()` in `src/data/sec_provider.py`: only return `True` when `submissions/` or `companyfacts/` actually contain `CIK*.json` files (not `_tcache`), enabling live SEC HTTP fetching when external T3 storage is disconnected.
- [x] Add explicit data source indicator (`LOCAL STORAGE` vs `LIVE SEC EDGAR` vs `MEMORY CACHE`), progress feedback, and a **RE-SYNC SEC** button in `CompanyDrawer.tsx`.
- [x] Fix `8-K & Proxy` tab: clean XML/HTML tags from 8-K text using `target.markdown()` + regex sanitizer, and separate 8-K Events from DEF 14A Proxy with selectable 8-K items.

---

### Chunk 13: FCFF Payback, TRS, Multi-Horizon ROIC & Growth (Completed)

- [x] Add `Market Cap / FCFF (TTM)` and `Market Cap / FCFF (5Y Avg)` payback columns to `ScreenerTable.tsx` & `src/api/routes/screener.py` (using `FCFF = CFO - Interest*(1 - TaxRate) - CapEx` when FCF is absent, with effective tax rate `IncomeTax / PretaxIncome` clamped `[0, 0.35]` and `0.25` fallback).
- [x] Expand `VALUATION // OVERVIEW` in `CompanyDrawer.tsx` with a **Multi-Horizon Performance & Capital Efficiency** matrix (`TTM`, `3Y`, `5Y`, `10Y`):
  - **Total Return to Shareholders (TRS %)** broken down into **Price Appreciation (%)** + **Cumulative Dividend Yield (%)** from `yfinance` history & dividends.
  - **ROIC (%)** = `EBIT * (1 - TaxRate) / (Inventory + Receivables - Payables + Net Fixed Assets)`.
  - **Revenue Growth (CAGR %)** over each horizon.

---

### Chunk 14: 10Y Quarterly/Annual Statements & Per-Share Mode (Completed)

- [x] Upgrade `GET /api/company/{ticker}/statements` to extract up to **10 years** of annual (`10-K`) and quarterly (`10-Q`) statements, with expandable year/quarter views.
- [x] Add **$ vs $/Share** toggle next to `FORMAT: COMPACT/EXACT` in `FINANCIALS (MULTI-YEAR)`, dividing TTM by latest floating/diluted shares (`yfinance` / latest filing) and historical fiscal years by period-end shares.
- [x] Enable smooth horizontal scrolling.

---

### Chunk 15: Non-Recurring CapEx/OpEx, Seasonality & Formulas Page (Completed)

- [x] **Non-Recurring CapEx & OpEx Detector**: Backend endpoint `GET /api/company/{ticker}/non-recurring` scanning XBRL tags (`RestructuringCharges`, `AssetImpairmentCharges`, `GainLossOnSaleOfBusiness`, CapEx vs D&A growth spikes).
- [x] **Seasonality & Cyclicality Tab**: Backend endpoint `GET /api/company/{ticker}/seasonality` + `SEASONALITY & CAPEX` drawer tab visualizing quarterly Revenue and Inventory across Q1–Q4.
- [x] **In-App Formulas & Methodology Page**: Top-level `METHODOLOGY & FORMULAS` tab rendering every formula cleanly inside the terminal.

---

### Chunk 16: Screener Multi-Page, Per-Column Filter/Sort, Multi-Tab Drawer, Financials/Seasonality/8-K Fixes & `edgartools` 6.4.0 Audit (Completed)

- [x] **Multi-Page Screener (Fix 1)**: Added `offset` + `total_count` pagination in `src/api/routes/screener.py` and `App.tsx` / `ScreenerTable.tsx` (`50 / 100 / 250 / 500 / 1000` rows per page, prev/next controls) to browse all 27,000+ tickers in `output/company_data.csv`.
- [x] **Per-Column Self-Sorting & Self-Filtering (Fix 2)**:
  - Removed redundant `SORT BY` dropdown from `Toolbar.tsx`.
  - Clicking any column header in `ScreenerTable.tsx` triggers server-side sorting across all pages (including string & computed fields like `MC/FCFF`, `EPV/SH`, `EPV MOS`, `SOLV`).
  - Per-column `FILTERS` row adapts to column content: multi-select checkbox popovers for categorical columns (`SECTOR`, `SOLV`), numeric operator/range filters (`>10`, `<5`, `>=15`, `10..50`) for numeric/percentage columns, and comma-separated OR text filters (`AAPL, MSFT`) for text columns, plus a `CLEAR` button.
- [x] **Resizable Columns & Smart Autofit (Fix 3)**: Added drag-resize handles on every column header and smart `AUTOFIT` button measuring content width.
- [x] **MC/FCFF 5Y & ROC (%) CSV Mapping (Fixes 4 & 5)**:
  - Fixed `_normalize_csv_row` in `src/api/routes/screener.py` to map `ROC (%)` and `EY (%)` to `return_on_capital` / `earnings_yield` and always divide by `100.0`.
  - Added TTM fallback proxy for `mc_to_fcff_5y_avg` when `fcff_5y_avg` is absent from CSV.
- [x] **EPV MOS & SOLV Documentation (Fix 6)**: Documented `EPV Margin of Safety (EPV MOS)` and `Solvency Traffic Light (SOLV)` (`GREEN`, `YELLOW`, `RED` thresholds) in `MethodologyView.tsx` and `docs/METHODOLOGY.md`.
- [x] **Financials `$/Share`, Option Toggles & Frozen Column (Fixes 7, 8, 9)**:
  - Fixed `$/Share` unit scaling mismatch in `src/api/routes/company.py` and prevented double-dividing EPS/per-share/share-count rows in `CompanyDrawer.tsx`.
  - Replaced single-label buttons with segmented option toggles (`[ANNUAL (10Y) | QUARTERLY (Q1-Q4)]`, `[TOTAL ($) | $/SHARE]`, `[COMPACT ($B/M) | EXACT ($)]`).
  - Froze the `LINE ITEM (US-GAAP)` column (`sticky left-0`) with `max-w-[250px] truncate` and hover tooltip (`title={row.label}`).
- [x] **Seasonality & CapEx Fix (Fix 10)**: Fixed early `break` on abstract header rows in `get_seasonality_analysis()` (`src/api/routes/company.py`) so quarterly Revenue & Inventory populate properly.
- [x] **8-K & Proxy Fix + Attachments (Fix 11)**: Fixed 8-K selection key fallback in `CompanyDrawer.tsx` and added `attachments` extraction in `get_material_events()` (`src/api/routes/company.py` & `schemas/company.py`) with an `ATTACHMENTS` panel in `8-K & Proxy`.
- [x] **Multi-Tab Ticker Drawer (Enhancement 2)**: Upgraded `App.tsx` and `CompanyDrawer.tsx` with a persistent multi-tab ticker bar (`openTickers`, `activeTicker`, close individual tab, `CLOSE ALL`) working across both Screener and Superinvestors views.
- [x] **`edgartools` 6.4.0 Audit (Enhancement 1)**: Verified `edgartools==6.4.0` (`lxml` parser, `httpx2`, improved cash flow zero-vs-blank handling) and updated `GEMINI.md` session startup/handoff mandates (including main + detailed commit message format).
- [x] **Full-Dataset Filtering/Sorting, Sector Mapping, `MC/FCFF 5Y`, `REP/SH` & Per-Ticker Tab Cache (Round 2 Fixes)**:
  - Removed fake `fcff_5y_avg = fcff_ttm` fallback in `src/api/routes/screener.py` so `MC/FCFF 5Y` displays `—` when 5Y FCFF is absent rather than duplicating `MC/FCFF`.
  - Added `SECTOR_KEYWORDS` mapping in `src/api/routes/screener.py` so `Technology`, `Healthcare`, `Consumer`, `Industrial`, `Semiconductors`, and `Energy` match SEC SIC industry descriptions in `output/company_data.csv`.
  - Moved per-column filtering (`col_filters`) and `search` to the backend (`/api/screener/results` & `/api/screener/export/*`) so filtering and sorting apply across the **entire pre-filtered dataset** (all >$50M tickers) before pagination, and returned `available_sectors` for the multi-select dropdown.
  - Documented `Asset Reproduction Value per Share (REP / SH)` in `MethodologyView.tsx`.
  - Added per-ticker in-memory tab cache (`tabCacheRef`) in `CompanyDrawer.tsx` so switching to an uncached ticker immediately hides stale financials/data while syncing, and open tabs stay cached until closed.
  - Added always-visible horizontal scrollbar (`.scroll-visible` in `frontend/src/index.css` + `min-w-[800px]` table in `CompanyDrawer.tsx`) for wide 10Y/quarterly Financials statements.
  - Known Issue (Deferred): `MC/FCFF 5Y` displays `—` because `output/company_data.csv` lacks `fcff_5y_avg` (TTM proxy removed to avoid duplicate values); needs 5Y Cash Flow pipeline computation in a future update.
- [x] **Current and Period-End Market Data Contract**: The local market-data generator exports current yfinance price/shares/cap plus SEC-period-end close snapshots and retrieval/status metadata. Financials uses current snapshot values for TTM and calculates historical market caps only from matching SEC point-in-time shares and local period-end closes. The screener accepts both `SIC` (the XLSX export header) and `sic_code`. Local tests/build pass; Cloud Run code deployment and CSV upload remain pending.

---

### Chunk 17: GitHub Bug Fixes (#1, #10, #11) & Enhancement Roadmap (Completed / Next)

- [x] **Bug #1 — `MC/FCFF 5Y` Fix**: Removed `MC/FCFF 5Y` from `ScreenerTable.tsx`; fixed `_extract_row_series()` in `src/engine/horizon_metrics.py` to skip `is_abstract=True` header rows; enforced strict 5-year FCFF average (`len(annual_fcff) >= 5`) with no TTM fallback and `N/A (<5Y)` display in `CompanyDrawer.tsx`.
- [x] **Bugs #10 & #11 — Redline Diff Fix**: Updated `CompanyDrawer.tsx` to fetch dedicated `10-K` / `10-Q` filings via `/api/company/{ticker}/filings?forms={diffForm}&limit=20`, auto-select the two latest filings, and expose `10-Q` section IDs (`Part I, Item 2`, `Part II, Item 1A`, etc.); updated `compute_filing_redline_diff()` in `src/api/routes/company.py` to filter `comp.get_filings(form=payload.form)`.
- [x] Verified both Local Storage (`/Volumes/T3`) connected and disconnected (`LIVE SEC EDGAR`) modes (`AAPL`, `SNDK`), `npm run build`, and `pytest` (**38 passed**). Closed GitHub issues `#1`, `#10`, and `#11`.

---

### Chunk 18: Batch A Enhancements (`#3`, `#5`, `#4`) & Remaining Roadmap (In Progress)

- [x] **Issue `#3` — Rebalance Methodology & Formulas Card Layout**: Updated `frontend/src/components/MethodologyView.tsx` so Card 1 spans `lg:col-span-2` with uniform flex card spacing, eliminating disproportionate vertical whitespace.
- [x] **Issue `#5` — Keep EDGAR Integration Updated with `edgartools`**: Added standing quarterly/major-release `edgartools` maintenance rule in `GEMINI.md` and audited `6.4.0` integration.
- [x] **Issue `#4` — Improve SEC Filing Data Retrieval Error Handling**: Added structured error classification (`foreign_issuer_no_10k`, `ticker_not_found`, `missing_filings`, `sec_service_unavailable`, `internal_error`) and logging in `src/api/routes/company.py`, plus `DATA UNAVAILABLE` UI panel in `CompanyDrawer.tsx`. Verified on `B`, `AU`, and `INVALID_XYZ_999`.
- [x] **Issue `#14` — Magic Formula `RK` Ranking Fix & Documentation**: Updated `src/api/routes/screener.py` to dynamically compute `Rank(Rank_desc(ROC) + Rank_desc(EY))` over the active filtered universe and preserve `RK` across all column sorts; documented `Magic Formula Combined Rank (RK)` in `MethodologyView.tsx` and `docs/METHODOLOGY.md`.
- [x] **Issue `#15` — Financials Horizontal Scrollbar Fix**: Bounded `.scroll-visible` viewport in `frontend/src/index.css` (`max-height: calc(100vh - 250px); overflow: auto`) with sticky `thead` and frozen `LINE ITEM` column in `CompanyDrawer.tsx` so the horizontal scrollbar is always visible.
- [x] **Issue `#2` — Derived FCFF Section in Financials**: Added `_build_derived_fcff_report()` in `src/api/routes/company.py` and a distinct `CALCULATED // METHODOLOGY SEC. 4` section in `CompanyDrawer.tsx` showing CFO, Interest, Effective Tax Rate (%), Tax Adj, CapEx, Derived FCFF, 5Y Avg, and Market Cap across all periods (supporting `$/Share`, `Exact/Compact`, `Annual/Quarterly`, `Normal/TTM`).
- [x] **Issue `#12` — TTM Financials, Derived Metrics & Risk Disclosures**: Added Annual+TTM and Quarterly rolling-4Q TTM views (`[NORMAL | TTM]` toggle), `[DERIVED]` EBIT/CapEx fallbacks, plus 10-K filing-sourced WACC, Bank Debt / Credit Facilities, and RSU risk disclosures in `CompanyDrawer.tsx`.
- [x] **Issue `#16` — Fixes & Methodology Alignment**:
  - Updated `FilingContentRenderer.tsx` to merge `$`/`%` cells so `Item 1` tables align on single rows; updated empty-filings wording for non-10-K tickers (`BBC` vs `BCC`).
  - Added `_reorder_balance_sheet()` in `src/api/routes/company.py` to display Liabilities (Current + Long-Term Liabilities subcategories & synthesized subtotals) before Stockholders' Equity.
  - Corrected FCFF to `CFO - CapEx` (removing double subtraction of interest/taxes) across `company.py`, `horizon_metrics.py`, `screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md`.
  - Updated TSR in `src/engine/horizon_metrics.py` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning`.
  - Updated TCE in `src/models/magic_formula.py` to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt` and documented Excess Cash in `MethodologyView.tsx`.
  - Added `Shares Outstanding (Period-End / Diluted)` reference row at top of `STATEMENTS` in `CompanyDrawer.tsx`.
- [x] **Issue `#8` — Estimated 13F Trade Price Range**: Added batch `yfinance` quarterly Low–High price range (`EST. PRICE RANGE (MIN–MAX)`) with `(Est.)` labeling, methodology disclaimer, and `Unavailable` fallback in `src/api/routes/superinvestors.py` and `SuperinvestorsView.tsx`.
- [x] **Issue `#17` — Fix `CompanyDrawer` `SUPERINVESTORS` Tab Stuck Loading**: Removed `isStockSuperinvestorsLoading` from `useEffect` dependencies in `CompanyDrawer.tsx` and switched to `AbortController` with proper ticker-change reset.
- [x] **Issue `#7` — Filing Critical Matters**: Implemented `GET /api/company/{ticker}/critical-matters` + 3 collapsible sub-panels in `SEC FILING READER` (`CompanyDrawer.tsx`) with full CAM item/response extraction (including KPMG-style phrasing on `BCC`), scrollable/labeled `DEBT & CREDIT FACILITIES` and enlarged `COVENANTS & MATURITIES` containers.
- [x] **Issue `#18` — Interactive Full-Text Filing Search**: Added `section_id` to `FilingSearchHit` and interactive `JUMP →` buttons in `CompanyDrawer.tsx` that navigate to the matched section, highlight the query, and auto-scroll to the match.
- [x] **Excel UTF-8 CSV Screener Parsing**: Diagnosed the Cloud Run case where `/health/storage` counted 1,800 CSV rows but `/api/screener/results` returned no usable tickers. Added Excel header/BOM/number normalization and `sic_code` parsing in `src/api/routes/screener.py`, tested SIC-based financial filtering, and updated Part 2B of `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. The deployed endpoint now returns 1,800 real tickers with SIC codes.
- [x] **Deploy and Verify CSV Parser on Cloud Run**: Confirmed the live `/api/screener/results?limit=5` response reads the uploaded cache and returns real ticker symbols and SIC codes. The live response also exposed missing price/share-count inputs causing fabricated per-share values; see the data-integrity fix below.
- [x] **Prevent Invalid Screener Per-Share Values**: Removed the implicit one-share fallback; only calculate price from market cap when actual shares are provided, and only calculate per-share valuations when share count is known. Display missing values as `—`, support common price/share CSV headers, and document the required inputs.
- [x] **Implement and Verify Market Data Contract Locally**: Screener uses explicit current price/shares and recognizes `SIC`/`sic_code`; Financials uses current snapshot market cap for TTM and computes historical market caps only from matching SEC point-in-time shares and local period-end closes. Local tests and frontend build pass.
- [x] **Deploy Market Data Contract and Upload CSV**: User reports the Alpha commit was pushed, Cloud Run updated, and `output/company_data.csv` uploaded. Live API probe confirms populated price and market-data retrieval date fields.
- [x] **Verify Screener Market-Data Display**: Repeated hard refreshes resolved the temporary blank `PRICE`/`MD DATE` display. The live API returned populated values; no code change was required.
- [x] **Issue `#20` — Admin Approval Gate & Blaze→Spark Verification**: Added backend approval gate (`src/api/approval.py`, `src/api/routes/auth.py`, `src/api/auth.py`) supporting `ADMIN_EMAILS`, `APPROVED_EMAILS`, Firebase custom claims, and optional Firestore `approved_users/{uid}` (backend-only with deny-all client rules); wired optional `REQUIRE_AUTH_FOR_DATA=true` across screener, company, and superinvestor routers + frontend `authFetch`; verified and documented the Blaze → Spark billing warning in `docs/USER_MANAGEMENT_AND_MONETIZATION_SETUP.md`.
- [x] **Issue `#21` — Usability, Custom Cash-Flow Adjustments, Typography & CSV Export**: Added bounded vertical scrolling to Superinvestors sidebar (`SuperinvestorsView.tsx`); implemented per-period custom cash-flow adjustments (`Add` / `Subtract` / `No adjustment`, net adjustment row, live Adjusted FCFF recalculation) and RFC-4180 statement CSV export in `CompanyDrawer.tsx`; replaced JetBrains Mono CDN font with GitHub's zero-dependency system UI/monospace font stack.
- [x] **Issue `#22` — Resilient Weekly `company_data.csv` Reload**: Extracted shared `read_company_data_frame` / `read_company_data_csv` loader in `src/utils/storage.py` with `OSError`/`ESTALE` retries, `(st_ino, st_mtime_ns, st_size)` overwrite detection, encoding/delimiter fallbacks (`utf-8-sig`/`utf-8`/`cp1252`/`latin-1`, `,`/`;`/`\t`), per-path last-known-good preservation, and enriched `/health/storage` diagnostics.
- [x] **Issue `#23` — SEC Point-in-Time Shares Outstanding in Financials**: Added `_extract_period_end_shares_from_facts()` fallback in `src/api/routes/company.py` reading `CommonStockSharesOutstanding` & DEI `EntityCommonStockSharesOutstanding` from `comp.get_facts()` when Balance Sheet presentation omits share lines, plus `FY YYYY` ↔ `Q4 YYYY` backfill and `latest_shares` fallback when `company_data.csv` is absent.
- [ ] **Remaining Enhancements**: `#6` (Non-recurring CapEx normalization & overrides), `#13` (Separate Greenwald EPV/Reproduction model), `#9` (12-part master roadmap).
- [ ] **Major Features**: `#6` (Non-recurring CapEx normalization & overrides), `#7` (Filing Critical Matters: Debt/CAMs/CEO-Chair), `#12` (TTM Statements + Filing WACC + Bank Debt/RSUs), `#13` (Separate Greenwald EPV/Reproduction model), `#9` (12-part master architecture roadmap).
- [ ] Copy/link `Guru_Watcher` repository into workspace and build `src/api/routes/international_gurus.py` adapter normalizing Turkey (KAP) & India (BSE/NSE) superinvestor trades into `SuperinvestorsView.tsx` (pre-13F advantage).
- [ ] Update `docs/MONETIZATION_AND_GROWTH_STRATEGY.md` (gitignored) and implement Stripe + AI Filing Essay generator in Stage 3.
