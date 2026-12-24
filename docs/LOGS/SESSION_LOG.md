# SESSION LOG - Value Investing Alpha

---

## Session 01 - Foundation, Scaffolding & Initial Migration
- **Date**: 2026-11-15
- **Goal**: Initialize `Value_Investing_Alpha` workspace, migrate core financial models and SEC logic, import essential skills, set up MCP and planning documents, and provide onboarding instructions.
- **Architectural Selection**: Approach 3 (Serverless Terminal API: FastAPI + React Data-Dense Terminal Frontend).

### Actions Completed
1. **Source Exploration**:
   - Examined `Value_Investing_Screener_SEC_Market_Data` and `docs/WEB_APP_PROPOSALS.md`.
   - Examined `antigravity-awesome-skills` repository to identify specialized skills.
2. **File Migration**:
   - Migrated core financial logic: `src/data/`, `src/engine/`, `src/models/`, `src/utils/`.
   - Migrated unit tests: `tests/`.
   - Migrated methodology and business requirements: `docs/BRD.md`, `docs/METHODOLOGY.md`, `docs/WEB_APP_PROPOSALS.md`.
   - Migrated literature and reference PDFs: `references/`.
3. **Skills Integration**:
   - Extracted and localized 4 skills into `.agents/skills/`:
     - `data-dense-design`: Bloomberg Terminal UI patterns, CSS styling, compact tabular layout.
     - `fastapi-pro`: Production-ready async FastAPI guidelines and best practices.
     - `fastapi-router-py`: Modular route architecture.
     - `git-workflow`: Git commit, PR, and branching guidelines.
4. **Backend Web Scaffolding**:
   - Created `src/api/` with `main.py`, `routes/`, `routes/health.py`, and `schemas/`.
   - Added web framework dependencies to `requirements.txt` (`fastapi`, `uvicorn`, `pydantic`, `httpx`).
5. **Tooling & MCP Configuration**:
   - Created `.agents/mcp_config.json` with GitHub MCP and Edgar MCP configurations.
   - Configured `.env.example` and `.gitignore`.
6. **Agent & Governance Files**:
   - Built comprehensive `GEMINI.md` to serve as the master instructions for Antigravity agents.
   - Built master chunk roadmap in `docs/PLAN.md`.

### Current State
- The workspace is fully populated and structured.
- FastAPI backend scaffold is in place with health endpoints.

---

## Session 02 - Chunk 2: Backend API Core & Edgartools MCP Fix
- **Date**: 2026-11-15
- **Goal**: Resolve edgartools MCP server issue, build comprehensive README.md and repo "About", implement FastAPI endpoints for screener and company valuation, and write test suite.

### Actions Completed
1. **Edgartools MCP Resolution**:
   - Diagnosed root cause of `AttributeError: 'Server' object has no attribute 'list_tools'` when running `agy /mcp`. `edgartools` was written against `mcp<2.0.0` while `mcp 2.3.0` introduced breaking changes.
   - Installed `mcp>=1.2.0,<2.0.0` into `.venv` and updated `requirements.txt`.
   - Verified `python -m edgar.ai --test` passes with 13 registered tools.
   - Updated `.agents/mcp_config.json` to directly use `.venv/bin/python -m edgar.ai`.
2. **Repository About & Documentation**:
   - Created comprehensive [README.md](file:///Users/gabrielepicheo/Documents/Github/gp1981/Value_Investing_Alpha/README.md) with badges, architecture overview, quickstart instructions, and GitHub repo "About" metadata.
3. **Pydantic Validation Schemas**:
   - Implemented `src/api/schemas/screener.py` (`ScreenerRunRequest`, `ScreenerStockItem`, `ScreenerResultsResponse`).
   - Implemented `src/api/schemas/company.py` (`MagicFormulaDetails`, `GreenwaldDetails`, `DCFDetails`, `SafetyDetails`, `CompanyDetailResponse`).
4. **FastAPI Endpoints**:
   - Implemented `src/api/routes/screener.py`:
     - `GET /api/screener/results`: Fetches ranked companies with sorting, pagination, market cap boundaries, and SIC exclusions. Includes realistic demo data fallback.
     - `POST /api/screener/run`: Executes live screening across target tickers.
   - Implemented `src/api/routes/company.py`:
     - `GET /api/company/{ticker}`: Comprehensive multi-model valuation breakdown (Magic Formula EY/ROC, Greenwald EPV/Reproduction Cost/Moat, DCF steady-state, Solvency traffic light).
     - `GET /api/company/{ticker}/sec-facts`: SEC filing facts summary.
   - Built dependency provider in `src/api/deps.py`.
   - Mounted all routers in `src/api/main.py`.
5. **Testing**:
   - Added endpoint tests in `tests/test_api.py`.
   - All **19 tests pass cleanly** (`pytest tests/`).

### Current State
- Backend API is completely implemented, verified with tests, and ready to serve the frontend.
- Swagger API docs available at `http://localhost:8000/docs` when running `uvicorn src.api.main:app`.

---

## Session 03 - Chunk 3: React + Vite Data-Dense Terminal Frontend
- **Date**: 2026-11-15
- **Goal**: Build and verify the React + Vite terminal interface adhering strictly to `data-dense-design` (Bloomberg Terminal aesthetic), connect it to FastAPI, and test end-to-end static serving.

### Actions Completed
1. **Frontend Project Setup**:
   - Initialized React 18 + TypeScript + Vite + Tailwind CSS in `frontend/`.
   - Configured `data-dense-design` theme: JetBrains Mono monospace typography, ultra-compact row heights (2-4px padding), dark slate background (`#0a0c10`), thin borders (`#232936`), and terminal green/amber/cyan neon highlights.
2. **Terminal Components**:
   - `Header.tsx`: Terminal title bar, live UTC ticker clock, SEC XBRL engine status pill, active row telemetry, and instant sync button.
   - `Toolbar.tsx`: Real-time text search filter, quick sector filter chips, minimum market cap threshold selector ($50M to $10B), and column sort controls with ASC/DESC toggles.
   - `ScreenerTable.tsx`: Bloomberg-style tabular view with right-aligned monospace numbers, sortable columns (Rank, Ticker, Company, Sector, Price, Market Cap, EV, EBIT, EY, ROC, Reproduction/sh, EPV/sh, EPV MOS, Solvency), and traffic light badges.
   - `CompanyDrawer.tsx`: Slide-over detail drawer presenting complete valuation breakdown:
     - Magic Formula (EBIT, EV, EY %, Tangible Capital, ROC %).
     - Bruce Greenwald EPV vs. Reproduction Cost (franchise moat factor).
     - Steady-state DCF valuation and MOS.
     - Solvency & Working Capital audit (Quick ratio, Debt/Equity, Debt/Assets, WC anomaly).
     - Raw SEC XBRL statement data viewer.
   - `App.tsx`: Main application orchestrator managing API communication (`/api/screener/results`, `/api/company/{ticker}`) with offline demo fallback.
3. **Production Build & FastAPI Integration**:
   - Compiled frontend via `npm run build` (`dist/` created in 1.01s).
   - Mounted static distribution in FastAPI `src/api/main.py` so a single command (`uvicorn src.api.main:app`) serves both API endpoints and the full interactive web application.
   - Verified with test suite (`pytest tests/`): **19 passed, 6 skipped, 0 failures**.

### Current State
- Full terminal web interface is built, connected to FastAPI, and verified in production build mode.
- Users can run both backend and frontend together with `uvicorn src.api.main:app --port 8000`.

---

## Session 04 - Chunks 4 & 5: Reporting, Containerization, Architecture Guide & Cloud Run
- **Date**: 2026-11-18
- **Goal**: Implement sensitivity matrices & exports (Chunk 4), multi-stage Docker containerization (Chunk 5), comprehensive non-technical architecture documentation, $300 GCP Cloud Run hosting guide, and Stage 2 edgartools extensibility roadmap.

### Actions Completed
1. **Reporting & Exports (Chunk 4)**:
   - Implemented `GET /api/screener/export/csv` and `GET /api/screener/export/excel` in `src/api/routes/screener.py` using `openpyxl` table styling.
   - Connected export triggers to the terminal UI in `Toolbar.tsx`.
   - Built an interactive **EPV WACC Sensitivity Table** (8% to 12%) and a **2D DCF Sensitivity Matrix** (discount rates vs. perpetual growth rates) into `CompanyDrawer.tsx`.
   - Added cache & storage telemetry in `src/api/routes/health.py` (`/health/storage`) and displayed live cache indicators in `Header.tsx`.
   - Expanded automated test suite in `tests/test_api.py` with 10 API tests (all **22 unit tests passing**).
2. **Containerization & Packaging (Chunk 5)**:
   - Authored multi-stage `Dockerfile`:
     - Stage 1: `node:22-alpine` builds React assets via `npm run build`.
     - Stage 2: `python:3.13-slim` installs dependencies, copies backend, mounts compiled frontend, and binds dynamic port `${PORT:-8080}` for Cloud Run.
   - Created clean `.dockerignore`.
3. **Comprehensive Documentation Suite**:
   - `docs/ARCHITECTURE.md`: Complete non-technical architecture guide explaining technology roles, user experience walkthrough from arrival to sign-out, memory/cache mechanics and SSD protection, and mathematical valuation logic.
   - `docs/CLOUD_RUN_HOSTING_GUIDE.md`: Step-by-step beginner guide to deploy on Google Cloud Run utilizing the user's $300 GCP credit, explaining scale-to-zero ($0/month), gcloud deployment, and budget alerts.
   - `docs/STAGE_2_EDGARTOOLS_ROADMAP.md`: Detailed plan mapping `edgartools` advanced capabilities into future terminal modules (Form 13F Superinvestor portfolios, Form 4 Insider cluster buying, Form 8-K material events, and DEF 14A executive compensation).
   - `README.md`: Fully refreshed with badges, local execution options (unified mode vs split dev mode), export endpoints, and documentation index.

### Current State
- All 5 MVP Chunks are 100% complete.
- Unified application can be executed locally in a single command (`uvicorn src.api.main:app --port 8000`).
- Application is containerized and ready for 1-command deployment to Google Cloud Run.
- Test suite: **22 passed, 6 skipped, 0 failures**.

### Immediate Next Steps (When ready for Cloud Deployment)
1. Follow `docs/CLOUD_RUN_HOSTING_GUIDE.md` to deploy to Google Cloud Run using the $300 GCP credit.
2. In Stage 2, implement the first extension module from `docs/STAGE_2_EDGARTOOLS_ROADMAP.md` (Form 4 Insider Trading Radar).


---

## Session 05 - Debt CAGR Removal, User Authentication & Real SSD Data Testing Guide
- **Date**: 2026-11-19
- **Goal**: Remove invalid "CAGR Full Equity w/ Debt (%)" metric across codebase and docs, implement zero-cost user authentication (backend JWT + frontend AuthModal), and produce instructions for real-data testing on external SSD and $0 cloud SEC data strategy.

### Actions Completed
1. **Removed "CAGR Full Equity w/ Debt (%)" Metric**:
   - Removed `full_equity_with_debt` calculation and `"CAGR Full Equity w/ Debt (%)"` return value from `src/models/equity_analysis.py`.
   - Removed metric from `src/utils/excel_exporter.py` column map.
   - Removed metric from `src/utils/enrich_data.py`.
   - Removed Variant 2 formula and documentation from `docs/METHODOLOGY.md`.
2. **User Authentication & Login Architecture**:
   - Implemented self-contained, zero-cost JWT authentication system in `src/api/auth.py` and `src/api/routes/auth.py`.
   - Password security: salted PBKDF2 HMAC SHA-256 with HS-256 JWT tokens.
   - Pre-seeded analyst account: `analyst@example.com` / `valuealpha2026`.
   - Added `frontend/src/components/AuthModal.tsx` and updated `Header.tsx` with user session pill, subscription tier badge (`FREE`/`PRO`), and logout action.
   - Documented cost-effective auth options ($0 built-in JWT vs $0 Firebase Auth up to 50k MAU) in `docs/CLOUD_RUN_HOSTING_GUIDE.md`.
3. **Real-Data Testing & Cloud SEC Architecture**:
   - Configured `.env` with validated SEC identity and external SSD paths (`/Volumes/T3/edgartools`).
   - Added complete local test walkthrough: screening real companies (`AAPL`, `MSFT`, `GOOGL`, `NVDA`, `TXN`, `JNJ`) without needing to wait for a 24 GB download.
   - Detailed cloud SEC data strategy in `docs/CLOUD_RUN_HOSTING_GUIDE.md`: pre-compiled snapshot + on-demand non-bulk queries + daily Cloud Run Job refresh for total zero-cost operation.
4. **Testing & Verification**:
   - Added auth unit tests in `tests/test_api.py`.
   - All **26 tests passing cleanly** (`pytest tests/`).

### Current State
- Application is fully functional, tested, authenticated, and ready for real SEC data testing on external SSD.

---

## Session 06 - T3 SSD Bulk Data Integration, 500 Error Fix & SEC Filings Explorer
- **Date**: 2026-11-21
- **Goal**: Evaluate bulk download on external drive `/Volumes/T3/edgartools`, resolve 500 Internal Server Error on company detail lookup (`/api/company/{ticker}`), and implement Bloomberg-grade SEC filings explorer with loading progress bar.

### Actions Completed
1. **Evaluated T3 Bulk SEC Storage**:
   - Inspected `/Volumes/T3/edgartools/data/`: Confirmed **999,291 submission files** (`CIK*.json`) and **20,606 company facts files** fully downloaded and populated in standard `edgartools` layout.
2. **Fixed Root Causes of 500 Error**:
   - `src/api/main.py`: Added `load_dotenv()` at startup so `.env` storage paths (`/Volumes/T3/edgartools`) are respected before default path assignments.
   - `src/api/deps.py`: Ensured flexible `storage_dir` resolution targeting `/Volumes/T3/edgartools`.
   - `src/data/sec_provider.py`: Updated `__init__`, `is_storage_populated`, and `get_financials` to correctly resolve `self.data_path` and check both `submissions/` and `companyfacts/` so local files are detected instantly without network requests.
   - `src/api/routes/company.py`: Enabled `enrich=True` for single-company lookups and added defensive checks preventing `NoneType` crashes.
3. **Implemented SEC Regulatory Filings Explorer**:
   - Added `get_filings()` in `SECProvider` resolving official SEC EDGAR URLs, interactive XBRL viewer URLs, filing dates, and accession numbers.
   - Added `SECFilingItem` schema in `src/api/schemas/company.py` and included `filings` list in `CompanyDetailResponse`.
   - Built interactive **SEC Filings Explorer** in `CompanyDrawer.tsx`: Filter tabs (`ALL`, `10-K`, `10-Q`, `8-K`), form color badges, direct links to official SEC Interactive Data Viewer and EDGAR Index directory.
   - Built an animated neon top loading bar across drawer header for visual feedback during XBRL extraction.
4. **Testing & Verification**:
   - Rebuilt frontend production bundle (`npm run build`).
   - Verified live retrieval for `GOOGL`, `AAPL`, `MSFT`, `NVDA`, `TXN`, `JNJ` directly from T3 SSD: all returned HTTP 200 with 25 filings in under 0.2s.
   - All **26 pytest unit tests passing cleanly**.

---

## Session 07 - Multi-Period Statements, In-Platform Filing Reader & Redline Diff Engine
- **Date**: 2026-11-21
- **Goal**: Integrate 27,696-row uploaded `company_data.csv`, implement zero-latency memory caching for repeat clicks, multi-year Balance Sheet / Income Statement / Cash Flow rendering via edgartools, in-platform SEC filing section reader, and word-level redline filing diff engine.

### Actions Completed
1. **Data Source Integration**:
   - Copied and wired `output/data/data/company_data.csv` (27,696 lines, 6.5 MB) so screener and health endpoints detect it automatically via dynamic path fallback.
2. **Instant In-Memory Caching**:
   - Implemented `_company_cache`, `_statements_cache`, `_filing_content_cache`, and `_filing_diff_cache` in `src/api/routes/company.py`. Repeat ticker clicks and statement views resolve in < 0.002s with zero redundant downloads or XBRL re-parsing.
3. **Multi-Year Financial Statements (BS / IS / CF)**:
   - Built `/api/company/{ticker}/statements` returning multi-period financial statements (FY 2026, 2025, 2024, 2023) mapped to Pydantic schemas `StatementReport` and `StatementRow`.
4. **In-Platform Filing Reader**:
   - Built `/api/company/{ticker}/filing/{accession_number}` extracting clean text for specific items (e.g. `Item 1 - Business`, `Item 1A - Risk Factors`, `Item 7 - MD&A`).
5. **Redline Filing Comparison (Diff Engine)**:
   - Built `/api/company/{ticker}/filing-diff` utilizing `difflib.SequenceMatcher` to compute word-by-word diffs between fiscal periods with similarity score, added words (+green), and removed words (-red/strikethrough).
6. **Terminal Workstation Frontend**:
   - Replaced `CompanyDrawer.tsx` with a 4-tab workstation:
     1. `VALUATION // OVERVIEW`
     2. `FINANCIALS (MULTI-YEAR)` with sub-tabs for IS, BS, CF, indentation hierarchy, and compact/$ toggle.
     3. `SEC FILING READER` with section selector and text search.
     4. `REDLINE FILING DIFF` with form selector, dual-filing selector, section selector, similarity badge, and highlighted token stream.
     5. `[EXPAND]` button to toggle full-screen terminal workstation mode (94vw).
7. **Testing & Build**:
   - Frontend rebuilt via `npm run build` (210.87 kB).
   - All **32 pytest tests pass cleanly**.

---

## Session 08 - Chunks 7-11: Storage Resilience, Filing Reader Upgrade & Stage 2 Features
- **Date**: 2026-11-25
- **Goal**: Fix unmounted T3 SSD `PermissionError`, reconcile `output/` folders, upgrade SEC Filing Reader & Redline Diff table rendering, implement Stage 2 (Superinvestors 13F, Form 4 Insider Radar, Form 8-K Events, DEF 14A Proxy, Full-Text Search), and update Mac/Windows README.

### Actions Completed
1. **Storage Resilience & Data Reconciliation (Chunk 7)**:
   - Created `src/utils/storage.py` (`resolve_edgar_paths`, `is_path_available`, `get_company_data_csv`, `get_users_file`).
   - Prevented `os.makedirs('/Volumes/T3/...')` crash when external SSD is unplugged; falls back to `output/edgar_data/` and `output/edgar_cache/` with live SEC HTTP queries (`use_local_storage(False)` when local storage is unpopulated).
   - Reconciled duplicate `output/data/data/` directories into canonical `output/` (`company_data.csv`, `users.json`, `edgar_data/`, `edgar_cache/`).
2. **SEC Filing Reader & Redline Diff Upgrade (Chunk 8)**:
   - Completed drag-resize handle in `CompanyDrawer.tsx` (50% default width + manual drag).
   - Added `/api/company/edgar-forms` catalog, period presets (`last_quarter`, `last_4_quarters`, `last_year`, `last_5_years`, custom date range), `section_bookmarks` with full descriptions (`Item 1 - Business`, etc.), and `attachments` links.
   - Created `FilingContentRenderer.tsx` to render Markdown tables from `edgartools` as crisp monospace HTML tables; preserved newline structure in Redline Diff tokens.
3. **Stage 2 Features (Chunks 9-10)**:
   - Added `src/api/routes/superinvestors.py` & `SuperinvestorsView.tsx` with 12 curated Value Superinvestors (Buffett, Klarman, Li Lu, Pabrai, Marks, Ackman, Einhorn, Greenblatt, Watsa, Akre, Gayner, Tweedy Browne) and 13F-HR QoQ tracking.
   - Added Form 4 Insider Radar (`/insider-trades`) with 30-day Cluster Buying detection, Form 8-K Material Events (`/material-events`), DEF 14A Governance (`/governance`), and Full-Text Filing Search (`/search-filing`).
4. **Docs & Testing (Chunk 11)**:
   - Updated `README.md` with full macOS & Windows setup instructions, `docs/PLAN.md`, and `tests/test_api.py`.


---

## Session 09 - Chunks 12–15: Live SEC Fallback, FCFF Payback, 10Y Statements, Seasonality & Formulas (Backfilled)
- **Date**: 2026-11-27
- **Goal**: Enable live SEC EDGAR fallback when external SSD is unplugged, add FCFF Payback & TRS/ROIC matrix, expand statements to 10Y annual/quarterly with `$/Share` mode, add Non-Recurring CapEx/OpEx & Seasonality analysis, and build the in-app `METHODOLOGY & FORMULAS` tab.

### Actions Completed
1. **Live SEC Fallback & Telemetry (Chunk 12)**:
   - Updated `SECProvider.is_storage_populated()` in `src/data/sec_provider.py` to verify actual `CIK*.json` presence, enabling live SEC HTTP fetching when `/Volumes/T3` is unmounted.
   - Added `LOCAL STORAGE` / `LIVE SEC EDGAR` / `MEMORY CACHE` badge and `RE-SYNC SEC` button in `CompanyDrawer.tsx`.
2. **FCFF Payback, TRS & Multi-Horizon ROIC (Chunk 13)**:
   - Added `MC/FCFF` (TTM & 5Y Avg) columns in `src/api/routes/screener.py` and `ScreenerTable.tsx`.
   - Added `Multi-Horizon Performance & Capital Efficiency` matrix (`TTM`, `3Y`, `5Y`, `10Y`) in `CompanyDrawer.tsx` (`TRS %`, `ROIC %`, `Revenue CAGR %`).
3. **10Y Quarterly/Annual Statements & Per-Share Mode (Chunk 14)**:
   - Upgraded `GET /api/company/{ticker}/statements` in `src/api/routes/company.py` to return up to 10 years of annual and quarterly BS/IS/CF statements.
4. **Non-Recurring CapEx/OpEx, Seasonality & Formulas Page (Chunk 15)**:
   - Added `/api/company/{ticker}/non-recurring` and `/api/company/{ticker}/seasonality` endpoints and `SEASONALITY & CAPEX` drawer tab.
   - Created `MethodologyView.tsx` (`METHODOLOGY & FORMULAS` top-level tab).

### Current State
- Committed as `5c008d8` on `main`.

---

## Session 10 - Chunk 16: Screener Multi-Page, Per-Col Filter/Sort, Multi-Tab Drawer, Financials/Seasonality/8-K Fixes & `edgartools` 6.4.0
- **Date**: 2026-11-28
- **Goal**: Review and complete Opus's uncommitted changes, resolve all 11 reported UI/backend bugs, implement multi-tab ticker drawer and `edgartools` 6.4.0 audit, and enforce strict session logging in `GEMINI.md`.

### Actions Completed
1. **Multi-Page Screener & Backend Sorting/CSV Mapping (Fixes 1, 4, 5)**:
   - `src/api/routes/screener.py`: Added `offset` + `total_count` pagination, `mc_to_fcff_5y_avg` TTM fallback, `_normalize_csv_row` mapping `ROC (%)` and `EY (%)` (always dividing by `100.0` so `ROC` is never 0 or mis-scaled), and server-side sorting for string, numeric, and computed columns.
2. **Per-Column Self-Sorting, Self-Filtering & Column Resizing (Fixes 2, 3)**:
   - `frontend/src/components/Toolbar.tsx`: Removed redundant `SORT BY` dropdown.
   - `frontend/src/components/ScreenerTable.tsx`: Added pagination (`50/100/250/500/1000`), server-side column header sorting, content-aware per-column filters (multi-select checkbox popovers for `SECTOR` & `SOLV`, numeric operator/range filters `>10, <5, 10..50` for numeric/percent columns, comma-separated OR matching for text columns), `CLEAR` button, drag-resize handles, and content-aware `AUTOFIT`.
3. **Methodology Documentation (Fix 6)**:
   - `frontend/src/components/MethodologyView.tsx` & `docs/METHODOLOGY.md`: Documented `EPV Margin of Safety (EPV MOS)` and `Solvency Traffic Light (SOLV)` (`GREEN`, `YELLOW`, `RED` exact criteria).
4. **Financials `$/Share`, Option Toggles & Frozen Column (Fixes 7, 8, 9)**:
   - `src/api/routes/company.py`: Guarded `shares_by_period` against XBRL unit scaling mismatches.
   - `frontend/src/components/CompanyDrawer.tsx`: Prevented double-dividing EPS/per-share/share-count rows in `$/SHARE` mode; replaced single-label buttons with segmented option toggles (`[ANNUAL (10Y) | QUARTERLY (Q1-Q4)]`, `[TOTAL ($) | $/SHARE]`, `[COMPACT ($B/M) | EXACT ($)]`); froze `LINE ITEM (US-GAAP)` column (`sticky left-0`) with `truncate` and hover tooltip.
5. **Seasonality & 8-K/Proxy Fixes (Fixes 10, 11)**:
   - `src/api/routes/company.py`: Fixed `get_seasonality_analysis()` skipping `is_abstract` rows and only breaking when Revenue/Inventory data is actually populated; added `attachments` extraction to `get_material_events()`.
   - `src/api/schemas/company.py` & `frontend/src/types.ts`: Added `attachments` to `MaterialEventItem`.
   - `frontend/src/components/CompanyDrawer.tsx`: Fixed 8-K selection key fallback and added `ATTACHMENTS` table below the 8-K reader.
6. **Multi-Tab Ticker Drawer & `edgartools` 6.4.0 Audit (Enhancements 1, 2)**:
   - `frontend/src/App.tsx` & `CompanyDrawer.tsx`: Integrated persistent multi-tab ticker bar (`openTickers`, `activeTicker`, close tab, `CLOSE ALL`) inside `CompanyDrawer` across both Screener and Superinvestors views.
   - Verified `edgartools==6.4.0` (`lxml` parser, `httpx2`, improved cash flow zero-vs-blank handling).
7. **Governance & Logging (`GEMINI.md`, `PLAN.md`, `SESSION_LOG.md`)**:
   - Updated `GEMINI.md` to make reading `docs/LOGS/SESSION_LOG.md` first at startup and updating `SESSION_LOG.md` + `PLAN.md` at session end mandatory.

### Files Touched
- `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/App.tsx`, `frontend/src/types.ts`, `frontend/src/components/ScreenerTable.tsx`, `frontend/src/components/Toolbar.tsx`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/MethodologyView.tsx`
- `GEMINI.md`, `docs/PLAN.md`, `docs/METHODOLOGY.md`, `docs/LOGS/SESSION_LOG.md`

---

## Session 10 (Part 2) - Full-Dataset Filtering, Sector Mapping, `MC/FCFF 5Y`, `REP/SH`, Tab Cache & Financials Scrollbar
- **Date**: 2026-11-28
- **Goal**: Resolve 5 follow-up fixes (distinct `MC/FCFF 5Y`, `REP / SH` formula docs, SEC SIC sector mapping, full-dataset backend filtering/sorting, and per-ticker tab cache in `CompanyDrawer`), add a visible horizontal scrollbar to Financials for wide quarterly tables, document `MC/FCFF 5Y` as a known data-pipeline issue, enforce main + detailed commit messages in `GEMINI.md`, and commit Chunk 16.

### Actions Completed
1. **`MC/FCFF 5Y` Honesty Fix**: Removed `raw_fcff_5y = fcff_ttm` proxy in `src/api/routes/screener.py` so `MC/FCFF 5Y` no longer duplicates `MC/FCFF` when 5Y FCFF is unavailable in CSV.
2. **`REP / SH` Documentation**: Added `Asset Reproduction Value per Share (REP / SH)` formula and explanation to `frontend/src/components/MethodologyView.tsx`.
3. **Sector Filter Fix**: Added `SECTOR_KEYWORDS` in `src/api/routes/screener.py` mapping UI sector chips (`Technology`, `Healthcare`, `Consumer`, `Industrial`, `Semiconductors`, `Energy`) to SEC SIC industry descriptions in `output/company_data.csv`.
4. **Full-Dataset Filtering & Sorting**: Added `search` and `col_filters` (JSON) query params to `/api/screener/results` and `/api/screener/export/*` (`src/api/routes/screener.py`, `schemas/screener.py`, `App.tsx`, `ScreenerTable.tsx`, `types.ts`) plus `available_sectors` so filtering and sorting always run on the entire pre-filtered dataset before pagination.
5. **Per-Ticker Tab Cache & Clean Sync State**: Added `tabCacheRef` in `CompanyDrawer.tsx` so switching to a new uncached ticker immediately clears stale statements/data while syncing, and open tabs remain cached until closed.
6. **Financials Horizontal Scrollbar Fix**: Added `.scroll-visible` utility in `frontend/src/index.css` (forcing an always-visible 8px horizontal scrollbar on macOS) and applied `scroll-visible` + `min-w-[800px]` to the Financials statements table in `frontend/src/components/CompanyDrawer.tsx` for wide 10Y/quarterly views.
7. **Commit Message Rule & Cleanup**: Updated `GEMINI.md` to require Git commits with both a concise main subject line and a detailed body. Cleaned up temporary `frontend/src/Value_Investing_Alpha.code-workspace` and `docs/LOGS/SESSIONS_20261128.md`.

### Known Issues (Documented, Not Fixed)
- **`MC/FCFF 5Y` shows `—` / `None` for all tickers**: `output/company_data.csv` has no `fcff_5y_avg` column. The previous TTM fallback (`fcff_5y_avg = fcff_ttm`) was intentionally removed because it duplicated `MC/FCFF TTM`. Future fix needs: compute 5Y average FCFF from 5 years of historical Cash Flow statements via `edgartools` during the screener engine run, or add a `fcff_5y_avg` column to `output/company_data.csv`.

### Files Touched
- `src/api/routes/screener.py`, `src/api/schemas/screener.py`, `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/App.tsx`, `frontend/src/types.ts`, `frontend/src/index.css`, `frontend/src/components/ScreenerTable.tsx`, `frontend/src/components/Toolbar.tsx`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/MethodologyView.tsx`
- `GEMINI.md`, `docs/PLAN.md`, `docs/METHODOLOGY.md`, `docs/LOGS/SESSION_LOG.md`

### Verification & Build Results
- `cd frontend && npm run build`: **Passed** (`dist/assets/index-BgTGZaHc.js` 280.84 kB, CSS 27.16 kB in 1.23s).
- `.venv/bin/pytest tests/`: **31 passed, 6 skipped, 0 failed** (19 API tests, 4 edgar upgrade tests, 2 filter tests, 6 working capital tests; 6 external-network/integration tests skipped).

### Immediate Next Step
- Test live UI against `uvicorn src.api.main:app --port 8000`, calculate/populate `fcff_5y_avg` in the screener data pipeline so `MC/FCFF 5Y` renders real 5-year averages, and proceed to **Chunk 17 (`Guru_Watcher` integration & Monetization Launch)**.

---

## Session 11 - Chunk 17: GitHub Bug Issues (`#1`, `#10`, `#11`) Fixed & Verified (Connected + Disconnected)
- **Date**: 2026-12-02
- **Goal**: Resolve all open GitHub `bug` issues (`#1`, `#10`, `#11`), verify both Local Storage (`/Volumes/T3`) connected and disconnected (`LIVE SEC EDGAR`) modes, update & close GitHub issues, and estimate effort for all `enhancement` issues (`#2`–`#9`, `#12`, `#13`).

### Actions Completed
1. **Bug `#1` (`MC/FCFF 5Y` Metric)**:
   - Removed `MC/FCFF 5Y` column from `frontend/src/components/ScreenerTable.tsx`.
   - Fixed `_extract_row_series()` in `src/engine/horizon_metrics.py` to filter out `is_abstract=True` header rows (which previously matched `NetCashProvidedByUsedInOperatingActivitiesAbstract` with `NaN` values, leaving `annual_fcff` empty and causing `fcff_5y_avg` to fall back to `fcff_ttm`).
   - Enforced `len(annual_fcff) >= 5` with no TTM fallback in `compute_company_horizon_metrics()`, and updated `CompanyDrawer.tsx` to display `N/A (<5Y)` when `<5` years of FCFF data exist.
2. **Bugs `#10` & `#11` (Redline Diff Missing Filing Dates & Content)**:
   - Diagnosed root cause: `GET /api/company/{ticker}` only returned 25 recent mixed-form filings (mostly Form 4 / 8-K), leaving 0–1 `10-K`/`10-Q` options (`SNDK` had 0 `10-K` and 1 `10-Q`).
   - Updated `CompanyDrawer.tsx` to fetch dedicated `/api/company/{ticker}/filings?forms={diffForm}&limit=20` when opening `REDLINE DIFF` or switching `10-K`/`10-Q`, auto-populate `diffAcc1`/`diffAcc2`, and expose `10-Q` section names (`Part I, Item 2`, `Part II, Item 1A`, etc.).
   - Updated `compute_filing_redline_diff()` in `src/api/routes/company.py` to call `comp.get_filings(form=payload.form)` directly.
3. **Tests & Verification**:
   - Added `test_extract_row_series_skips_abstract_headers` and 5Y non-fallback assertions in `tests/test_api.py`.
   - `cd frontend && npm run build`: **Passed** (`1.37s`).
   - `.venv/bin/pytest tests/ -q`: **38 passed, 0 failed**.
   - Connected (`/Volumes/T3`) & Disconnected (`LIVE SEC EDGAR`) API checks: `AAPL` (`mc_to_fcff_ttm=37.52`, `mc_to_fcff_5y_avg=46.51`), `SNDK` (`mc_to_fcff_ttm=8.91`, `mc_to_fcff_5y_avg=None`, 7 `10-Q` filings, `10-Q` Redline Diff HTTP `200`, `66.6%` similarity).
   - Closed GitHub issues `#1`, `#10`, and `#11` with resolution comments.

### Files Touched
- `src/engine/horizon_metrics.py`, `src/api/routes/company.py`, `tests/test_api.py`
- `frontend/src/components/ScreenerTable.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Tackle prioritized GitHub `enhancement` issues starting with quick wins (`#3`, `#5`) and high-impact core improvements (`#4`, `#2`, `#8`).

---

## Session 11 (Part 2) - Chunk 18: Batch A Enhancements (`#3`, `#5`, `#4`)
- **Date**: 2026-12-02
- **Goal**: Complete Batch A (`#3`, `#5`, `#4`), verify with `npm run build` and `pytest`, close GitHub issues `#3`, `#4`, `#5`, and commit.

### Actions Completed
1. **Issue `#3` (`MethodologyView.tsx`)**: Made Card 1 (`TTM Normalization`) `lg:col-span-2` with `items-stretch` and `flex-col` so Cards 2–5 align evenly without wasted whitespace.
2. **Issue `#5` (`GEMINI.md`)**: Added the standing quarterly/major-release `edgartools` maintenance & release-notes audit rule under `Development Standards`.
3. **Issue `#4` (`src/api/routes/company.py`, `CompanyDrawer.tsx`, `tests/test_api.py`)**:
   - Added structured SEC error classification (`foreign_issuer_no_10k` for `20-F`/`40-F`/`6-K` issuers like `B` and `AU`, `ticker_not_found`, `missing_filings`, `sec_service_unavailable`, `internal_error`) with level-appropriate logging (`info`/`warning`/`exception`).
   - Added `DATA UNAVAILABLE` banner in `CompanyDrawer.tsx` showing category badge, issuer name, and guidance.
   - Verified `B`, `AU`, `INVALID_XYZ_999`, `npm run build` (`1.53s`), and `pytest` (**33 passed, 6 skipped** in disconnected mode).
   - Closed GitHub issues `#3`, `#4`, and `#5`.

### Files Touched
- `GEMINI.md`, `src/api/routes/company.py`, `tests/test_api.py`
- `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#2` (Derived FCFF section in `STATEMENTS`) or `#8` (Estimated 13F trade price range).

---

## Session 11 (Part 4) - Issues `#15`, `#2`, `#12`: Financials Scrollbar, Derived FCFF, TTM & Risk Disclosures
- **Date**: 2026-12-02
- **Goal**: Document and fix the missing Financials horizontal scrollbar (`#15`), implement the Derived FCFF section (`#2`), and implement TTM statement views, derived EBIT/CapEx, filing-sourced WACC, and Bank Debt/RSU risk disclosures (`#12`).

### Actions Completed
1. **GitHub Issue `#15` (Financials Horizontal Scrollbar)**:
   - Bounded `.scroll-visible` in `frontend/src/index.css` (`max-height: calc(100vh - 250px); overflow: auto; scrollbar-width: thin`) and made `thead` + `LINE ITEM` sticky in `CompanyDrawer.tsx` so the horizontal scrollbar stays pinned and visible.
2. **GitHub Issue `#2` (Derived FCFF Section in Financials)**:
   - Added `_build_derived_fcff_report()` in `src/api/routes/company.py` and `derived_fcff_annual` / `derived_fcff_quarterly` / `derived_fcff_ttm` in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Rendered as a distinct `CALCULATED // METHODOLOGY SEC. 4` block in `CompanyDrawer.tsx` with CFO, Interest, Effective Tax Rate (%), Tax Adj, CapEx, Derived FCFF, 5Y Avg, and Market Cap.
3. **GitHub Issue `#12` (TTM Views, Derived EBIT/CapEx, WACC & Risk Disclosures)**:
   - Added `_build_ttm_statement()` (Annual+TTM and Rolling 4Q TTM) and `[NORMAL | TTM]` toggle in `CompanyDrawer.tsx`.
   - Added `_ensure_derived_ebit_row()` and `_ensure_derived_capex_row()` tagging calculated rows `[DERIVED]`.
   - Added `_extract_filing_wacc_and_risks()` extracting filing WACC %, Bank Debt/Credit Facilities, and RSU disclosures from 10-K Item 7/8 footnotes.
4. **Verification & GitHub**:
   - Added `test_derived_fcff_and_ttm_statement_builders` in `tests/test_api.py`.
   - `cd frontend && npm run build`: **Passed** (`1.42s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped** (disconnected mode).
   - Closed GitHub issues `#15`, `#2`, and `#12`.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `tests/test_api.py`
- `frontend/src/index.css`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#8` (Estimated 13F Trade Price Range in Superinvestors) or `#6` (Non-Recurring CapEx Normalization).

---

## Session 11 (Part 7) - Cloud Run CI/CD + Google Auth Guide & Public GitHub Pages Showcase
- **Date**: 2026-12-02
- **Goal**: Author beginner-friendly Cloud Run auto-deploy + Google Sign-In guide, build a mobile-friendly Bloomberg-terminal GitHub Pages showcase (`docs/index.html`) with zoomable extracts, and add a standing update rule to `GEMINI.md`.

### Actions Completed
1. **Cloud Run Auto-Deploy & Google Sign-In Guide**:
   - Created `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md` (covering $300 GCP credits, $5 budget alert, zero-YAML GitHub → Cloud Run continuous deployment via Cloud Build, and free-tier Google Identity / Firebase Auth login integration).
   - Created `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md` explaining static vs split hosting.
2. **Public GitHub Pages Showcase (`docs/index.html`)**:
   - Built responsive dark Bloomberg-terminal showcase page with 4 interactive tap-to-zoom terminal extracts (Fundamental Screener, Multi-Horizon TRS/ROIC/FCFF, Redline 10-K/10-Q Diff, Superinvestors 13F), ready to publish from `/docs` on `main`.
3. **Governance (`GEMINI.md`)**:
   - Added standing rule requiring regular/milestone updates to `docs/index.html`.

### Files Touched
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md`, `docs/index.html`, `GEMINI.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Push `main` to GitHub (`git push origin main`), enable GitHub Pages (**Settings → Pages → `main` / `/docs`**), and connect Cloud Run using `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. Proceed to Issue `#8` or `#6` next.

---

## Session 12 - Issues `#16` & `#8`: Balance Sheet Order, FCFF (`CFO - CapEx`), TSR, TCE/Excess Cash & 13F Trade Price Range
- **Date**: 2026-12-06
- **Goal**: Review recent Firebase Auth & Cloud Run commits (`117eb36`, `84dcf7b`, `86130c1`), resolve GitHub Issue `#16`, document Excess Cash in `MethodologyView.tsx`, and implement Issue `#8` (Estimated 13F Trade Price Range).

### Actions Completed
1. **Issue `#16` (`Fixes and improvements`)**:
   - **Filings & `Item 1` Tables**: Confirmed `BBC` (`ETFis Series Trust I`) has `0` `10-K` filings (`BCC` has `15`); updated empty-filings wording in `CompanyDrawer.tsx` and merged standalone `$` / `%` table cells in `FilingContentRenderer.tsx`.
   - **Balance Sheet Ordering (`src/api/routes/company.py`)**: Added `_reorder_balance_sheet()` so **Liabilities** (Current + Long-Term Liabilities subcategories & synthesized subtotals) render before **Stockholders' Equity** (`BCC` verified).
   - **FCFF = `CFO - CapEx`**: Updated `_build_derived_fcff_report()`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md` (removing double subtraction of interest/taxes; `BCC` FY 2025 = `$12.72M`), and included SBC + Working Capital change context rows.
   - **TSR Formula (`src/engine/horizon_metrics.py`)**: Updated `_compute_trs_from_yfinance()` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning` using historical share counts and CF dividends.
   - **TCE & Excess Cash (`src/models/magic_formula.py`, `MethodologyView.tsx`, `docs/METHODOLOGY.md`)**: Updated TCE to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt`, and added the **Excess Cash (for TCE)** formula card to `MethodologyView.tsx`.
   - **`$/Share` Reference Row (`CompanyDrawer.tsx`)**: Added `Shares Outstanding (Period-End / Diluted)` row at top of `STATEMENTS`.
2. **Issue `#8` (`Add Estimated Trade Price Range to the Superinvestor Table`)**:
   - Added `_fetch_quarter_price_ranges()` in `src/api/routes/superinvestors.py` using batch `yfinance` daily Low–High over the 90-day 13F reporting period, with in-memory cache `_quarter_price_cache`.
   - Updated `src/api/schemas/superinvestors.py`, `frontend/src/types.ts`, and `frontend/src/components/SuperinvestorsView.tsx` with `EST. PRICE RANGE (MIN–MAX)` column, `(Est.)` tag, methodology disclaimer, and `Unavailable` fallback.
3. **Verification & GitHub**:
   - Closed GitHub issues `#16` and `#8`.
   - `cd frontend && npm run build`: **Passed** (`1.33s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped, 0 failed**.

### Files Touched
- `src/models/magic_formula.py`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/FilingContentRenderer.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/SuperinvestorsView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 12 (Part 2) - Cross-Superinvestor Stock Search & Per-Stock `SUPERINVESTORS (13F)` Drawer Tab
- **Date**: 2026-12-06
- **Goal**: Add cross-superinvestor stock search (by ticker or company name) in `SuperinvestorsView.tsx` and a per-stock `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx`.

### Actions Completed
1. **Backend (`src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`)**:
   - Added `GET /api/superinvestors/stock-search?q=...` (`search_stock_across_superinvestors`), loading uncached 13F portfolios in parallel via `ThreadPoolExecutor` and returning matching positions/trades with estimated reporting-quarter price ranges (`est_price_min`, `est_price_max`), QoQ activity, and methodology disclaimer.
2. **Frontend (`SuperinvestorsView.tsx`, `CompanyDrawer.tsx`, `types.ts`)**:
   - Added `FIND HOLDERS / TRADES` search bar in `SuperinvestorsView.tsx` that filters the left superinvestor roster to matching managers, displays a cross-manager results table, and jumps directly to the selected manager on click.
   - Added `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx` (cached per ticker in `tabCacheRef`) showing all tracked Superinvestors holding or trading the active stock along with shares, value, weight %, estimated quarterly price range, and SEC 13F link.
3. **Verification**:
   - Tested `/api/superinvestors/stock-search?q=AAPL` (4 matches: Joel Greenblatt `ADDED`, Warren Buffett / Tom Gayner / Li Lu `UNCHANGED`, `$280.70–$345.34`) and `BCC` (0 matches).
   - `cd frontend && npm run build`: **Passed** (`1.40s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 11 (Part 6) - Per-Period Share Count Fix for `$/Share` Statements
- **Date**: 2026-12-02
- **Goal**: Verify and fix `$/Share` calculations in `FINANCIALS (MULTI-YEAR)` so every annual and quarterly period divides by that exact fiscal period's share count.

### Actions Completed
1. **Root Cause Fixed (`src/api/routes/company.py`)**:
   - `shares_by_period` extraction previously matched `EarningsPerShareDiluted` (`"diluted"` + `"share"` in label) before `WeightedAverageNumberOfDilutedSharesOutstanding`, causing `AAPL` (`8.98` -> `8.98M`) and `SND` (`0.03` -> `30k`) to divide by wrong share counts.
   - Replaced with prioritized exact share-count concept matching (`CommonStockSharesOutstanding`, `EntityCommonStockSharesOutstanding`, `WeightedAverageNumberOfDilutedSharesOutstanding`, `WeightedAverageNumberOfSharesOutstandingBasic`), explicitly excluding `pershare` / `earningspershare` / `dividend` concepts, plus `FY YYYY` → `Q4 YYYY` backfill.
2. **Frontend Lookup Fixed (`frontend/src/components/CompanyDrawer.tsx`)**:
   - Updated `$/Share` lookup to use `shares_by_period[cleanPeriod]` for all annual and quarterly fiscal periods, reserving `latest_floating_shares` strictly for `TTM` (or missing fallback).
3. **Verification**:
   - Verified `AAPL` (`14.72B`–`16.86B` shares, `0` missing annual/quarterly) and `SND` (`39.05M`–`42.41M` shares, `0` missing annual/quarterly).
   - `cd frontend && npm run build`: **Passed** (`1.25s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `frontend/src/components/CompanyDrawer.tsx`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#8` (Estimated 13F Trade Price Range in Superinvestors) or `#6` (Non-Recurring CapEx Normalization).

---

## Session 11 (Part 7) - Cloud Run CI/CD + Google Auth Guide & Public GitHub Pages Showcase
- **Date**: 2026-12-02
- **Goal**: Author beginner-friendly Cloud Run auto-deploy + Google Sign-In guide, build a mobile-friendly Bloomberg-terminal GitHub Pages showcase (`docs/index.html`) with zoomable extracts, and add a standing update rule to `GEMINI.md`.

### Actions Completed
1. **Cloud Run Auto-Deploy & Google Sign-In Guide**:
   - Created `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md` (covering $300 GCP credits, $5 budget alert, zero-YAML GitHub → Cloud Run continuous deployment via Cloud Build, and free-tier Google Identity / Firebase Auth login integration).
   - Created `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md` explaining static vs split hosting.
2. **Public GitHub Pages Showcase (`docs/index.html`)**:
   - Built responsive dark Bloomberg-terminal showcase page with 4 interactive tap-to-zoom terminal extracts (Fundamental Screener, Multi-Horizon TRS/ROIC/FCFF, Redline 10-K/10-Q Diff, Superinvestors 13F), ready to publish from `/docs` on `main`.
3. **Governance (`GEMINI.md`)**:
   - Added standing rule requiring regular/milestone updates to `docs/index.html`.

### Files Touched
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md`, `docs/index.html`, `GEMINI.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Push `main` to GitHub (`git push origin main`), enable GitHub Pages (**Settings → Pages → `main` / `/docs`**), and connect Cloud Run using `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. Proceed to Issue `#8` or `#6` next.

---

## Session 12 - Issues `#16` & `#8`: Balance Sheet Order, FCFF (`CFO - CapEx`), TSR, TCE/Excess Cash & 13F Trade Price Range
- **Date**: 2026-12-06
- **Goal**: Review recent Firebase Auth & Cloud Run commits (`117eb36`, `84dcf7b`, `86130c1`), resolve GitHub Issue `#16`, document Excess Cash in `MethodologyView.tsx`, and implement Issue `#8` (Estimated 13F Trade Price Range).

### Actions Completed
1. **Issue `#16` (`Fixes and improvements`)**:
   - **Filings & `Item 1` Tables**: Confirmed `BBC` (`ETFis Series Trust I`) has `0` `10-K` filings (`BCC` has `15`); updated empty-filings wording in `CompanyDrawer.tsx` and merged standalone `$` / `%` table cells in `FilingContentRenderer.tsx`.
   - **Balance Sheet Ordering (`src/api/routes/company.py`)**: Added `_reorder_balance_sheet()` so **Liabilities** (Current + Long-Term Liabilities subcategories & synthesized subtotals) render before **Stockholders' Equity** (`BCC` verified).
   - **FCFF = `CFO - CapEx`**: Updated `_build_derived_fcff_report()`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md` (removing double subtraction of interest/taxes; `BCC` FY 2025 = `$12.72M`), and included SBC + Working Capital change context rows.
   - **TSR Formula (`src/engine/horizon_metrics.py`)**: Updated `_compute_trs_from_yfinance()` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning` using historical share counts and CF dividends.
   - **TCE & Excess Cash (`src/models/magic_formula.py`, `MethodologyView.tsx`, `docs/METHODOLOGY.md`)**: Updated TCE to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt`, and added the **Excess Cash (for TCE)** formula card to `MethodologyView.tsx`.
   - **`$/Share` Reference Row (`CompanyDrawer.tsx`)**: Added `Shares Outstanding (Period-End / Diluted)` row at top of `STATEMENTS`.
2. **Issue `#8` (`Add Estimated Trade Price Range to the Superinvestor Table`)**:
   - Added `_fetch_quarter_price_ranges()` in `src/api/routes/superinvestors.py` using batch `yfinance` daily Low–High over the 90-day 13F reporting period, with in-memory cache `_quarter_price_cache`.
   - Updated `src/api/schemas/superinvestors.py`, `frontend/src/types.ts`, and `frontend/src/components/SuperinvestorsView.tsx` with `EST. PRICE RANGE (MIN–MAX)` column, `(Est.)` tag, methodology disclaimer, and `Unavailable` fallback.
3. **Verification & GitHub**:
   - Closed GitHub issues `#16` and `#8`.
   - `cd frontend && npm run build`: **Passed** (`1.33s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped, 0 failed**.

### Files Touched
- `src/models/magic_formula.py`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/FilingContentRenderer.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/SuperinvestorsView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 12 (Part 2) - Cross-Superinvestor Stock Search & Per-Stock `SUPERINVESTORS (13F)` Drawer Tab
- **Date**: 2026-12-06
- **Goal**: Add cross-superinvestor stock search (by ticker or company name) in `SuperinvestorsView.tsx` and a per-stock `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx`.

### Actions Completed
1. **Backend (`src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`)**:
   - Added `GET /api/superinvestors/stock-search?q=...` (`search_stock_across_superinvestors`), loading uncached 13F portfolios in parallel via `ThreadPoolExecutor` and returning matching positions/trades with estimated reporting-quarter price ranges (`est_price_min`, `est_price_max`), QoQ activity, and methodology disclaimer.
2. **Frontend (`SuperinvestorsView.tsx`, `CompanyDrawer.tsx`, `types.ts`)**:
   - Added `FIND HOLDERS / TRADES` search bar in `SuperinvestorsView.tsx` that filters the left superinvestor roster to matching managers, displays a cross-manager results table, and jumps directly to the selected manager on click.
   - Added `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx` (cached per ticker in `tabCacheRef`) showing all tracked Superinvestors holding or trading the active stock along with shares, value, weight %, estimated quarterly price range, and SEC 13F link.
3. **Verification**:
   - Tested `/api/superinvestors/stock-search?q=AAPL` (4 matches: Joel Greenblatt `ADDED`, Warren Buffett / Tom Gayner / Li Lu `UNCHANGED`, `$280.70–$345.34`) and `BCC` (0 matches).
   - `cd frontend && npm run build`: **Passed** (`1.40s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 11 (Part 5) - Financials Polish: Cash-Flow-Only Derived FCFF, Rolling 5Y FCFF Avg & Always-Visible Scrollbar
- **Date**: 2026-12-02
- **Goal**: Restrict the Derived FCFF table to the `CASH FLOW` sub-tab, sanitize 10-K footnote disclosure formatting, pin an always-visible horizontal scrollbar (`overflow-x: scroll; max-height: 46vh`) for long statements like `SND`, and compute rolling 5-year FCFF averages across every eligible period.

### Actions Completed
1. **Cash-Flow-Only Derived FCFF & Footnote Sanitization**:
   - Restricted `currentDerivedFcff` rendering in `frontend/src/components/CompanyDrawer.tsx` to `activeStatementTab === 'CF'`.
   - Stripped stray Markdown/table pipe characters (`[*_`#|>]+`) from Bank Debt and RSU excerpts in `_extract_filing_wacc_and_risks()` (`src/api/routes/company.py`).
2. **Always-Visible Horizontal Scrollbar**:
   - Updated `.scroll-visible` in `frontend/src/index.css` to `overflow-x: scroll; overflow-y: auto; max-height: 46vh` so the horizontal scrollbar remains pinned inside the viewport even on tall Cash Flow statements (`SND`).
3. **Rolling 5-Year FCFF Average Across All Eligible Periods**:
   - Updated `_build_derived_fcff_report()` in `src/api/routes/company.py` to compute the trailing 5-year arithmetic mean (or 20-quarter annualized mean for Quarterly) for every column that has 5 full trailing years (`SND`: `FY 2025`–`FY 2022` populated, `FY 2021`–`FY 2016` = `None`).
4. **Verification**:
   - `cd frontend && npm run build`: **Passed** (`1.19s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped** (disconnected mode).

### Files Touched
- `src/api/routes/company.py`, `tests/test_api.py`, `frontend/src/index.css`, `frontend/src/components/CompanyDrawer.tsx`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#8` (Estimated 13F Trade Price Range in Superinvestors) or `#6` (Non-Recurring CapEx Normalization).

---

## Session 11 (Part 7) - Cloud Run CI/CD + Google Auth Guide & Public GitHub Pages Showcase
- **Date**: 2026-12-02
- **Goal**: Author beginner-friendly Cloud Run auto-deploy + Google Sign-In guide, build a mobile-friendly Bloomberg-terminal GitHub Pages showcase (`docs/index.html`) with zoomable extracts, and add a standing update rule to `GEMINI.md`.

### Actions Completed
1. **Cloud Run Auto-Deploy & Google Sign-In Guide**:
   - Created `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md` (covering $300 GCP credits, $5 budget alert, zero-YAML GitHub → Cloud Run continuous deployment via Cloud Build, and free-tier Google Identity / Firebase Auth login integration).
   - Created `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md` explaining static vs split hosting.
2. **Public GitHub Pages Showcase (`docs/index.html`)**:
   - Built responsive dark Bloomberg-terminal showcase page with 4 interactive tap-to-zoom terminal extracts (Fundamental Screener, Multi-Horizon TRS/ROIC/FCFF, Redline 10-K/10-Q Diff, Superinvestors 13F), ready to publish from `/docs` on `main`.
3. **Governance (`GEMINI.md`)**:
   - Added standing rule requiring regular/milestone updates to `docs/index.html`.

### Files Touched
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md`, `docs/index.html`, `GEMINI.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Push `main` to GitHub (`git push origin main`), enable GitHub Pages (**Settings → Pages → `main` / `/docs`**), and connect Cloud Run using `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. Proceed to Issue `#8` or `#6` next.

---

## Session 12 - Issues `#16` & `#8`: Balance Sheet Order, FCFF (`CFO - CapEx`), TSR, TCE/Excess Cash & 13F Trade Price Range
- **Date**: 2026-12-06
- **Goal**: Review recent Firebase Auth & Cloud Run commits (`117eb36`, `84dcf7b`, `86130c1`), resolve GitHub Issue `#16`, document Excess Cash in `MethodologyView.tsx`, and implement Issue `#8` (Estimated 13F Trade Price Range).

### Actions Completed
1. **Issue `#16` (`Fixes and improvements`)**:
   - **Filings & `Item 1` Tables**: Confirmed `BBC` (`ETFis Series Trust I`) has `0` `10-K` filings (`BCC` has `15`); updated empty-filings wording in `CompanyDrawer.tsx` and merged standalone `$` / `%` table cells in `FilingContentRenderer.tsx`.
   - **Balance Sheet Ordering (`src/api/routes/company.py`)**: Added `_reorder_balance_sheet()` so **Liabilities** (Current + Long-Term Liabilities subcategories & synthesized subtotals) render before **Stockholders' Equity** (`BCC` verified).
   - **FCFF = `CFO - CapEx`**: Updated `_build_derived_fcff_report()`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md` (removing double subtraction of interest/taxes; `BCC` FY 2025 = `$12.72M`), and included SBC + Working Capital change context rows.
   - **TSR Formula (`src/engine/horizon_metrics.py`)**: Updated `_compute_trs_from_yfinance()` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning` using historical share counts and CF dividends.
   - **TCE & Excess Cash (`src/models/magic_formula.py`, `MethodologyView.tsx`, `docs/METHODOLOGY.md`)**: Updated TCE to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt`, and added the **Excess Cash (for TCE)** formula card to `MethodologyView.tsx`.
   - **`$/Share` Reference Row (`CompanyDrawer.tsx`)**: Added `Shares Outstanding (Period-End / Diluted)` row at top of `STATEMENTS`.
2. **Issue `#8` (`Add Estimated Trade Price Range to the Superinvestor Table`)**:
   - Added `_fetch_quarter_price_ranges()` in `src/api/routes/superinvestors.py` using batch `yfinance` daily Low–High over the 90-day 13F reporting period, with in-memory cache `_quarter_price_cache`.
   - Updated `src/api/schemas/superinvestors.py`, `frontend/src/types.ts`, and `frontend/src/components/SuperinvestorsView.tsx` with `EST. PRICE RANGE (MIN–MAX)` column, `(Est.)` tag, methodology disclaimer, and `Unavailable` fallback.
3. **Verification & GitHub**:
   - Closed GitHub issues `#16` and `#8`.
   - `cd frontend && npm run build`: **Passed** (`1.33s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped, 0 failed**.

### Files Touched
- `src/models/magic_formula.py`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/FilingContentRenderer.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/SuperinvestorsView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 12 (Part 2) - Cross-Superinvestor Stock Search & Per-Stock `SUPERINVESTORS (13F)` Drawer Tab
- **Date**: 2026-12-06
- **Goal**: Add cross-superinvestor stock search (by ticker or company name) in `SuperinvestorsView.tsx` and a per-stock `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx`.

### Actions Completed
1. **Backend (`src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`)**:
   - Added `GET /api/superinvestors/stock-search?q=...` (`search_stock_across_superinvestors`), loading uncached 13F portfolios in parallel via `ThreadPoolExecutor` and returning matching positions/trades with estimated reporting-quarter price ranges (`est_price_min`, `est_price_max`), QoQ activity, and methodology disclaimer.
2. **Frontend (`SuperinvestorsView.tsx`, `CompanyDrawer.tsx`, `types.ts`)**:
   - Added `FIND HOLDERS / TRADES` search bar in `SuperinvestorsView.tsx` that filters the left superinvestor roster to matching managers, displays a cross-manager results table, and jumps directly to the selected manager on click.
   - Added `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx` (cached per ticker in `tabCacheRef`) showing all tracked Superinvestors holding or trading the active stock along with shares, value, weight %, estimated quarterly price range, and SEC 13F link.
3. **Verification**:
   - Tested `/api/superinvestors/stock-search?q=AAPL` (4 matches: Joel Greenblatt `ADDED`, Warren Buffett / Tom Gayner / Li Lu `UNCHANGED`, `$280.70–$345.34`) and `BCC` (0 matches).
   - `cd frontend && npm run build`: **Passed** (`1.40s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 11 (Part 6) - Per-Period Share Count Fix for `$/Share` Statements
- **Date**: 2026-12-02
- **Goal**: Verify and fix `$/Share` calculations in `FINANCIALS (MULTI-YEAR)` so every annual and quarterly period divides by that exact fiscal period's share count.

### Actions Completed
1. **Root Cause Fixed (`src/api/routes/company.py`)**:
   - `shares_by_period` extraction previously matched `EarningsPerShareDiluted` (`"diluted"` + `"share"` in label) before `WeightedAverageNumberOfDilutedSharesOutstanding`, causing `AAPL` (`8.98` -> `8.98M`) and `SND` (`0.03` -> `30k`) to divide by wrong share counts.
   - Replaced with prioritized exact share-count concept matching (`CommonStockSharesOutstanding`, `EntityCommonStockSharesOutstanding`, `WeightedAverageNumberOfDilutedSharesOutstanding`, `WeightedAverageNumberOfSharesOutstandingBasic`), explicitly excluding `pershare` / `earningspershare` / `dividend` concepts, plus `FY YYYY` → `Q4 YYYY` backfill.
2. **Frontend Lookup Fixed (`frontend/src/components/CompanyDrawer.tsx`)**:
   - Updated `$/Share` lookup to use `shares_by_period[cleanPeriod]` for all annual and quarterly fiscal periods, reserving `latest_floating_shares` strictly for `TTM` (or missing fallback).
3. **Verification**:
   - Verified `AAPL` (`14.72B`–`16.86B` shares, `0` missing annual/quarterly) and `SND` (`39.05M`–`42.41M` shares, `0` missing annual/quarterly).
   - `cd frontend && npm run build`: **Passed** (`1.25s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `frontend/src/components/CompanyDrawer.tsx`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#8` (Estimated 13F Trade Price Range in Superinvestors) or `#6` (Non-Recurring CapEx Normalization).

---

## Session 11 (Part 7) - Cloud Run CI/CD + Google Auth Guide & Public GitHub Pages Showcase
- **Date**: 2026-12-02
- **Goal**: Author beginner-friendly Cloud Run auto-deploy + Google Sign-In guide, build a mobile-friendly Bloomberg-terminal GitHub Pages showcase (`docs/index.html`) with zoomable extracts, and add a standing update rule to `GEMINI.md`.

### Actions Completed
1. **Cloud Run Auto-Deploy & Google Sign-In Guide**:
   - Created `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md` (covering $300 GCP credits, $5 budget alert, zero-YAML GitHub → Cloud Run continuous deployment via Cloud Build, and free-tier Google Identity / Firebase Auth login integration).
   - Created `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md` explaining static vs split hosting.
2. **Public GitHub Pages Showcase (`docs/index.html`)**:
   - Built responsive dark Bloomberg-terminal showcase page with 4 interactive tap-to-zoom terminal extracts (Fundamental Screener, Multi-Horizon TRS/ROIC/FCFF, Redline 10-K/10-Q Diff, Superinvestors 13F), ready to publish from `/docs` on `main`.
3. **Governance (`GEMINI.md`)**:
   - Added standing rule requiring regular/milestone updates to `docs/index.html`.

### Files Touched
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md`, `docs/index.html`, `GEMINI.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Push `main` to GitHub (`git push origin main`), enable GitHub Pages (**Settings → Pages → `main` / `/docs`**), and connect Cloud Run using `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. Proceed to Issue `#8` or `#6` next.

---

## Session 12 - Issues `#16` & `#8`: Balance Sheet Order, FCFF (`CFO - CapEx`), TSR, TCE/Excess Cash & 13F Trade Price Range
- **Date**: 2026-12-06
- **Goal**: Review recent Firebase Auth & Cloud Run commits (`117eb36`, `84dcf7b`, `86130c1`), resolve GitHub Issue `#16`, document Excess Cash in `MethodologyView.tsx`, and implement Issue `#8` (Estimated 13F Trade Price Range).

### Actions Completed
1. **Issue `#16` (`Fixes and improvements`)**:
   - **Filings & `Item 1` Tables**: Confirmed `BBC` (`ETFis Series Trust I`) has `0` `10-K` filings (`BCC` has `15`); updated empty-filings wording in `CompanyDrawer.tsx` and merged standalone `$` / `%` table cells in `FilingContentRenderer.tsx`.
   - **Balance Sheet Ordering (`src/api/routes/company.py`)**: Added `_reorder_balance_sheet()` so **Liabilities** (Current + Long-Term Liabilities subcategories & synthesized subtotals) render before **Stockholders' Equity** (`BCC` verified).
   - **FCFF = `CFO - CapEx`**: Updated `_build_derived_fcff_report()`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md` (removing double subtraction of interest/taxes; `BCC` FY 2025 = `$12.72M`), and included SBC + Working Capital change context rows.
   - **TSR Formula (`src/engine/horizon_metrics.py`)**: Updated `_compute_trs_from_yfinance()` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning` using historical share counts and CF dividends.
   - **TCE & Excess Cash (`src/models/magic_formula.py`, `MethodologyView.tsx`, `docs/METHODOLOGY.md`)**: Updated TCE to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt`, and added the **Excess Cash (for TCE)** formula card to `MethodologyView.tsx`.
   - **`$/Share` Reference Row (`CompanyDrawer.tsx`)**: Added `Shares Outstanding (Period-End / Diluted)` row at top of `STATEMENTS`.
2. **Issue `#8` (`Add Estimated Trade Price Range to the Superinvestor Table`)**:
   - Added `_fetch_quarter_price_ranges()` in `src/api/routes/superinvestors.py` using batch `yfinance` daily Low–High over the 90-day 13F reporting period, with in-memory cache `_quarter_price_cache`.
   - Updated `src/api/schemas/superinvestors.py`, `frontend/src/types.ts`, and `frontend/src/components/SuperinvestorsView.tsx` with `EST. PRICE RANGE (MIN–MAX)` column, `(Est.)` tag, methodology disclaimer, and `Unavailable` fallback.
3. **Verification & GitHub**:
   - Closed GitHub issues `#16` and `#8`.
   - `cd frontend && npm run build`: **Passed** (`1.33s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped, 0 failed**.

### Files Touched
- `src/models/magic_formula.py`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/FilingContentRenderer.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/SuperinvestorsView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 12 (Part 2) - Cross-Superinvestor Stock Search & Per-Stock `SUPERINVESTORS (13F)` Drawer Tab
- **Date**: 2026-12-06
- **Goal**: Add cross-superinvestor stock search (by ticker or company name) in `SuperinvestorsView.tsx` and a per-stock `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx`.

### Actions Completed
1. **Backend (`src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`)**:
   - Added `GET /api/superinvestors/stock-search?q=...` (`search_stock_across_superinvestors`), loading uncached 13F portfolios in parallel via `ThreadPoolExecutor` and returning matching positions/trades with estimated reporting-quarter price ranges (`est_price_min`, `est_price_max`), QoQ activity, and methodology disclaimer.
2. **Frontend (`SuperinvestorsView.tsx`, `CompanyDrawer.tsx`, `types.ts`)**:
   - Added `FIND HOLDERS / TRADES` search bar in `SuperinvestorsView.tsx` that filters the left superinvestor roster to matching managers, displays a cross-manager results table, and jumps directly to the selected manager on click.
   - Added `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx` (cached per ticker in `tabCacheRef`) showing all tracked Superinvestors holding or trading the active stock along with shares, value, weight %, estimated quarterly price range, and SEC 13F link.
3. **Verification**:
   - Tested `/api/superinvestors/stock-search?q=AAPL` (4 matches: Joel Greenblatt `ADDED`, Warren Buffett / Tom Gayner / Li Lu `UNCHANGED`, `$280.70–$345.34`) and `BCC` (0 matches).
   - `cd frontend && npm run build`: **Passed** (`1.40s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 11 (Part 3) - Issue `#14`: Dynamic Magic Formula `RK` Ranking & Documentation
- **Date**: 2026-12-02
- **Goal**: Audit Fundamental Screener `RK` column against Greenblatt's Magic Formula (`Rank(ROC Rank + EY Rank)`), document as GitHub issue `#14`, resolve, update docs & `MethodologyView.tsx`, verify, and commit.

### Actions Completed
1. **GitHub Issue `#14`**: Created and closed issue `#14` documenting that `src/api/routes/screener.py` previously used static global CSV ranks and overwrote `item.rank` (`RK`) with sequential sort row index, and that `MethodologyView.tsx` omitted the ranking formula.
2. **Dynamic Magic Formula Ranking (`src/api/routes/screener.py`, `ScreenerTable.tsx`)**:
   - Recomputed `EY Rank` (descending) + `ROC Rank` (descending) → `magic_formula_rank` over the active filtered universe, and preserved `item.rank = item.magic_formula_rank` regardless of table sort column.
3. **Documentation (`MethodologyView.tsx`, `docs/METHODOLOGY.md`)**:
   - Added `Magic Formula Combined Rank (RK)` to Card 2 in `MethodologyView.tsx` and updated Section 2.4 in `docs/METHODOLOGY.md`.
4. **Verification**:
   - Added `test_screener_magic_formula_rank_preserved_across_sorts` in `tests/test_api.py`.
   - `cd frontend && npm run build`: **Passed** (`1.40s`).
   - `.venv/bin/pytest tests/ -q`: **34 passed, 6 skipped** (disconnected mode).

### Files Touched
- `src/api/routes/screener.py`, `tests/test_api.py`
- `frontend/src/components/ScreenerTable.tsx`, `frontend/src/components/MethodologyView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#2` (Derived FCFF section in `STATEMENTS`) or `#8` (Estimated 13F trade price range).

---

## Session 11 (Part 4) - Issues `#15`, `#2`, `#12`: Financials Scrollbar, Derived FCFF, TTM & Risk Disclosures
- **Date**: 2026-12-02
- **Goal**: Document and fix the missing Financials horizontal scrollbar (`#15`), implement the Derived FCFF section (`#2`), and implement TTM statement views, derived EBIT/CapEx, filing-sourced WACC, and Bank Debt/RSU risk disclosures (`#12`).

### Actions Completed
1. **GitHub Issue `#15` (Financials Horizontal Scrollbar)**:
   - Bounded `.scroll-visible` in `frontend/src/index.css` (`max-height: calc(100vh - 250px); overflow: auto; scrollbar-width: thin`) and made `thead` + `LINE ITEM` sticky in `CompanyDrawer.tsx` so the horizontal scrollbar stays pinned and visible.
2. **GitHub Issue `#2` (Derived FCFF Section in Financials)**:
   - Added `_build_derived_fcff_report()` in `src/api/routes/company.py` and `derived_fcff_annual` / `derived_fcff_quarterly` / `derived_fcff_ttm` in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Rendered as a distinct `CALCULATED // METHODOLOGY SEC. 4` block in `CompanyDrawer.tsx` with CFO, Interest, Effective Tax Rate (%), Tax Adj, CapEx, Derived FCFF, 5Y Avg, and Market Cap.
3. **GitHub Issue `#12` (TTM Views, Derived EBIT/CapEx, WACC & Risk Disclosures)**:
   - Added `_build_ttm_statement()` (Annual+TTM and Rolling 4Q TTM) and `[NORMAL | TTM]` toggle in `CompanyDrawer.tsx`.
   - Added `_ensure_derived_ebit_row()` and `_ensure_derived_capex_row()` tagging calculated rows `[DERIVED]`.
   - Added `_extract_filing_wacc_and_risks()` extracting filing WACC %, Bank Debt/Credit Facilities, and RSU disclosures from 10-K Item 7/8 footnotes.
4. **Verification & GitHub**:
   - Added `test_derived_fcff_and_ttm_statement_builders` in `tests/test_api.py`.
   - `cd frontend && npm run build`: **Passed** (`1.42s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped** (disconnected mode).
   - Closed GitHub issues `#15`, `#2`, and `#12`.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `tests/test_api.py`
- `frontend/src/index.css`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#8` (Estimated 13F Trade Price Range in Superinvestors) or `#6` (Non-Recurring CapEx Normalization).

---

## Session 11 (Part 7) - Cloud Run CI/CD + Google Auth Guide & Public GitHub Pages Showcase
- **Date**: 2026-12-02
- **Goal**: Author beginner-friendly Cloud Run auto-deploy + Google Sign-In guide, build a mobile-friendly Bloomberg-terminal GitHub Pages showcase (`docs/index.html`) with zoomable extracts, and add a standing update rule to `GEMINI.md`.

### Actions Completed
1. **Cloud Run Auto-Deploy & Google Sign-In Guide**:
   - Created `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md` (covering $300 GCP credits, $5 budget alert, zero-YAML GitHub → Cloud Run continuous deployment via Cloud Build, and free-tier Google Identity / Firebase Auth login integration).
   - Created `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md` explaining static vs split hosting.
2. **Public GitHub Pages Showcase (`docs/index.html`)**:
   - Built responsive dark Bloomberg-terminal showcase page with 4 interactive tap-to-zoom terminal extracts (Fundamental Screener, Multi-Horizon TRS/ROIC/FCFF, Redline 10-K/10-Q Diff, Superinvestors 13F), ready to publish from `/docs` on `main`.
3. **Governance (`GEMINI.md`)**:
   - Added standing rule requiring regular/milestone updates to `docs/index.html`.

### Files Touched
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md`, `docs/index.html`, `GEMINI.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Push `main` to GitHub (`git push origin main`), enable GitHub Pages (**Settings → Pages → `main` / `/docs`**), and connect Cloud Run using `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. Proceed to Issue `#8` or `#6` next.

---

## Session 12 - Issues `#16` & `#8`: Balance Sheet Order, FCFF (`CFO - CapEx`), TSR, TCE/Excess Cash & 13F Trade Price Range
- **Date**: 2026-12-06
- **Goal**: Review recent Firebase Auth & Cloud Run commits (`117eb36`, `84dcf7b`, `86130c1`), resolve GitHub Issue `#16`, document Excess Cash in `MethodologyView.tsx`, and implement Issue `#8` (Estimated 13F Trade Price Range).

### Actions Completed
1. **Issue `#16` (`Fixes and improvements`)**:
   - **Filings & `Item 1` Tables**: Confirmed `BBC` (`ETFis Series Trust I`) has `0` `10-K` filings (`BCC` has `15`); updated empty-filings wording in `CompanyDrawer.tsx` and merged standalone `$` / `%` table cells in `FilingContentRenderer.tsx`.
   - **Balance Sheet Ordering (`src/api/routes/company.py`)**: Added `_reorder_balance_sheet()` so **Liabilities** (Current + Long-Term Liabilities subcategories & synthesized subtotals) render before **Stockholders' Equity** (`BCC` verified).
   - **FCFF = `CFO - CapEx`**: Updated `_build_derived_fcff_report()`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md` (removing double subtraction of interest/taxes; `BCC` FY 2025 = `$12.72M`), and included SBC + Working Capital change context rows.
   - **TSR Formula (`src/engine/horizon_metrics.py`)**: Updated `_compute_trs_from_yfinance()` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning` using historical share counts and CF dividends.
   - **TCE & Excess Cash (`src/models/magic_formula.py`, `MethodologyView.tsx`, `docs/METHODOLOGY.md`)**: Updated TCE to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt`, and added the **Excess Cash (for TCE)** formula card to `MethodologyView.tsx`.
   - **`$/Share` Reference Row (`CompanyDrawer.tsx`)**: Added `Shares Outstanding (Period-End / Diluted)` row at top of `STATEMENTS`.
2. **Issue `#8` (`Add Estimated Trade Price Range to the Superinvestor Table`)**:
   - Added `_fetch_quarter_price_ranges()` in `src/api/routes/superinvestors.py` using batch `yfinance` daily Low–High over the 90-day 13F reporting period, with in-memory cache `_quarter_price_cache`.
   - Updated `src/api/schemas/superinvestors.py`, `frontend/src/types.ts`, and `frontend/src/components/SuperinvestorsView.tsx` with `EST. PRICE RANGE (MIN–MAX)` column, `(Est.)` tag, methodology disclaimer, and `Unavailable` fallback.
3. **Verification & GitHub**:
   - Closed GitHub issues `#16` and `#8`.
   - `cd frontend && npm run build`: **Passed** (`1.33s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped, 0 failed**.

### Files Touched
- `src/models/magic_formula.py`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/FilingContentRenderer.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/SuperinvestorsView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 12 (Part 2) - Cross-Superinvestor Stock Search & Per-Stock `SUPERINVESTORS (13F)` Drawer Tab
- **Date**: 2026-12-06
- **Goal**: Add cross-superinvestor stock search (by ticker or company name) in `SuperinvestorsView.tsx` and a per-stock `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx`.

### Actions Completed
1. **Backend (`src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`)**:
   - Added `GET /api/superinvestors/stock-search?q=...` (`search_stock_across_superinvestors`), loading uncached 13F portfolios in parallel via `ThreadPoolExecutor` and returning matching positions/trades with estimated reporting-quarter price ranges (`est_price_min`, `est_price_max`), QoQ activity, and methodology disclaimer.
2. **Frontend (`SuperinvestorsView.tsx`, `CompanyDrawer.tsx`, `types.ts`)**:
   - Added `FIND HOLDERS / TRADES` search bar in `SuperinvestorsView.tsx` that filters the left superinvestor roster to matching managers, displays a cross-manager results table, and jumps directly to the selected manager on click.
   - Added `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx` (cached per ticker in `tabCacheRef`) showing all tracked Superinvestors holding or trading the active stock along with shares, value, weight %, estimated quarterly price range, and SEC 13F link.
3. **Verification**:
   - Tested `/api/superinvestors/stock-search?q=AAPL` (4 matches: Joel Greenblatt `ADDED`, Warren Buffett / Tom Gayner / Li Lu `UNCHANGED`, `$280.70–$345.34`) and `BCC` (0 matches).
   - `cd frontend && npm run build`: **Passed** (`1.40s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 11 (Part 6) - Per-Period Share Count Fix for `$/Share` Statements
- **Date**: 2026-12-02
- **Goal**: Verify and fix `$/Share` calculations in `FINANCIALS (MULTI-YEAR)` so every annual and quarterly period divides by that exact fiscal period's share count.

### Actions Completed
1. **Root Cause Fixed (`src/api/routes/company.py`)**:
   - `shares_by_period` extraction previously matched `EarningsPerShareDiluted` (`"diluted"` + `"share"` in label) before `WeightedAverageNumberOfDilutedSharesOutstanding`, causing `AAPL` (`8.98` -> `8.98M`) and `SND` (`0.03` -> `30k`) to divide by wrong share counts.
   - Replaced with prioritized exact share-count concept matching (`CommonStockSharesOutstanding`, `EntityCommonStockSharesOutstanding`, `WeightedAverageNumberOfDilutedSharesOutstanding`, `WeightedAverageNumberOfSharesOutstandingBasic`), explicitly excluding `pershare` / `earningspershare` / `dividend` concepts, plus `FY YYYY` → `Q4 YYYY` backfill.
2. **Frontend Lookup Fixed (`frontend/src/components/CompanyDrawer.tsx`)**:
   - Updated `$/Share` lookup to use `shares_by_period[cleanPeriod]` for all annual and quarterly fiscal periods, reserving `latest_floating_shares` strictly for `TTM` (or missing fallback).
3. **Verification**:
   - Verified `AAPL` (`14.72B`–`16.86B` shares, `0` missing annual/quarterly) and `SND` (`39.05M`–`42.41M` shares, `0` missing annual/quarterly).
   - `cd frontend && npm run build`: **Passed** (`1.25s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `frontend/src/components/CompanyDrawer.tsx`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#8` (Estimated 13F Trade Price Range in Superinvestors) or `#6` (Non-Recurring CapEx Normalization).

---

## Session 11 (Part 7) - Cloud Run CI/CD + Google Auth Guide & Public GitHub Pages Showcase
- **Date**: 2026-12-02
- **Goal**: Author beginner-friendly Cloud Run auto-deploy + Google Sign-In guide, build a mobile-friendly Bloomberg-terminal GitHub Pages showcase (`docs/index.html`) with zoomable extracts, and add a standing update rule to `GEMINI.md`.

### Actions Completed
1. **Cloud Run Auto-Deploy & Google Sign-In Guide**:
   - Created `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md` (covering $300 GCP credits, $5 budget alert, zero-YAML GitHub → Cloud Run continuous deployment via Cloud Build, and free-tier Google Identity / Firebase Auth login integration).
   - Created `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md` explaining static vs split hosting.
2. **Public GitHub Pages Showcase (`docs/index.html`)**:
   - Built responsive dark Bloomberg-terminal showcase page with 4 interactive tap-to-zoom terminal extracts (Fundamental Screener, Multi-Horizon TRS/ROIC/FCFF, Redline 10-K/10-Q Diff, Superinvestors 13F), ready to publish from `/docs` on `main`.
3. **Governance (`GEMINI.md`)**:
   - Added standing rule requiring regular/milestone updates to `docs/index.html`.

### Files Touched
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md`, `docs/index.html`, `GEMINI.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Push `main` to GitHub (`git push origin main`), enable GitHub Pages (**Settings → Pages → `main` / `/docs`**), and connect Cloud Run using `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. Proceed to Issue `#8` or `#6` next.

---

## Session 12 - Issues `#16` & `#8`: Balance Sheet Order, FCFF (`CFO - CapEx`), TSR, TCE/Excess Cash & 13F Trade Price Range
- **Date**: 2026-12-06
- **Goal**: Review recent Firebase Auth & Cloud Run commits (`117eb36`, `84dcf7b`, `86130c1`), resolve GitHub Issue `#16`, document Excess Cash in `MethodologyView.tsx`, and implement Issue `#8` (Estimated 13F Trade Price Range).

### Actions Completed
1. **Issue `#16` (`Fixes and improvements`)**:
   - **Filings & `Item 1` Tables**: Confirmed `BBC` (`ETFis Series Trust I`) has `0` `10-K` filings (`BCC` has `15`); updated empty-filings wording in `CompanyDrawer.tsx` and merged standalone `$` / `%` table cells in `FilingContentRenderer.tsx`.
   - **Balance Sheet Ordering (`src/api/routes/company.py`)**: Added `_reorder_balance_sheet()` so **Liabilities** (Current + Long-Term Liabilities subcategories & synthesized subtotals) render before **Stockholders' Equity** (`BCC` verified).
   - **FCFF = `CFO - CapEx`**: Updated `_build_derived_fcff_report()`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md` (removing double subtraction of interest/taxes; `BCC` FY 2025 = `$12.72M`), and included SBC + Working Capital change context rows.
   - **TSR Formula (`src/engine/horizon_metrics.py`)**: Updated `_compute_trs_from_yfinance()` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning` using historical share counts and CF dividends.
   - **TCE & Excess Cash (`src/models/magic_formula.py`, `MethodologyView.tsx`, `docs/METHODOLOGY.md`)**: Updated TCE to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt`, and added the **Excess Cash (for TCE)** formula card to `MethodologyView.tsx`.
   - **`$/Share` Reference Row (`CompanyDrawer.tsx`)**: Added `Shares Outstanding (Period-End / Diluted)` row at top of `STATEMENTS`.
2. **Issue `#8` (`Add Estimated Trade Price Range to the Superinvestor Table`)**:
   - Added `_fetch_quarter_price_ranges()` in `src/api/routes/superinvestors.py` using batch `yfinance` daily Low–High over the 90-day 13F reporting period, with in-memory cache `_quarter_price_cache`.
   - Updated `src/api/schemas/superinvestors.py`, `frontend/src/types.ts`, and `frontend/src/components/SuperinvestorsView.tsx` with `EST. PRICE RANGE (MIN–MAX)` column, `(Est.)` tag, methodology disclaimer, and `Unavailable` fallback.
3. **Verification & GitHub**:
   - Closed GitHub issues `#16` and `#8`.
   - `cd frontend && npm run build`: **Passed** (`1.33s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped, 0 failed**.

### Files Touched
- `src/models/magic_formula.py`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/FilingContentRenderer.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/SuperinvestorsView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 12 (Part 2) - Cross-Superinvestor Stock Search & Per-Stock `SUPERINVESTORS (13F)` Drawer Tab
- **Date**: 2026-12-06
- **Goal**: Add cross-superinvestor stock search (by ticker or company name) in `SuperinvestorsView.tsx` and a per-stock `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx`.

### Actions Completed
1. **Backend (`src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`)**:
   - Added `GET /api/superinvestors/stock-search?q=...` (`search_stock_across_superinvestors`), loading uncached 13F portfolios in parallel via `ThreadPoolExecutor` and returning matching positions/trades with estimated reporting-quarter price ranges (`est_price_min`, `est_price_max`), QoQ activity, and methodology disclaimer.
2. **Frontend (`SuperinvestorsView.tsx`, `CompanyDrawer.tsx`, `types.ts`)**:
   - Added `FIND HOLDERS / TRADES` search bar in `SuperinvestorsView.tsx` that filters the left superinvestor roster to matching managers, displays a cross-manager results table, and jumps directly to the selected manager on click.
   - Added `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx` (cached per ticker in `tabCacheRef`) showing all tracked Superinvestors holding or trading the active stock along with shares, value, weight %, estimated quarterly price range, and SEC 13F link.
3. **Verification**:
   - Tested `/api/superinvestors/stock-search?q=AAPL` (4 matches: Joel Greenblatt `ADDED`, Warren Buffett / Tom Gayner / Li Lu `UNCHANGED`, `$280.70–$345.34`) and `BCC` (0 matches).
   - `cd frontend && npm run build`: **Passed** (`1.40s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 11 (Part 5) - Financials Polish: Cash-Flow-Only Derived FCFF, Rolling 5Y FCFF Avg & Always-Visible Scrollbar
- **Date**: 2026-12-02
- **Goal**: Restrict the Derived FCFF table to the `CASH FLOW` sub-tab, sanitize 10-K footnote disclosure formatting, pin an always-visible horizontal scrollbar (`overflow-x: scroll; max-height: 46vh`) for long statements like `SND`, and compute rolling 5-year FCFF averages across every eligible period.

### Actions Completed
1. **Cash-Flow-Only Derived FCFF & Footnote Sanitization**:
   - Restricted `currentDerivedFcff` rendering in `frontend/src/components/CompanyDrawer.tsx` to `activeStatementTab === 'CF'`.
   - Stripped stray Markdown/table pipe characters (`[*_`#|>]+`) from Bank Debt and RSU excerpts in `_extract_filing_wacc_and_risks()` (`src/api/routes/company.py`).
2. **Always-Visible Horizontal Scrollbar**:
   - Updated `.scroll-visible` in `frontend/src/index.css` to `overflow-x: scroll; overflow-y: auto; max-height: 46vh` so the horizontal scrollbar remains pinned inside the viewport even on tall Cash Flow statements (`SND`).
3. **Rolling 5-Year FCFF Average Across All Eligible Periods**:
   - Updated `_build_derived_fcff_report()` in `src/api/routes/company.py` to compute the trailing 5-year arithmetic mean (or 20-quarter annualized mean for Quarterly) for every column that has 5 full trailing years (`SND`: `FY 2025`–`FY 2022` populated, `FY 2021`–`FY 2016` = `None`).
4. **Verification**:
   - `cd frontend && npm run build`: **Passed** (`1.19s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped** (disconnected mode).

### Files Touched
- `src/api/routes/company.py`, `tests/test_api.py`, `frontend/src/index.css`, `frontend/src/components/CompanyDrawer.tsx`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#8` (Estimated 13F Trade Price Range in Superinvestors) or `#6` (Non-Recurring CapEx Normalization).

---

## Session 11 (Part 7) - Cloud Run CI/CD + Google Auth Guide & Public GitHub Pages Showcase
- **Date**: 2026-12-02
- **Goal**: Author beginner-friendly Cloud Run auto-deploy + Google Sign-In guide, build a mobile-friendly Bloomberg-terminal GitHub Pages showcase (`docs/index.html`) with zoomable extracts, and add a standing update rule to `GEMINI.md`.

### Actions Completed
1. **Cloud Run Auto-Deploy & Google Sign-In Guide**:
   - Created `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md` (covering $300 GCP credits, $5 budget alert, zero-YAML GitHub → Cloud Run continuous deployment via Cloud Build, and free-tier Google Identity / Firebase Auth login integration).
   - Created `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md` explaining static vs split hosting.
2. **Public GitHub Pages Showcase (`docs/index.html`)**:
   - Built responsive dark Bloomberg-terminal showcase page with 4 interactive tap-to-zoom terminal extracts (Fundamental Screener, Multi-Horizon TRS/ROIC/FCFF, Redline 10-K/10-Q Diff, Superinvestors 13F), ready to publish from `/docs` on `main`.
3. **Governance (`GEMINI.md`)**:
   - Added standing rule requiring regular/milestone updates to `docs/index.html`.

### Files Touched
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md`, `docs/index.html`, `GEMINI.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Push `main` to GitHub (`git push origin main`), enable GitHub Pages (**Settings → Pages → `main` / `/docs`**), and connect Cloud Run using `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. Proceed to Issue `#8` or `#6` next.

---

## Session 12 - Issues `#16` & `#8`: Balance Sheet Order, FCFF (`CFO - CapEx`), TSR, TCE/Excess Cash & 13F Trade Price Range
- **Date**: 2026-12-06
- **Goal**: Review recent Firebase Auth & Cloud Run commits (`117eb36`, `84dcf7b`, `86130c1`), resolve GitHub Issue `#16`, document Excess Cash in `MethodologyView.tsx`, and implement Issue `#8` (Estimated 13F Trade Price Range).

### Actions Completed
1. **Issue `#16` (`Fixes and improvements`)**:
   - **Filings & `Item 1` Tables**: Confirmed `BBC` (`ETFis Series Trust I`) has `0` `10-K` filings (`BCC` has `15`); updated empty-filings wording in `CompanyDrawer.tsx` and merged standalone `$` / `%` table cells in `FilingContentRenderer.tsx`.
   - **Balance Sheet Ordering (`src/api/routes/company.py`)**: Added `_reorder_balance_sheet()` so **Liabilities** (Current + Long-Term Liabilities subcategories & synthesized subtotals) render before **Stockholders' Equity** (`BCC` verified).
   - **FCFF = `CFO - CapEx`**: Updated `_build_derived_fcff_report()`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md` (removing double subtraction of interest/taxes; `BCC` FY 2025 = `$12.72M`), and included SBC + Working Capital change context rows.
   - **TSR Formula (`src/engine/horizon_metrics.py`)**: Updated `_compute_trs_from_yfinance()` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning` using historical share counts and CF dividends.
   - **TCE & Excess Cash (`src/models/magic_formula.py`, `MethodologyView.tsx`, `docs/METHODOLOGY.md`)**: Updated TCE to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt`, and added the **Excess Cash (for TCE)** formula card to `MethodologyView.tsx`.
   - **`$/Share` Reference Row (`CompanyDrawer.tsx`)**: Added `Shares Outstanding (Period-End / Diluted)` row at top of `STATEMENTS`.
2. **Issue `#8` (`Add Estimated Trade Price Range to the Superinvestor Table`)**:
   - Added `_fetch_quarter_price_ranges()` in `src/api/routes/superinvestors.py` using batch `yfinance` daily Low–High over the 90-day 13F reporting period, with in-memory cache `_quarter_price_cache`.
   - Updated `src/api/schemas/superinvestors.py`, `frontend/src/types.ts`, and `frontend/src/components/SuperinvestorsView.tsx` with `EST. PRICE RANGE (MIN–MAX)` column, `(Est.)` tag, methodology disclaimer, and `Unavailable` fallback.
3. **Verification & GitHub**:
   - Closed GitHub issues `#16` and `#8`.
   - `cd frontend && npm run build`: **Passed** (`1.33s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped, 0 failed**.

### Files Touched
- `src/models/magic_formula.py`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/FilingContentRenderer.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/SuperinvestorsView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 12 (Part 2) - Cross-Superinvestor Stock Search & Per-Stock `SUPERINVESTORS (13F)` Drawer Tab
- **Date**: 2026-12-06
- **Goal**: Add cross-superinvestor stock search (by ticker or company name) in `SuperinvestorsView.tsx` and a per-stock `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx`.

### Actions Completed
1. **Backend (`src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`)**:
   - Added `GET /api/superinvestors/stock-search?q=...` (`search_stock_across_superinvestors`), loading uncached 13F portfolios in parallel via `ThreadPoolExecutor` and returning matching positions/trades with estimated reporting-quarter price ranges (`est_price_min`, `est_price_max`), QoQ activity, and methodology disclaimer.
2. **Frontend (`SuperinvestorsView.tsx`, `CompanyDrawer.tsx`, `types.ts`)**:
   - Added `FIND HOLDERS / TRADES` search bar in `SuperinvestorsView.tsx` that filters the left superinvestor roster to matching managers, displays a cross-manager results table, and jumps directly to the selected manager on click.
   - Added `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx` (cached per ticker in `tabCacheRef`) showing all tracked Superinvestors holding or trading the active stock along with shares, value, weight %, estimated quarterly price range, and SEC 13F link.
3. **Verification**:
   - Tested `/api/superinvestors/stock-search?q=AAPL` (4 matches: Joel Greenblatt `ADDED`, Warren Buffett / Tom Gayner / Li Lu `UNCHANGED`, `$280.70–$345.34`) and `BCC` (0 matches).
   - `cd frontend && npm run build`: **Passed** (`1.40s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 11 (Part 6) - Per-Period Share Count Fix for `$/Share` Statements
- **Date**: 2026-12-02
- **Goal**: Verify and fix `$/Share` calculations in `FINANCIALS (MULTI-YEAR)` so every annual and quarterly period divides by that exact fiscal period's share count.

### Actions Completed
1. **Root Cause Fixed (`src/api/routes/company.py`)**:
   - `shares_by_period` extraction previously matched `EarningsPerShareDiluted` (`"diluted"` + `"share"` in label) before `WeightedAverageNumberOfDilutedSharesOutstanding`, causing `AAPL` (`8.98` -> `8.98M`) and `SND` (`0.03` -> `30k`) to divide by wrong share counts.
   - Replaced with prioritized exact share-count concept matching (`CommonStockSharesOutstanding`, `EntityCommonStockSharesOutstanding`, `WeightedAverageNumberOfDilutedSharesOutstanding`, `WeightedAverageNumberOfSharesOutstandingBasic`), explicitly excluding `pershare` / `earningspershare` / `dividend` concepts, plus `FY YYYY` → `Q4 YYYY` backfill.
2. **Frontend Lookup Fixed (`frontend/src/components/CompanyDrawer.tsx`)**:
   - Updated `$/Share` lookup to use `shares_by_period[cleanPeriod]` for all annual and quarterly fiscal periods, reserving `latest_floating_shares` strictly for `TTM` (or missing fallback).
3. **Verification**:
   - Verified `AAPL` (`14.72B`–`16.86B` shares, `0` missing annual/quarterly) and `SND` (`39.05M`–`42.41M` shares, `0` missing annual/quarterly).
   - `cd frontend && npm run build`: **Passed** (`1.25s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `frontend/src/components/CompanyDrawer.tsx`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to Issue `#8` (Estimated 13F Trade Price Range in Superinvestors) or `#6` (Non-Recurring CapEx Normalization).

---

## Session 11 (Part 7) - Cloud Run CI/CD + Google Auth Guide & Public GitHub Pages Showcase
- **Date**: 2026-12-02
- **Goal**: Author beginner-friendly Cloud Run auto-deploy + Google Sign-In guide, build a mobile-friendly Bloomberg-terminal GitHub Pages showcase (`docs/index.html`) with zoomable extracts, and add a standing update rule to `GEMINI.md`.

### Actions Completed
1. **Cloud Run Auto-Deploy & Google Sign-In Guide**:
   - Created `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md` (covering $300 GCP credits, $5 budget alert, zero-YAML GitHub → Cloud Run continuous deployment via Cloud Build, and free-tier Google Identity / Firebase Auth login integration).
   - Created `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md` explaining static vs split hosting.
2. **Public GitHub Pages Showcase (`docs/index.html`)**:
   - Built responsive dark Bloomberg-terminal showcase page with 4 interactive tap-to-zoom terminal extracts (Fundamental Screener, Multi-Horizon TRS/ROIC/FCFF, Redline 10-K/10-Q Diff, Superinvestors 13F), ready to publish from `/docs` on `main`.
3. **Governance (`GEMINI.md`)**:
   - Added standing rule requiring regular/milestone updates to `docs/index.html`.

### Files Touched
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/GITHUB_PAGES_DEPLOYMENT_GUIDE.md`, `docs/index.html`, `GEMINI.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Push `main` to GitHub (`git push origin main`), enable GitHub Pages (**Settings → Pages → `main` / `/docs`**), and connect Cloud Run using `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`. Proceed to Issue `#8` or `#6` next.

---

## Session 12 - Issues `#16` & `#8`: Balance Sheet Order, FCFF (`CFO - CapEx`), TSR, TCE/Excess Cash & 13F Trade Price Range
- **Date**: 2026-12-06
- **Goal**: Review recent Firebase Auth & Cloud Run commits (`117eb36`, `84dcf7b`, `86130c1`), resolve GitHub Issue `#16`, document Excess Cash in `MethodologyView.tsx`, and implement Issue `#8` (Estimated 13F Trade Price Range).

### Actions Completed
1. **Issue `#16` (`Fixes and improvements`)**:
   - **Filings & `Item 1` Tables**: Confirmed `BBC` (`ETFis Series Trust I`) has `0` `10-K` filings (`BCC` has `15`); updated empty-filings wording in `CompanyDrawer.tsx` and merged standalone `$` / `%` table cells in `FilingContentRenderer.tsx`.
   - **Balance Sheet Ordering (`src/api/routes/company.py`)**: Added `_reorder_balance_sheet()` so **Liabilities** (Current + Long-Term Liabilities subcategories & synthesized subtotals) render before **Stockholders' Equity** (`BCC` verified).
   - **FCFF = `CFO - CapEx`**: Updated `_build_derived_fcff_report()`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `MethodologyView.tsx`, and `docs/METHODOLOGY.md` (removing double subtraction of interest/taxes; `BCC` FY 2025 = `$12.72M`), and included SBC + Working Capital change context rows.
   - **TSR Formula (`src/engine/horizon_metrics.py`)**: Updated `_compute_trs_from_yfinance()` to `(Market Cap End - Market Cap Beginning + Total Dividends Issued) / Market Cap Beginning` using historical share counts and CF dividends.
   - **TCE & Excess Cash (`src/models/magic_formula.py`, `MethodologyView.tsx`, `docs/METHODOLOGY.md`)**: Updated TCE to `Total Assets - Intangibles - Excess Cash - Current Liabilities + Short-Term Debt`, and added the **Excess Cash (for TCE)** formula card to `MethodologyView.tsx`.
   - **`$/Share` Reference Row (`CompanyDrawer.tsx`)**: Added `Shares Outstanding (Period-End / Diluted)` row at top of `STATEMENTS`.
2. **Issue `#8` (`Add Estimated Trade Price Range to the Superinvestor Table`)**:
   - Added `_fetch_quarter_price_ranges()` in `src/api/routes/superinvestors.py` using batch `yfinance` daily Low–High over the 90-day 13F reporting period, with in-memory cache `_quarter_price_cache`.
   - Updated `src/api/schemas/superinvestors.py`, `frontend/src/types.ts`, and `frontend/src/components/SuperinvestorsView.tsx` with `EST. PRICE RANGE (MIN–MAX)` column, `(Est.)` tag, methodology disclaimer, and `Unavailable` fallback.
3. **Verification & GitHub**:
   - Closed GitHub issues `#16` and `#8`.
   - `cd frontend && npm run build`: **Passed** (`1.33s`).
   - `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped, 0 failed**.

### Files Touched
- `src/models/magic_formula.py`, `src/engine/horizon_metrics.py`, `src/api/routes/screener.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/FilingContentRenderer.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/SuperinvestorsView.tsx`
- `docs/METHODOLOGY.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 12 (Part 2) - Cross-Superinvestor Stock Search & Per-Stock `SUPERINVESTORS (13F)` Drawer Tab
- **Date**: 2026-12-06
- **Goal**: Add cross-superinvestor stock search (by ticker or company name) in `SuperinvestorsView.tsx` and a per-stock `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx`.

### Actions Completed
1. **Backend (`src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`)**:
   - Added `GET /api/superinvestors/stock-search?q=...` (`search_stock_across_superinvestors`), loading uncached 13F portfolios in parallel via `ThreadPoolExecutor` and returning matching positions/trades with estimated reporting-quarter price ranges (`est_price_min`, `est_price_max`), QoQ activity, and methodology disclaimer.
2. **Frontend (`SuperinvestorsView.tsx`, `CompanyDrawer.tsx`, `types.ts`)**:
   - Added `FIND HOLDERS / TRADES` search bar in `SuperinvestorsView.tsx` that filters the left superinvestor roster to matching managers, displays a cross-manager results table, and jumps directly to the selected manager on click.
   - Added `SUPERINVESTORS (13F)` tab in `CompanyDrawer.tsx` (cached per ticker in `tabCacheRef`) showing all tracked Superinvestors holding or trading the active stock along with shares, value, weight %, estimated quarterly price range, and SEC 13F link.
3. **Verification**:
   - Tested `/api/superinvestors/stock-search?q=AAPL` (4 matches: Joel Greenblatt `ADDED`, Warren Buffett / Tom Gayner / Li Lu `UNCHANGED`, `$280.70–$345.34`) and `BCC` (0 matches).
   - `cd frontend && npm run build`: **Passed** (`1.40s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/superinvestors.py`, `src/api/schemas/superinvestors.py`
- `frontend/src/types.ts`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#7`** (`Filing critical matter`: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman dual-role), followed by **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 - Issues `#17` (Fixed) & `#7` (Implemented, Reopened for CAM/Debt Box Polish)
- **Date**: 2026-12-07
- **Goal**: Resolve GitHub Issue `#17` (`CompanyDrawer` Superinvestor tab infinite loading) and implement Issue `#7` (Filing Critical Matters: Debt & Leverage Profile, Critical Audit Matters, CEO/Chairman Roles).

### Actions Completed
1. **Issue `#17` (`CompanyDrawer` Superinvestor Tab Stuck Loading — Closed)**:
   - Fixed `useEffect` cleanup race in `frontend/src/components/CompanyDrawer.tsx` (removed `isStockSuperinvestorsLoading` from dependency array, switched to `AbortController`, reset loading state on ticker change).
   - Verified `IRWD` (0 matches), `NVR` (2 matches), and `AMR` (2 matches); closed GitHub Issue `#17`.
2. **Issue `#7` (`Filing Critical Matters` — Implemented, Reopened for Follow-up Polish)**:
   - Added `GET /api/company/{ticker}/critical-matters` in `src/api/routes/company.py` + schemas (`DebtProfileSummary`, `CriticalAuditMatterItem`, `GovernanceLeadershipSummary`, `CriticalMattersResponse`) in `src/api/schemas/company.py` & `frontend/src/types.ts`.
   - Added 3 collapsible sub-panels (`FILING CRITICAL MATTERS // DEBT PROFILE, CAMs & CEO/CHAIRMAN ROLES`) inside `SEC FILING READER` in `CompanyDrawer.tsx`.
   - Verified on `AAPL` and `BCC` (`LT Debt = $492.43M`, `Total Liabilities = $1.36B`), `npm run build` (`1.44s`), and `pytest` (`35 passed, 6 skipped`).
   - Reopened Issue `#7` per live `BCC` testing: CAM parser currently shows only intro paragraph instead of full CAM items, and Debt/Covenants boxes need larger/scrollable layout.
3. **New Issue Created**:
   - Created GitHub enhancement issue for interactive Full-Text Filing Search hits in `SEC Filing Reader` (clicking a hit jumps to that section and highlights/scrolls to the match).

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`
- `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`
- `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
1. Finish Issue **`#7`** polish (full CAM item extraction on `BCC`, scrollable/larger Debt & Covenants panels).
2. Implement interactive Full-Text Filing Search jump-to-section, then proceed to Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`).

---

## Session 13 (Part 2) - Issues `#7` (CAM/Debt Polish) & `#18` (Interactive Full-Text Search Jump)
- **Date**: 2026-12-07
- **Goal**: Complete GitHub Issue `#7` follow-up polish (full CAM items & scrollable/enlarged Debt & Covenants UI) and implement GitHub Issue `#18` (interactive Full-Text Search jump-to-section).

### Actions Completed
1. **Issue `#7` Completed & Closed**:
   - Updated Item 8 CAM parser in `src/api/routes/company.py` to strip boilerplate intro & `Table of Contents`, trim at `/s/` auditor signature, and handle KPMG-style `"primary procedures we performed to address"` phrasing (verified on `BCC`: extracts full EWP rebates matter + KPMG audit response).
   - Enlarged and labeled `DEBT & CREDIT FACILITIES (10-K NOTES):` (`max-h-40`), `COVENANTS & MATURITIES:` (`max-h-48`), and `CRITICAL AUDIT MATTERS` (`max-h-80`) in `CompanyDrawer.tsx`.
2. **Issue `#18` Completed & Closed**:
   - Added `section_id` to `FilingSearchHit` (`src/api/schemas/company.py`, `frontend/src/types.ts`, `src/api/routes/company.py`).
   - Made Full-Text Search hits in `CompanyDrawer.tsx` clickable `JUMP →` buttons that select the target section, apply `filingSearch` highlighting, and auto-scroll the reading pane to the first `<mark>` match.
3. **Verification**:
   - `BCC` CAMs (`1` full item + KPMG response) and `search-filing` (`7` hits, `section_id: Item 8`).
   - `cd frontend && npm run build`: **Passed** (`1.75s`); `.venv/bin/pytest tests/ -q`: **35 passed, 6 skipped**.

### Files Touched
- `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Proceed to GitHub Issue **`#6`** (`Normalize Non-Recurring Items and Adjusted Capex`), followed by **`#13`** (Separate Greenwald EPV/Reproduction model).

---

## Session 14 - Cloud Run CSV Upload / Screener Refresh Diagnosis
- **Date**: 2026-12-13
- **Goal**: Diagnose why the uploaded Excel UTF-8 `company_data.csv` reports 1,800 rows in Cloud Run health but produces no visible screener tickers; verify the current parser changes and update Part 2B.

### Findings & Actions
1. **Production diagnosis**:
   - `/health/storage` reported `cache_exists: true`, `cached_tickers_count: 1800`, and `cache_size_kb: 4392.5`. This endpoint counts DataFrame rows; it does not validate the ticker and market-cap columns used by the screener.
   - Live `/api/screener/results?limit=5` returned `source: "cache"` with `total_count: 0`. With `min_market_cap=0&exclude_financials=false`, it returned rows containing `"ticker": "UNKNOWN"` and zero-valued fields, confirming the deployed revision does not normalize the Excel-exported headers.
   - Local `output/company_data.csv` is 4,497,935 bytes, UTF-8 with BOM, and has 1,800 distinct values in `Ticker`. Its Excel headers include whitespace-padded `Market Cap MUSD`, `Earnings Yield (%)`, and `Return On Capital (%)`; it has no `sic_code`.
   - The latest commit (`5dff82c`) does not change `src/engine/screener.py`. The working-tree parser change is in `src/api/routes/screener.py`; its Excel mapping works locally, but the default financial filter previously discarded every row because missing SIC codes are classified as invalid.
2. **Local fix and documentation**:
   - Preserved the existing `src/api/routes/screener.py` parser work and changed the API filter to exclude financials only when an SIC code is present, allowing the supplied CSV rows to be displayed.
   - Added `test_screener_parses_excel_csv_without_sic_code` to verify BOM/whitespace headers, ticker/company mapping, market-cap conversion, and the default filter.
   - Updated Part 2B to distinguish health row counts from valid screener results and to require verification of `/api/screener/results` before refreshing the browser.
3. **Verification**:
   - Local screener probe using the actual CSV: `source=cache`, `total=1800`, first rows include `NVR`, `PHM`, and `ABUS` with parsed market caps.
   - `.venv/bin/pytest tests/ -q`: **42 passed**.
   - `cd frontend && npm run build`: **Passed**.
   - Cloud Run was not modified; deploy the parser update and verify the live API response before relying on the uploaded file. A hard refresh alone cannot correct a malformed API response.

### Files Touched
- `src/api/routes/screener.py`
- `tests/test_api.py`
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`
- `docs/PLAN.md`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Deploy the screener parser changes to Cloud Run, then confirm `/api/screener/results?limit=5` returns real ticker symbols and a positive `total_count`; hard-refresh the web app only afterward if needed.

---

## Session 15 - Screener SIC Code Ingestion
- **Date**: 2026-12-13
- **Goal**: Ensure the updated `company_data.csv` SIC column is normalized and used by the screener's financial-company filter; update the Cloud Run CSV instructions.

### Findings & Actions
1. **CSV and production state**:
   - Local `output/company_data.csv` has an exact `sic_code` header and 1,800 populated numeric codes; no rows currently have SIC 6000-6999.
   - The local screener returns 1,800 rows with financial exclusion enabled and disabled, consistent with the current CSV containing no financial SIC codes.
   - Live `/health/storage` still reports 1,800 rows and 4392.5 KB, while the updated local file is 4,419,169 bytes (~4315.6 KB). Live `/api/screener/results?limit=5` still returns zero rows, so the new CSV is not yet visible in the bucket and the parser update is not deployed.
2. **Parser and test**:
   - Normalized comma/whitespace-formatted `sic_code` values to integers before the existing SIC 6000-6999 filter runs.
   - Added regression coverage proving a financial SIC is omitted by default and included with `exclude_financials=false`; retained coverage for CSVs without an SIC column.
   - Updated Part 2B to require a populated `sic_code` column, deployment of the parser, upload of the updated CSV, and validation of returned SIC values.
3. **Verification**:
   - Local actual-CSV probe: 1,800 results and numeric SIC values in returned items.
   - `.venv/bin/pytest tests/ -q`: **43 passed**.
   - `cd frontend && npm run build`: **Passed**.
   - Cloud Run was not modified; upload and deployment remain pending.

### Files Touched
- `src/api/routes/screener.py`
- `tests/test_api.py`
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`
- `docs/PLAN.md`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Deploy the parser update, upload the local `company_data.csv` with `sic_code` to the bucket root, then verify the live health file size and screener results including SIC values.

---

## Session 16 - Screener Price and Per-Share Valuation Data Integrity
- **Date**: 2026-12-13
- **Goal**: Diagnose and fix the excessively large `PRICE`, `REP/SH`, and `EPV/SH` values shown after the CSV/SIC parser deployment.

### Findings & Actions
1. **Production root cause**:
   - The live screener endpoint returned 1,800 cached rows with real tickers and SIC codes, so the CSV upload/parser worked.
   - The uploaded CSV has `Market Cap MUSD`, financial statement values, and `sic_code`, but no `price` or `shares_outstanding`.
   - `_df_row_to_stock_item()` treated absent `shares_outstanding` as one share, then used market cap as the missing price and divided total-company EPV/reproduction values by one. Live NVR values confirmed the bug (`PRICE` = `$14,072,000,000`, `REP/SH` = `$4,452,760,000`, `EPV/SH` = `$138,616,072,500`).
2. **Fix**:
   - Removed the one-share assumption. Price is now derived from market cap only when an actual positive share count exists; per-share values and EPV margin of safety are `null` when their required inputs are absent.
   - Added CSV aliases for `Price`, `Current Price`, and `Shares Outstanding`; frontend renders missing values as `—` and keeps null numeric values out of numeric filters.
   - Updated the Cloud Run CSV guide and roadmap with the required price/share data and deployment step.
3. **Verification**:
   - Focused screener parser/valuation tests: **4 passed**.
   - Full `.venv/bin/pytest tests/ -q`: **45 passed**.
   - `cd frontend && npm run build`: **Passed** (TypeScript and Vite production build).
   - Actual local CSV endpoint probe: `source=cache`, `total=1800`; `NVR`, `PHM`, and `ABUS` now return `null` for unavailable price/per-share values instead of fabricated billion-dollar figures.
   - Cloud Run was not modified; deploy the new code and provide a CSV with `shares_outstanding` plus `price` (or market cap for price derivation) to display numeric values.

### Files Touched
- `src/api/routes/screener.py`, `src/api/schemas/screener.py`, `tests/test_api.py`
- `frontend/src/components/ScreenerTable.tsx`, `frontend/src/types.ts`
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Add `shares_outstanding` and `price` to the uploaded CSV (or at least actual shares so price can be derived), deploy the per-share fix to Cloud Run, and verify `/api/screener/results?limit=5` before refreshing the page.

---

## Session 17 - Local Historical Market Data for Financials
- **Date**: 2026-12-13
- **Goal**: Complete the local market-data export and use SEC-period-end prices with SEC point-in-time shares to calculate historical market caps in Financials.

### Findings & Actions
1. **Local generator contract**:
   - `--refresh-market-data` now reads SEC annual/quarterly fact dates locally and requests the corresponding prior trading-session closes from yfinance.
   - XLSX/CSV exports include a JSON `Period-End Prices` date-to-close map, retrieval timestamp, and `fresh` / `partial` / `stale` / `unavailable` status. Failed refreshes preserve the previous map.
2. **Alpha app behavior**:
   - The local snapshot parser validates and reads the period-end price map.
   - Annual/quarterly derived market caps are calculated only when both an SEC point-in-time share count and a matching period-end close exist. Current market cap remains sourced from the uploaded latest snapshot for the TTM column.
   - The Financials UI reports historical close coverage/status and describes the period-end market-cap calculation.
3. **Verification**:
   - Alpha full test suite: **47 passed**.
   - Market-data generator full test suite: **27 passed**.
   - `cd frontend && npm run build`: **Passed**.
   - `git diff --check`: **Passed** in both repositories.
   - No local production-file refresh, Cloud Run upload, deployment, or commit was performed.

### Files Touched
- Alpha: `src/api/routes/company.py`, `src/api/schemas/company.py`, `frontend/src/types.ts`, `frontend/src/components/CompanyDrawer.tsx`, `tests/test_api.py`, `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`
- Generator repository: `src/data/market_provider.py`, `src/utils/enrich_data.py`, `src/utils/excel_exporter.py`, `tests/test_market_data_export.py`, `README.md`

### Immediate Next Step
- Refresh the local screener XLSX/CSV using the updated generator, confirm its exported current and period-end columns/statuses, convert/upload the UTF-8 CSV, and deploy the Alpha code before validating historical market-cap values in Cloud Run.

---

## Session 18 - Verify XLSX Market Snapshot Export
- **Date**: 2026-12-13
- **Goal**: Confirm the user's current Downloads CSV can be refreshed into the workbook/CSV contract required by the app.

### Findings & Actions
1. **Input file**:
   - `/Users/gabrielepicheo/Downloads/company_data.csv` exists with 3,640 rows. `price`, `market_cap`, and `market_cap_musd` are populated for 3,638 rows; `shares_outstanding`, `sic_code`, `Repro Value`, and `EPV` are populated for all 3,640.
   - No `/Users/gabrielepicheo/Downloads/company_data.xlsx` currently exists. The CSV has legacy `last_updated` rather than the standard market-data retrieval timestamp column.
2. **XLSX timestamp fix and regression**:
   - Updated the generator to write `Market Data Retrieved At` as a canonical output field instead of relying on the legacy `last_updated` alias, which the Excel exporter would omit.
   - Expanded the integration test to exercise both CSV and XLSX refresh/export paths and assert the required market, valuation, SIC, and historical-price columns.
3. **Verification**:
   - Generator full test suite: **28 passed**.
   - Generator `git diff --check`: **Passed**.
   - The user's actual data was inspected for headers and populated counts only; no refresh or overwrite was run.

### Files Touched
- Generator repository: `src/utils/enrich_data.py`, `tests/test_market_data_export.py`
- Alpha handoff: `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Create a backup XLSX copy from the source CSV, run `--refresh-market-data` against that XLSX, and verify the exported workbook before converting it to UTF-8 CSV for Cloud Run.

---

## Session 19 - Validate Repository CSV Before Cloud Upload
- **Date**: 2026-12-13
- **Goal**: Check `output/company_data.csv` against the Cloud Run upload contract and confirm local screener parsing before the user's GCloud update.

### Findings & Actions
1. **CSV contract and data checks**:
   - `output/company_data.csv` exists, is 10,020,632 bytes, and contains 3,640 unique ticker rows and 51 columns.
   - Required current fields (`Price`, `Shares Outstanding`, `Market Cap MUSD`, `Market Data Retrieved At`, `Market Data Status`), valuation fields (`Repro Value`, `EPV`), and SIC are populated for all 3,640 rows.
   - All rows report current market data `fresh`; timestamps parse for all rows. Price × shares and market cap MUSD agree within 20% for every row.
   - The historical price map parses with 134,057 date/price entries. Coverage statuses are 2,971 `fresh`, 641 `partial`, and 28 `unavailable`; historical market cap will be absent where no matching close exists.
   - The CSV uses the exported `SIC` header. Initially the local endpoint returned null SIC values; added the `SIC` alias and changed the regression fixture to verify workbook-exported SIC parsing and financial exclusion. No rows in this CSV have a financial SIC code (6000-6999), so the production data alone cannot demonstrate that exclusion changes its count.
2. **Local endpoint probe**:
   - `/api/screener/results?limit=5&min_market_cap=0` returned HTTP 200 from the local cache with 3,640 rows; current price, market cap, SIC, and per-share fields were populated for the sampled results after the alias fix.
3. **Verification and deployment status**:
   - Alpha full backend suite: **47 passed**.
   - Frontend production build: **Passed**.
   - `git diff --check`: **Passed**.
   - Alpha application changes remain uncommitted; generator-repository changes remain uncommitted. No GCloud upload or deployment was performed.

### Files Touched
- `src/api/routes/screener.py`
- `tests/test_api.py`
- `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`
- `docs/PLAN.md`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Review and commit/push the required Alpha application changes so Cloud Build deploys the current snapshot/period-end parsing, then continue with the CSV upload step and verify Cloud Run's storage and screener endpoints before refreshing the web app.

---

## Session 20 - Finalize Market Data Changes
- **Date**: 2026-12-13
- **Goal**: Validate and commit the Alpha application changes for the local market-data contract, while preparing a separate commit message for the generator repository.

### Findings & Actions
1. **Alpha app**:
   - Completed the local snapshot contract for latest price, shares, market cap, retrieval/status metadata, and historical period-end prices. Financials uses current market cap for TTM and only calculates historical market caps where SEC point-in-time shares and a matching locally stored close are both available.
   - Fixed parsing for the actual Excel-exported `SIC` header; updated the Cloud Run guide to document both `SIC` and `sic_code`, historical-market-data statuses, and the remaining upload/deployment procedure.
2. **Generator repository handoff**:
   - The sibling repository has separate uncommitted changes for yfinance period-end closes, SEC date collection, refresh-state preservation, workbook/CSV export, and tests. It was not committed here; its suite passed and a commit message is supplied in the handoff.
3. **Verification**:
   - Alpha `.venv/bin/pytest tests/ -q`: **47 passed**.
   - `cd frontend && npm run build`: **Passed**.
   - Generator `.venv/bin/pytest tests/ -q`: **28 passed**.
   - `git diff --check`: **Passed** in both repositories.
   - No Cloud Run upload or deployment was performed.

### Files Touched
- Alpha: `src/api/routes/company.py`, `src/api/routes/screener.py`, `src/api/schemas/company.py`, `src/api/schemas/screener.py`, `frontend/src/components/CompanyDrawer.tsx`, `frontend/src/components/ScreenerTable.tsx`, `frontend/src/types.ts`, `tests/test_api.py`, `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`
- Generator repository (left for separate commit): `src/data/market_provider.py`, `src/utils/enrich_data.py`, `src/utils/excel_exporter.py`, `tests/test_market_data_export.py`, `README.md`

### Immediate Next Step
- Push/deploy the Alpha commit, upload the validated `output/company_data.csv` to the GCS bucket root, verify `/health/storage` and `/api/screener/results`, then hard-refresh the web app.

---

## Session 21 - Diagnose Blank Screener Market-Data Cells
- **Date**: 2026-12-13
- **Goal**: Diagnose the user's report that `PRICE` and `MD DATE` display as dashes after the Cloud Run update and CSV upload.

### Findings & Actions
1. **Live API evidence**:
   - User reports the Alpha commit is pushed, Cloud Run updated, and the CSV uploaded.
   - Live `/api/screener/results?limit=100&offset=0&sort_by=magic_formula_rank&sort_order=asc&min_market_cap=50000000` returned HTTP 200 from `source=cache`; all 100 returned rows had non-null `price`, `market_data_retrieved_at`, and `market_data_status=fresh`.
   - The five-row live response also included populated price and retrieval date values.
2. **UI label / remaining gap**:
   - `MD DATE` means Market Data Date; the source tooltip describes it as the local yfinance retrieval date (not necessarily exact exchange quote time).
   - The deployed JS bundle contains the MD DATE rendering code, and `App.tsx` passes API `data.items` directly to the table. No server/API evidence currently reproduces the dashes. User-side hard refresh/sync or inspection of the browser's actual API response is needed to locate the client-state discrepancy.
3. **Additional data quality observation**:
   - The NVR price difference was from the user's separate test copy used to check Cloud Run upload propagation, not a defect in the production CSV. No production NVR data issue was identified.
4. **Status**:
   - No code change or deployment was made for the display symptom. Plan updated to reflect completed deployment/upload and pending browser verification.

### Files Touched
- `docs/PLAN.md`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- No further action is required for this display issue; the user confirmed that repeated hard refreshes resolved it.

---

## Session 22 - Confirm Screener Display Resolved
- **Date**: 2026-12-13
- **Goal**: Close the blank `PRICE` / `MD DATE` display investigation after user verification.

### Findings & Actions
1. User confirmed that a few hard refreshes resolved the blank values. The previous live API checks already showed populated price and market-data retrieval-date fields, so no application code change was needed.
2. The different NVR price was from a separate test copy used to measure GCloud upload propagation, not the uploaded production data. Removed the earlier warning from the handoff.
3. Updated the roadmap to mark screener display verification complete.
4. No application tests were rerun because this is a documentation-only clarification; `git diff --check` was run before commit.

### Files Touched
- `docs/PLAN.md`
- `docs/LOGS/SESSION_LOG.md`

### Immediate Next Step
- Resume the normal workflow when the next data refresh or application change is needed.

---

## Session 23 - GitHub Issues `#20`, `#21`, and `#22`
- **Date**: 2026-12-23
- **Goal**: Review repository documentation and resolve GitHub Issues `#20` (admin approval gate + Blaze → Spark verification), `#21` (superinvestor scrolling, per-period custom cash-flow adjustments, GitHub-style typography, financial statement CSV export), and `#22` (weekly `company_data.csv` overwrite resetting screener to 4 default stocks).

### Actions Completed
1. **Issue `#22` — Resilient `company_data.csv` Reload (`src/utils/storage.py`, `src/api/routes/screener.py`, `src/api/routes/health.py`, `src/api/routes/company.py`)**:
   - Diagnosed silent `except Exception: data = []` fallback in `screener.py` (which reverted to the 4 default sample stocks on any `UnicodeDecodeError`, `ParserError`, `;`-delimited Excel export, or GCS FUSE `ESTALE`/empty-file overwrite).
   - Added shared `read_company_data_frame()` / `read_company_data_csv()` keyed per path by `(st_ino, st_mtime_ns, st_size)` with 3x retry on `OSError`, `utf-8-sig`/`utf-8`/`cp1252`/`latin-1` encoding fallback, `,`/`;`/`\t` delimiter auto-detection, `on_bad_lines="skip"` fallback, and per-path last-known-good preservation.
   - Enriched `/health/storage` with `valid_tickers_count`, `cache_mtime`, `csv_encoding`, `csv_delimiter`, `columns_preview`, `using_last_known_good`, and `load_error`.
2. **Issue `#20` — Admin Approval Gate & Blaze → Spark Warning (`src/api/approval.py`, `src/api/auth.py`, `src/api/routes/auth.py`, router guards, `AuthModal.tsx`, `authFetch.ts`, docs)**:
   - Implemented backend-enforced approval gate (`ADMIN_EMAILS`, `APPROVED_EMAILS`, Firebase custom claims, optional Firestore `approved_users/{uid}` / pre-approved `{email}` doc when `APPROVAL_MODE=firestore`, fail-closed HTTP `403` with zero JWT issued for pending/denied users, plus optional `APPROVAL_WEBHOOK_URL` notification).
   - Added admin endpoints `GET /api/auth/admin/users` and `POST /api/auth/admin/approval`, `DISABLE_DEMO_USER=true` toggle, and optional `REQUIRE_AUTH_FOR_DATA=true` guard (`require_data_user`) across `screener.py`, `company.py`, and `superinvestors.py`.
   - Added `frontend/src/utils/authFetch.ts` and wired JWT headers into `App.tsx` (including Blob CSV/Excel exports), `CompanyDrawer.tsx`, and `SuperinvestorsView.tsx`; updated `AuthModal.tsx` with distinct pending/denied states and Firebase `signOut` on rejection.
   - Verified against official Firebase/GCP docs that downgrading **Blaze → Spark** unlinks billing from the entire GCP project (stopping Cloud Run, Cloud Build, Artifact Registry, and non-default GCS bucket `value-investing-alpha-data`); documented recommendation & deny-all client Firestore rules in `docs/USER_MANAGEMENT_AND_MONETIZATION_SETUP.md` and `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`.
3. **Issue `#21` — Superinvestor Scrolling, Custom CF Adjustments, Typography & CSV Export (`frontend/`)**:
   - **Scrolling**: Updated `SuperinvestorsView.tsx` sidebar with sticky header (count badge), bounded height (`max-h-60 lg:max-h-none lg:h-full min-h-0`), and `.scroll-visible-y` scrollbar, and fixed the right-hand holdings pane (`flex-1 min-h-0 scroll-visible-y`) so `flex-col` + `overflow-hidden` no longer clips tables with 20+ holdings (e.g. Prem Watsa).
   - **Custom Cash-Flow Adjustments**: Added per-ticker/view/cadence/period adjustment state (`alpha_cf_adjustments_v1`) in `CompanyDrawer.tsx` with period selector, frozen `ADJ ({period})` column (`—` / `+` / `−`), highlighted adjusted cells, `Adjustments (Net — Custom)` row, and live `Adjusted FCFF` recalculation (`Add = +|item|`, `Subtract = −|item|`, strictly scoped to the selected period).
   - **Typography**: Replaced JetBrains Mono Google Fonts CDN dependency with GitHub's zero-dependency system sans-serif and monospace stacks in `frontend/tailwind.config.js`, `frontend/index.html`, and `frontend/src/index.css`.
   - **Statement CSV Export**: Added `EXPORT CSV` button in `CompanyDrawer.tsx` exporting RFC-4180 CSV with company metadata, reporting period dates, statement values, shares reference, Derived/Adjusted FCFF, and itemized custom adjustment details.

### Files Touched
- `src/utils/storage.py`, `src/api/approval.py` (new), `src/api/auth.py`, `src/api/routes/auth.py`, `src/api/routes/screener.py`, `src/api/routes/health.py`, `src/api/routes/company.py`, `src/api/routes/superinvestors.py`
- `frontend/index.html`, `frontend/tailwind.config.js`, `frontend/src/index.css`, `frontend/src/utils/authFetch.ts` (new), `frontend/src/App.tsx`, `frontend/src/components/Header.tsx`, `frontend/src/components/AuthModal.tsx`, `frontend/src/components/SuperinvestorsView.tsx`, `frontend/src/components/MethodologyView.tsx`, `frontend/src/components/CompanyDrawer.tsx`
- `.env.example`, `tests/test_api.py`, `docs/USER_MANAGEMENT_AND_MONETIZATION_SETUP.md`, `docs/CLOUD_RUN_CICD_AND_GOOGLE_AUTH.md`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`

### Verification
- `.venv\Scripts\python.exe -m pytest tests/ -q`: **44 passed, 7 failed** — all 4 new tests for Issues `#20` and `#22` passed (`test_csv_loader_handles_semicolon_cp1252_and_overwrites`, `test_firebase_admin_approval_gate`, `test_require_auth_for_data_blocks_unauthenticated`, `test_local_register_locked_when_approval_required`). The 7 failures are pre-existing environment/sandbox issues: 5 require outbound `sec.gov` network (blocked in sandbox), and 2 (`test_storage_fallback_when_unmounted`, `test_sec_provider_initialization`) depend on macOS `/Volumes/...` mount semantics on Windows.
- `frontend/node_modules` and `node`/`npm` were not installed in this Windows environment, so `npm run build` could not be executed here.
- `git diff --check`: **Passed** (clean).

### Immediate Next Step
- Run `cd frontend && npm install && npm run build` on a machine with Node.js, verify the UI visually, and deploy to Cloud Run with `ADMIN_EMAILS`, `REQUIRE_ADMIN_APPROVAL=true`, `REQUIRE_AUTH_FOR_DATA=true`, and `DISABLE_DEMO_USER=true`.

---

## Session 24 - GitHub Issue `#23`: Shares Outstanding in Financials
- **Date**: 2026-12-24
- **Goal**: Fix missing (`—`) `Shares Outstanding (SEC Point-in-Time / Current TTM)` rows in `FINANCIALS (MULTI-YEAR)` across annual and quarterly periods.

### Actions Completed
1. **Root Cause (`src/api/routes/company.py`)**:
   - `_extract_period_end_shares()` only inspected Balance Sheet statement rows (`bs_report`, `q_bs_report`). Many SEC filers report `EntityCommonStockSharesOutstanding` on the 10-K/10-Q cover page (DEI) or `CommonStockSharesOutstanding` in `EntityFacts` rather than as a Balance Sheet presentation line item, leaving `shares_by_period` empty (`—`).
   - Additionally, `latest_shares` (used for `TTM`) returned `None` when `output/company_data.csv` was absent locally.
2. **Fix (`src/api/routes/company.py`, `tests/test_api.py`)**:
   - Expanded `comp.get_facts().to_dataframe(...)` in `get_company_statements()` to include `concept` and `numeric_value` in the existing call.
   - Added `_extract_period_end_shares_from_facts()` to extract strictly point-in-time `CommonStockSharesOutstanding` and `EntityCommonStockSharesOutstanding` (never weighted-average shares) matched by `period_end` date and fiscal period label, plus `FY YYYY` ↔ `Q4 YYYY` backfill.
   - Added `comp.shares_outstanding` / live `MarketDataProvider.get_market_data()` / latest `shares_by_period` fallback for `latest_shares` when `company_data.csv` is absent.
   - Added `test_extract_period_end_shares_from_facts_fills_missing_balance_sheet` in `tests/test_api.py`.

### Verification
- `.venv\Scripts\python.exe -m pytest tests/test_api.py -k "test_extract_period_end_shares_from_facts_fills_missing_balance_sheet or test_derived_fcff_and_ttm_statement_builders or test_company_details_falls_back_to_live_market_data_without_csv" -q`: **3 passed**.

### Files Touched
- `src/api/routes/company.py`, `tests/test_api.py`, `docs/PLAN.md`, `docs/LOGS/SESSION_LOG.md`
