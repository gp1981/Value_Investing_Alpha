# GEMINI.md - Value Investing Alpha

## Foundational Mandates

- **Contextual Precedence**: This file is the primary source of truth for Gemini / Antigravity agents working in this repository.
- **Project Vision**: Value Investing Alpha is a web platform and terminal interface combining SEC XBRL filings (`edgartools`) and market data (`yfinance`) with rigorous fundamental models:
  1. **Magic Formula (Joel Greenblatt)**: Earnings Yield & Return on Capital.
  2. **Reproduction Cost & Earning Power Value (Bruce Greenwald)**: Balance sheet reproduction vs. normalized earnings.
  3. **Discounted Cash Flow (DCF)**: Steady-state cash flow valuation.
- **Architecture (Approach 3 - Serverless Terminal API)**:
  - **Backend**: FastAPI REST & streaming API (`src/api/`).
  - **Core Engine**: Financial models (`src/models/`), SEC & Market integrations (`src/data/`), screener pipeline (`src/engine/`).
  - **Frontend**: Data-dense terminal web interface (`frontend/`) using React, Vite, Tailwind, JetBrains Mono font, dark mode with neon accents (Bloomberg Terminal aesthetic).
  - **Target Hosting**: Containerized on Google Cloud Run (scale-to-zero, free-tier friendly).
- **Security**: Never expose API keys or secrets. Store sensitive values in `.env` (gitignored). Always provide `.env.example`.
- **Environment & SSD Protection**: Always ensure `EDGAR_LOCAL_DATA_DIR` and `EDGAR_CACHE_DIR` are configured (e.g. external SSD or dedicated local folder) before batch downloads to prevent SSD exhaustion.

---

## Core Workflows & Antigravity Agent Protocol

### Session Startup Protocol (MANDATORY)
1. **Read `docs/LOGS/SESSION_LOG.md` FIRST** (latest session entries) to pick up exact context, files touched, and the immediate next step left by the previous session.
2. **Check `docs/PLAN.md`** to identify the current milestone chunk, active task, and remaining checklist items.
3. **Verify environment prerequisites** (`.venv`, `output/company_data.csv`, `.env`) before running tests or dev servers.

### Session Handoff & Conclusion Protocol (MANDATORY)
**NEVER end a session without updating the logs.** Before concluding any session (or proactively before running out of quota):
1. Update `docs/PLAN.md` with completed items, any newly discovered fixes/enhancements, and current status.
2. Record a structured entry in `docs/LOGS/SESSION_LOG.md` (date, goal, what was done, exact files touched, test/build results, current state, and the next immediate step for the next agent).
3. If new rules, dependencies, or architectural decisions were introduced, update `GEMINI.md`.
4. Run tests (`pytest`) and frontend build (`cd frontend && npm run build`) to ensure no regressions.
5. Provide a clear Git commit message with **both a concise main subject line AND a detailed multi-line body** summarizing all fixes, enhancements, files touched, and verification results.

### Development Standards
- **Data Integrity**: Prioritize SEC XBRL filings (`edgartools`) over commercial APIs. Use `yfinance` primarily for real-time market cap, price, and beta.
- **Periodic `edgartools` Maintenance (Standing Rule)**: Approximately once per quarter or following a major `edgartools` release (`https://github.com/dgunning/edgartools/releases`):
  1. Review the latest stable `edgartools` release notes.
  2. Compare the repository's existing usage (`src/data/sec_provider.py`, `src/api/routes/company.py`, `src/engine/horizon_metrics.py`) with current supported APIs.
  3. Migrate applicable functions/methods and remove deprecated calls without unnecessary churn.
  4. Run the filing ingestion and parsing tests (`pytest tests/test_edgar_upgrade.py tests/test_api.py`).
- **Public GitHub Pages Showcase Maintenance (Standing Rule)**: On regular intervals or whenever a major platform feature/UI milestone is completed, update `docs/index.html` (the mobile-friendly public GitHub Pages showcase with zoomable Bloomberg-terminal extracts) so screenshots/extracts and capability descriptions stay aligned with the live platform.
- **Data-Dense Design**: Adhere to the `data-dense-design` skill guidelines for the UI: compact layouts (2-4px padding), monospace numbers, tabular alignment, high information density, muted red/green delta highlights.
- **FastAPI Standards**: Follow `fastapi-pro` patterns: Pydantic V2 schemas, async endpoints, modular APIRouter structure, OpenAPI tags, typed dependencies.
- **Testing**: Maintain tests in `tests/`. Run `pytest tests/` regularly.

---

## Workspace Structure

```
Value_Investing_Alpha/
├── GEMINI.md                    # Agent instructions and rules
├── requirements.txt             # Python dependencies
├── .env.example                 # Environment template
├── .gitignore                   # Git ignore patterns
├── .agents/
│   ├── mcp_config.json          # MCP configuration (GitHub, Edgar)
│   └── skills/                  # Localized workspace skills
│       ├── data-dense-design/   # Bloomberg UI design system
│       ├── fastapi-pro/         # FastAPI production guide
│       ├── fastapi-router-py/   # Route best practices
│       └── git-workflow/        # Git and GitHub best practices
├── src/
│   ├── api/                     # FastAPI backend
│   │   ├── main.py              # App entrypoint
│   │   ├── routes/              # Modular API endpoints
│   │   └── schemas/             # Pydantic models
│   ├── data/                    # SEC and market data providers
│   ├── engine/                  # Screener, filter, and integration
│   ├── models/                  # Financial valuation algorithms
│   └── utils/                   # Cache, formatting, export utils
├── frontend/                    # React + Vite terminal interface
├── docs/
│   ├── PLAN.md                  # Milestone & chunk roadmap
│   ├── METHODOLOGY.md           # Valuation mathematics & logic
│   ├── BRD.md                   # Business requirements
│   ├── WEB_APP_PROPOSALS.md     # Architecture proposals
│   └── LOGS/
│       └── SESSION_LOG.md       # Session-by-session history & handoff
├── tests/                       # Unit and integration tests
└── references/                  # Value investing literature & research
```
