# Beginner's Guide: Auto-Deploying Value Investing Alpha to Google Cloud Run + Google Sign-In

This guide walks you step by step—from zero cloud experience—to:

1. Hosting **Value Investing Alpha** (both backend API and React terminal UI) in **one container** on **Google Cloud Run** (`$0/month` idle cost, covered by your **$300 GCP free credits**).
2. Setting up **automatic GitHub → Cloud Run deployment**, so every time you push a commit to `main`, Google Cloud automatically rebuilds and updates your live website.
3. Enabling **Sign in with Google** (free up to 50,000 monthly active users) so visitors can create accounts and log in with one click.

---

## Part 1: One-Time Google Cloud Setup (15 Minutes)

### Step 1: Activate Your Google Cloud Project & $300 Credits

1. Go to [console.cloud.google.com](https://console.cloud.google.com/) and sign in with your Google account.
2. Click **Activate** on the **$300 Free Trial** banner if you haven't already.
3. Click the project selector at the top left → **New Project**:
   - Name: `value-investing-alpha`
   - Click **Create**, then make sure `value-investing-alpha` is selected.
4. Set a **Budget Alert** (so you never get surprised):
   - Search **Billing → Budgets & alerts → Create Budget**.
   - Set amount to **$5/month** with email alerts at 50%, 90%, and 100%.

### Step 2: Enable Required APIs

In the Google Cloud Console search bar, enable these 3 APIs (click **Enable** on each):

1. **Cloud Run Admin API**
2. **Cloud Build API**
3. **Artifact Registry API**

---

## Part 2: Connect GitHub for Automatic Updates (Zero-YAML Method)

You do **not** need to write complex deployment scripts. Google Cloud Run has a built-in GitHub integration:

1. In Google Cloud Console, search for **Cloud Run** and click **Create Service**.
2. Choose **Continuously deploy from a repository (source or function)** → click **Set up with Cloud Build**.
3. Under **Repository Provider**, choose **GitHub**:
   - Click **Authenticate** and authorize Google Cloud Build to access `gp1981/Value_Investing_Alpha`.
   - Select repository: `gp1981/Value_Investing_Alpha`.
   - Click **Next**.
4. **Build Configuration**:
   - Branch: `^main$`
   - Build Type: **Dockerfile**
   - Source location: `/Dockerfile` (already in your repo!).
   - Click **Save**.
5. **Service Settings** (Free-Tier / Cost-Minimized):
   - Service name: `value-investing-alpha`
   - Region: `us-central1` (or `europe-west1` if closest to you; `us-central1` has the largest free-tier allowance).
   - **Authentication**: Select **Allow unauthenticated invocations** (the public web page loads for everyone; login happens inside the app!).
   - **CPU allocation**: Select **CPU is only allocated during request processing** (this keeps idle cost at **$0**).
   - **Min instances**: `0` (scale-to-zero when nobody is visiting).
   - **Max instances**: `2` (prevents runaway traffic bills).
   - **Memory**: `1 GiB` (recommended for `pandas` + `edgartools` XBRL parsing).
6. **Environment Variables** (expand **Container(s), Volumes, Networking, Security → Variables & Secrets**):
   Add these variables:
   - `EDGAR_IDENTITY` = `Your Name your.email@example.com` *(required by SEC EDGAR)*
   - `EDGAR_LOCAL_DATA_DIR` = `/tmp/edgar_data`
   - `EDGAR_CACHE_DIR` = `/tmp/edgar_cache`
   - `JWT_SECRET` = `<paste a long random 32+ character string>`
7. Click **Create**.

### What Happens Now?

- Google Cloud Build pulls your `Dockerfile`, compiles `frontend/` (`npm run build`), installs Python dependencies, and launches your live URL:
  `https://value-investing-alpha-xxxxxx-uc.a.run.app`
- **From now on**, every time you run `git push origin main`, Google Cloud automatically rebuilds and updates your live website in ~3–4 minutes!

---

## Part 2B: Uploading `output/company_data.csv` to Cloud Run (Without Exposing It on GitHub)

Because `.gitignore` excludes `output/*`, `output/company_data.csv` is **not** pushed to GitHub. When Cloud Build builds from GitHub, the container only sees the 4 default fallback tickers (`AAPL`, `GOOGL`, `MSFT`, `TXN`).

### Why You Should NOT Push `output/company_data.csv` to GitHub

If you whitelist `!output/company_data.csv` in `.gitignore`, every `git push` will upload your full screener dataset to your **public** GitHub repository. Anyone on the internet could download your pre-computed dataset directly.

### Recommended ($0 Free-Tier): Manual Upload to Google Cloud Storage + Cloud Run Volume Mount

Google Cloud Storage (GCS) includes **5 GB/month of Standard Storage for free** (Always Free tier), and Cloud Run can mount a GCS bucket directly as a folder inside your container with **zero code changes**:

1. **Create a Private GCS Bucket**:

   - In Google Cloud Console, search **Cloud Storage → Buckets → Create**.
   - Name: `value-investing-alpha-data` (must be globally unique, e.g. `value-investing-alpha-data-<your-initials>`).
   - Location type: **Region** → choose the **same region as your Cloud Run service** (e.g. `europe-west1` or `us-central1`).
   - Storage class: **Standard**.
   - Access control: **Prevent public access** (keep it private!).
   - Click **Create**.
2. **Upload `company_data.csv`**:

   - Click into your new bucket → **Upload files** → select `output/company_data.csv` from your local machine.
   - *(Or via CLI if you have `gcloud` installed: `gcloud storage cp output/company_data.csv gs://value-investing-alpha-data/company_data.csv`)*
3. **Mount the Bucket in Cloud Run**:

   - Go to **Cloud Run → `value-investing-alpha` → Edit & Deploy New Revision**.

   Note: Since manual console edits are restricted for source-deployed services, running a quick command in your terminal (or Cloud Shell) is the most reliable way to apply this configuration change directly to your service:

   ```
   gcloud run services update value-investing-alpha \
       --region=europe-west1 \
       --execution-environment=gen2 \
       --add-volume=name=screener-data,type=cloud-storage,bucket=value-investing-alpha-data \
       --add-volume-mount=volume=screener-data,mount-path=/app/output
   ```

   - Open the **Volumes** tab → click **Add Volume**: ==(addressed by the `code` above)==
     - Volume type: **Cloud Storage Bucket**
     - Volume name: `screener-data`
     - Bucket: select `value-investing-alpha-data`
   - Go to **Container(s) → Volume Mounts** → click **Mount Volume**:
     - Name: `screener-data`
     - Mount path: `/app/output`
   - Click **Deploy**.
4. **Verify**:

   - Open `https://<your-cloud-run-url>/health/storage` in your browser and confirm:
     - `"cache_exists": true`
     - `"cached_tickers_count"` matches your CSV data-row count. This endpoint only counts rows; it does **not** confirm the screener can interpret the column names or display the tickers.
     - `"cache_size_kb"` matches your uploaded file size
   - Verify the actual screener response at `https://<your-cloud-run-url>/api/screener/results?limit=5`. Confirm `"returned_count"` is greater than `0` and the items contain real ticker symbols (not `"UNKNOWN"`). Only then refresh the web app.

5. **Updating `company_data.csv` Later (Upload, Parsing, and Refresh)**:

   - Excel's UTF-8 CSV export may include a BOM and spaces around headers, and may use headers such as `Ticker`, `Company Name`, `SIC`, `Industry`, and `Market Cap MUSD`. The parser accepts `SIC` or `sic_code`; include populated numeric SEC SIC codes so the default screener can exclude financial companies (SIC 6000-6999). The parser accepts comma- or whitespace-formatted SIC values, but plain numeric codes are recommended. Rows with a missing SIC code are retained for compatibility; they cannot be reliably classified as financial or non-financial.
   - To show valid `PRICE`, `REP/SH`, and `EPV/SH` values, include the yfinance `Price` (dollars per share), total `Shares Outstanding` (not millions), `Market Cap MUSD`, `Repro Value`, and `EPV`. The API uses the supplied price directly; it never infers price from market cap and shares. Missing price or shares leave the affected values blank (`—`).
   - Refresh the local XLSX/CSV before upload with the generator command `python src/utils/enrich_data.py --file <file.xlsx-or-csv> --refresh-market-data`. This fetches current price, total shares, and market cap locally for every ticker, and stores historical closes keyed to SEC fiscal-period-end dates; it processes every ticker even with `--incremental`. Failed refreshes preserve prior values and mark the affected data group `stale` (or `unavailable` if no prior data exists); incomplete historical coverage is marked `partial`. `Market Data Retrieved At` and `Period-End Prices Retrieved At` are retrieval times, not guaranteed exchange quote timestamps.
   - Financial statement fiscal labels retain their SEC period-end dates when available. Historical per-share denominators use only SEC point-in-time common shares outstanding; weighted-average shares and current shares are not substituted into historical periods. The current TTM column uses latest total shares and market cap from the uploaded local market snapshot. Historical annual/quarterly market caps use SEC point-in-time shares multiplied by the locally stored close for the matching SEC period-end date; a historical value is blank if either source value is unavailable.
   - **Recommended update procedure**:
     1. **Check the local file**: Ensure it is named exactly `company_data.csv` (case-sensitive on Linux), comma-separated (not `;`), and contains ticker, `SIC` or `sic_code`, direct `Price`, `Shares Outstanding`, `Market Cap MUSD`, `Repro Value`, `EPV`, `Market Data Retrieved At`, `Market Data Status`, `Period-End Prices`, `Period-End Prices Retrieved At`, and `Period-End Prices Status` columns. `Period-End Prices` is a JSON object mapping `YYYY-MM-DD` SEC period-end dates to unadjusted daily close prices. SIC values should be numeric SEC SIC codes, and share counts must be actual shares rather than millions.
     2. **Deploy the parser**: Commit and push the screener parser changes so Cloud Build creates a revision that normalizes Excel headers and SIC values. Uploading the CSV alone does not update the backend code.
     3. **Upload the updated file to the bucket root**: Overwrite `company_data.csv` at the root of `value-investing-alpha-data` (not inside a subfolder). Adding `sic_code` locally has no effect until this updated CSV is uploaded.
     4. **Verify both endpoints**:
        - `/health/storage`: `cache_exists` is `true`; `cached_tickers_count` matches the CSV data-row count; and `cache_size_kb` reflects the updated file.
        - `/api/screener/results?limit=5`: `returned_count` is greater than `0`, `source` is `"cache"`, and `items` contain the expected ticker symbols, company names, numeric `sic_code` values, and plausible per-share values (or `null` when the required source data is absent).
        - If the CSV contains a financial company (SIC 6000-6999), confirm it is absent with the default filter and appears when requesting `?exclude_financials=false`.
        - If the health row count is correct but the screener response is empty or shows `"UNKNOWN"`, the parser changes are not in the live revision or the CSV headers/data do not match what the parser supports. Check Cloud Run logs and the deployed revision; a hard refresh cannot fix an invalid API response.
     5. **If the mounted file is not visible after the upload**, confirm the `/app/output` mount and start a fresh revision in Cloud Shell:
        ```bash
        gcloud run services update value-investing-alpha \
          --region=europe-west1 \
          --execution-environment=gen2 \
          --update-env-vars="DATA_REFRESHED_AT=$(date +%s)"
        ```
        If the mount itself was dropped by a deploy, re-add the `--add-volume` and `--add-volume-mount` options from Step 3. Then repeat the endpoint checks above.
     6. **Refresh the web app only after the API response is correct**. Use `Cmd + Shift + R` if the page still appears to use old frontend assets.

---

## Part 2C: Default Demo Login (`analyst@example.com`)

- **Can you log in with `analyst@example.com`?** Yes, for quick testing.
- **Where is the password defined?**
  - Backend seed: `src/api/auth.py` (line 94):
    `register_user("analyst@example.com", "valuealpha2026", "Lead Analyst")`
  - Frontend demo autofill: `frontend/src/components/AuthModal.tsx` (line 52).
- **Important for Production**:
  - `analyst@example.com` / `valuealpha2026` is a hardcoded development/demo account.
  - Cloud Run containers are stateless, so any newly registered users in `users.json` are lost when the container scales to zero or redeploys.
  - Before opening the site to real users, replace or disable this demo seed and connect **Firebase Authentication** (Part 3).

---

## Part 3: Adding "Sign in with Google" (Free up to 50,000 Users/Month)

Your app already has a built-in email/password JWT login (`src/api/routes/auth.py` + `frontend/src/components/AuthModal.tsx`). To let users **register and log in with their Google account** cleanly and for **$0**, use **Google Identity Services (OAuth 2.0)** or **Firebase Authentication**:

### Option A: Direct "Sign in with Google" (Simplest — No Firebase Needed)

1. **Create an OAuth Client ID in Google Cloud**:
   - In Google Cloud Console, search **APIs & Services → Credentials**.
   - Click **Configure Consent Screen** → **External** → fill in App Name (`Value Investing Alpha`) and your email → **Save**.
   - Go back to **Credentials → Create Credentials → OAuth client ID**:
     - Application type: **Web application**
     - Authorized JavaScript origins:
       - `http://localhost:8000`
       - `http://localhost:3000`
       - `https://<your-cloud-run-url>`
     - Copy the generated **Client ID** (e.g. `123456789-abc.apps.googleusercontent.com`).
2. **Add `GOOGLE_CLIENT_ID` to `.env` & Cloud Run**:
   - Set `GOOGLE_CLIENT_ID` in Cloud Run environment variables (and `.env` locally).
   - Add `VITE_GOOGLE_CLIENT_ID` so the React frontend can render the official **Sign in with Google** button.
3. **Backend Verification Endpoint (`POST /api/auth/google`)**:
   - Install `google-auth` in `requirements.txt`.
   - Frontend sends the Google ID token (`credential`) to `POST /api/auth/google`.
   - Backend verifies the token with `google.oauth2.id_token.verify_oauth2_token(token, requests.Request(), GOOGLE_CLIENT_ID)`, extracts `email` & `name`, creates or fetches the user in `users.json` (or Firestore/Supabase later), and issues your existing app JWT (`alpha_token`)!
4. **Future Expansion**:
   - Because all users still receive your app's standard JWT (`FREE` / `PRO` tier claims), you can later attach Stripe subscriptions or saved watchlists to `user.email` without changing how login works.

### Option B: Firebase Authentication ($0 Cost — Spark Plan, 50,000 MAU Free)

Firebase Authentication lets visitors sign in with **Google** at **$0/month** on the Spark (Free) plan (up to 50,000 monthly active users).

To keep things simple, this guide splits the work into **3 places**:

1. **What is already in your Repo Code** (nothing to code—just push to GitHub)
2. **What you do in Firebase Console** (website setup)
3. **What you do in Google Cloud Console** (connecting your build so the live website sees your Firebase config)

---

#### Step 1: What Is Already Implemented in Your Repo Code

The following files are **already wired up** in this repository—you do **not** need to write or copy-paste this code:

- **Frontend (`frontend/`)**:
  - `firebase` is installed in `frontend/package.json`.
  - `frontend/src/firebase.ts` initializes Firebase using `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`.
  - `frontend/src/components/AuthModal.tsx` routes **both** Email/Password (`CREATE ACCOUNT` / `ENTER TERMINAL`) and **SIGN IN WITH GOOGLE** through Firebase, gets the Firebase ID token, and sends it to `/api/auth/firebase`. (When Firebase is not configured locally, it falls back to `/api/auth/login` and `/api/auth/register`.)
- **Backend (`src/api/`)**:
  - `firebase-admin` is listed in `requirements.txt`.
  - `src/api/routes/auth.py` exposes `POST /api/auth/firebase`, verifies the Firebase ID token using Google Cloud's built-in Application Default Credentials (no JSON key file needed), and returns your terminal's JWT session token.
- **Container Build (`Dockerfile`)**:
  - `Dockerfile` accepts `VITE_FIREBASE_*` build arguments and bakes them into the React bundle during `npm run build`.

---

#### Step 2: What You Do in Firebase Console (`console.firebase.google.com`)

1. **Link Firebase to Your Existing GCP Project**:
   - Go to [console.firebase.google.com](https://console.firebase.google.com/) → **Add project**.
   - Select your existing `value-investing-alpha` GCP project from the dropdown → **Continue** → **Confirm** (stay on the **Spark / Free** plan).
2. **Enable Google & Email/Password Sign-In**:
   - In the left menu, go to **Build → Authentication → Get started**.
   - Under **Sign-in method**, click **Google** → toggle **Enable** → pick your support email → **Save**.
   - Click **Add new provider → Email/Password** → toggle **Enable** → **Save** (so users who register with email/password are also stored permanently in Firebase instead of `users.json`).
3. **Allow Your Cloud Run Website URL**:
   - Still inside **Authentication**, open the **Settings** tab → **Authorized domains** → **Add domain**.
   - Paste your Cloud Run hostname **without** `https://` (for example: `value-investing-alpha-721512730512.europe-west1.run.app`).
   - *(Note: `localhost` is already allowed by default for local testing.)*
4. **Get Your Web App Config**:
   - Click the **gear icon** (top-left) → **Project settings** → scroll down to **Your apps**.
   - If you haven't created a Web app yet, click the **`</>` (Web)** icon, name it `Value Investing Alpha Web`, and click **Register app**.
   - Copy the 4 values from `firebaseConfig`:
     - `apiKey`
     - `authDomain`
     - `projectId`
     - `appId`

---

#### Step 3: Connect Your Config (Local + Google Cloud)

> **Why `.env` alone is not enough for Cloud Run:**
> Your local `.env` file is listed in `.gitignore` and `.dockerignore`, so it is **never** uploaded to GitHub or Google Cloud.
> In addition, React/Vite bakes `VITE_*` variables into the JavaScript files **while building the Docker image** (Cloud Build), **not** when the server starts up (Cloud Run runtime variables).

1. **For Local Testing** (on your Mac):

   - Put the 4 values in your local `.env` file:
     ```env
     VITE_FIREBASE_API_KEY=your-api-key
     VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
     VITE_FIREBASE_PROJECT_ID=your-project-id
     VITE_FIREBASE_APP_ID=your-app-id
     ```
2. **For Live Cloud Run** (choose **one** of these two options):

   - **Option 1 (Easiest for Beginners — 1-Minute Fallback in Code)**:
     Firebase's `apiKey`, `authDomain`, `projectId`, and `appId` are **public client identifiers** (every website visitor's browser sees them anyway; security is enforced by **Authorized domains** in Firebase). You can paste them as fallback defaults directly in `frontend/src/firebase.ts`:
     ```ts
     const firebaseConfig = {
       apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "YOUR_API_KEY",
       authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "YOUR_AUTH_DOMAIN",
       projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "YOUR_PROJECT_ID",
       appId: import.meta.env.VITE_FIREBASE_APP_ID || "YOUR_APP_ID",
     };
     ```

     Then just `git add`, `git commit`, and `git push origin main`!
   - **Option 2 (Using Cloud Build Substitution Variables + `cloudbuild.yaml`)**:
     A `cloudbuild.yaml` file is already included in the root of this repository. To use your Cloud Build Substitution variables:
     1. In Google Cloud Console, go to **Cloud Build → Settings** and make sure **Cloud Run Admin** and **Service Account User** are **Enabled** (so Cloud Build is allowed to deploy to Cloud Run).
     2. Go to **Cloud Build → Triggers** → click **Edit** on your trigger.
     3. Under **Configuration → Type**, switch from **Dockerfile** to **Cloud Build configuration file (yaml or json)** and set Location to **Repository** → `/cloudbuild.yaml`.
     4. Under **Substitution variables**, ensure these 4 variables are set (exact names with leading underscore):
        - `_VITE_FIREBASE_API_KEY`
        - `_VITE_FIREBASE_AUTH_DOMAIN`
        - `_VITE_FIREBASE_PROJECT_ID`
        - `_VITE_FIREBASE_APP_ID`
          *(If your Cloud Run service is not in `europe-west1`, also add `_REGION`.)*
     5. Click **Save**.
3. **Deploy**:

   - Run `git push origin main`.
   - Wait ~3–4 minutes for Cloud Build to finish, then open your live Cloud Run URL, click **LOGIN**, and click **SIGN IN WITH GOOGLE**.

---

## Known Security / Auth Gaps (Status Update)

- **Unauthenticated Data & Superinvestor (13F) API Access** (Resolved in code — Issue `#20`):
  - `src/api/routes/screener.py`, `src/api/routes/company.py`, and `src/api/routes/superinvestors.py` now share the `require_data_user` router dependency, and `frontend/` attaches `Authorization: Bearer <token>` on all API calls and CSV/Excel exports.
  - Set `REQUIRE_AUTH_FOR_DATA=true`, `REQUIRE_ADMIN_APPROVAL=true`, `DISABLE_DEMO_USER=true`, and `ADMIN_EMAILS=<your-email>` in Cloud Run environment variables to enforce fail-closed access in production.
  - See [USER_MANAGEMENT_AND_MONETIZATION_SETUP.md](USER_MANAGEMENT_AND_MONETIZATION_SETUP.md) for the approval workflow and verified **Blaze → Spark** billing warning.

## Weekly `company_data.csv` Reload Reliability (Issue #22)

- Both `src/api/routes/screener.py` and `src/api/routes/health.py` now use the shared resilient CSV loader (`src/utils/storage.py`: `read_company_data_frame` / `read_company_data_csv`):
  - Tracks `(st_ino, st_mtime_ns, st_size)` so overwritten CSVs reload immediately without stale caches.
  - Retries up to 3 times on `OSError` / `ESTALE` / mid-upload empty files (common on GCS FUSE overwrites).
  - Auto-tries `utf-8-sig`, `utf-8`, `cp1252`, `latin-1`, auto-detects `,` / `;` / `\t` delimiters, and falls back to `on_bad_lines="skip"` instead of discarding all rows into the 4-stock sample fallback.
  - Preserves the last-known-good DataFrame per path on transient overwrite errors and exposes `valid_tickers_count`, `cache_mtime`, `csv_encoding`, `csv_delimiter`, `columns_preview`, `using_last_known_good`, and `load_error` in `/health/storage`.

---

## 4. Quick Checklist

- [ ]  Activate $300 GCP credits + set $5/month budget alert
- [ ]  Enable Cloud Run, Cloud Build, Artifact Registry APIs
- [ ]  Create Cloud Run service connected to `gp1981/Value_Investing_Alpha` (`main` branch, `/Dockerfile`)
- [ ]  Set `EDGAR_IDENTITY`, `EDGAR_LOCAL_DATA_DIR=/tmp/edgar_data`, `EDGAR_CACHE_DIR=/tmp/edgar_cache`, `JWT_SECRET`
- [ ]  Test live Cloud Run URL, then create OAuth Client ID when ready to wire up `POST /api/auth/google`
