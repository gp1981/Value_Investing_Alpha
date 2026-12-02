# Deploying Value Investing Alpha to GitHub Pages

## 1. Can This Web App Run on GitHub Pages?

**Short answer:** **Not by itself — yes with Split Hosting (GitHub Pages + Cloud Run).**

### Why GitHub Pages Alone Is Not Enough
- **GitHub Pages** (`https://<username>.github.io/<repo>/`) is **static-only hosting** (HTML, CSS, JavaScript). It cannot execute Python, FastAPI (`uvicorn`), `edgartools`, or `yfinance`.
- In the current repository structure:
  - `frontend/` is a React + Vite SPA whose components (`App.tsx`, `CompanyDrawer.tsx`, `SuperinvestorsView.tsx`, `AuthModal.tsx`) call relative backend endpoints (`/api/screener/results`, `/api/company/{ticker}`, `/api/superinvestors/...`, `/api/auth/...`).
  - `src/api/main.py` serves both the FastAPI REST API and (locally/in Docker) the compiled `frontend/dist` static bundle on a single origin.
- If you upload `frontend/dist` to GitHub Pages **without** a live backend URL, the screener will only show the 1-stock `DEMO` fallback (`AAPL`), and clicking any ticker, statement, filing reader, or 13F superinvestor will fail.

### Recommended Architecture: Split Hosting ($0/Month Scale-to-Zero)
1. **Frontend on GitHub Pages (`$0`)**: Public URL at `https://gp1981.github.io/Value_Investing_Alpha/`, auto-deployed via GitHub Actions on every push to `main`.
2. **Backend on Google Cloud Run (`$0` free tier / $300 GCP credits)**: Uses your existing [`Dockerfile`](../Dockerfile) and [`docs/CLOUD_RUN_HOSTING_GUIDE.md`](./CLOUD_RUN_HOSTING_GUIDE.md). Scales to zero when idle and queries SEC EDGAR live (`LIVE SEC EDGAR` mode) without requiring `/Volumes/T3`.

> **Alternative:** If you do not want split hosting, deploying the single-container `Dockerfile` directly to **Google Cloud Run** already serves both the React UI and FastAPI API from one URL with zero extra frontend configuration.

---

## 2. Step-by-Step Guide to Publish on GitHub Pages

### Step 1: Deploy the FastAPI Backend to Cloud Run
Follow [`docs/CLOUD_RUN_HOSTING_GUIDE.md`](./CLOUD_RUN_HOSTING_GUIDE.md) to deploy the backend container and obtain its public HTTPS URL, e.g.:
```text
https://value-investing-alpha-xxxx-uc.a.run.app
```
Verify it is live by opening `https://<your-cloud-run-url>/health` in your browser.

*(Note: Ensure `output/company_data.csv` is available to the container or baked/synced if you want the full 2,600+ ticker screener universe on Cloud Run.)*

---

### Step 2: Configure Vite Base Path for GitHub Pages
GitHub Pages serves project sites from a subpath (`/Value_Investing_Alpha/`), not `/`.

Update [`frontend/vite.config.ts`](../frontend/vite.config.ts):
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});
```
This keeps `base: '/'` for local development and Docker, while allowing GitHub Actions to pass `VITE_BASE_PATH=/Value_Investing_Alpha/`.

---

### Step 3: Route Frontend `/api/*` Calls to `VITE_API_BASE_URL`
Create a small helper `frontend/src/api.ts`:
```ts
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}
```
Update `fetch('/api/...')` and `window.open('/api/...')` calls in:
- `frontend/src/App.tsx`
- `frontend/src/components/CompanyDrawer.tsx`
- `frontend/src/components/SuperinvestorsView.tsx`
- `frontend/src/components/AuthModal.tsx`
- `frontend/src/components/Header.tsx`

Example:
```ts
const res = await fetch(apiUrl(`/api/company/${ticker}`));
```
When `VITE_API_BASE_URL` is unset (local `uvicorn` or unified Cloud Run container), `apiUrl('/api/...')` resolves to `/api/...` (same-origin). When built for GitHub Pages, it resolves to `https://<your-cloud-run-url>/api/...`.

---

### Step 4: Tighten CORS in `src/api/main.py` (Recommended)
[`src/api/main.py`](../src/api/main.py) currently sets `allow_origins=["*"]`, which already works with GitHub Pages. For tighter production security, configure `ALLOWED_ORIGINS` via environment variable:
```python
allowed_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:8000,https://gp1981.github.io"
).split(",")
```

---

### Step 5: Add a GitHub Actions Workflow for GitHub Pages
Create `.github/workflows/deploy-pages.yml`:
```yaml
name: Deploy Frontend to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - name: Install & Build Frontend
        working-directory: frontend
        env:
          VITE_BASE_PATH: /Value_Investing_Alpha/
          VITE_API_BASE_URL: ${{ vars.API_BASE_URL }}
        run: |
          npm ci
          npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: frontend/dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

---

### Step 6: Enable GitHub Pages & Set Repository Variable
In your GitHub repository (`gp1981/Value_Investing_Alpha`):
1. Go to **Settings → Secrets and variables → Actions → Variables**.
2. Click **New repository variable**:
   - Name: `API_BASE_URL`
   - Value: `https://<your-cloud-run-url>` (no trailing slash)
3. Go to **Settings → Pages**:
   - Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main` (or trigger **Actions → Deploy Frontend to GitHub Pages → Run workflow**).
5. Open `https://gp1981.github.io/Value_Investing_Alpha/` and verify:
   - The Screener loads real tickers from Cloud Run (`/api/screener/results`).
   - Clicking a ticker loads `LIVE SEC EDGAR` / `MEMORY CACHE` data, Financials, Redline Diff, and Superinvestors (`13F`).

---

## 3. Summary Checklist
- [ ] Deploy FastAPI backend to Cloud Run (`docs/CLOUD_RUN_HOSTING_GUIDE.md`)
- [ ] Add `base: process.env.VITE_BASE_PATH || '/'` to `frontend/vite.config.ts`
- [ ] Add `apiUrl()` helper (`VITE_API_BASE_URL`) across frontend API calls
- [ ] Add `.github/workflows/deploy-pages.yml`
- [ ] Set GitHub Actions variable `API_BASE_URL` and enable **Pages → Source: GitHub Actions**
