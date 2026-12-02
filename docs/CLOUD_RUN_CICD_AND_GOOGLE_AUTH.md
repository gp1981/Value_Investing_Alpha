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

*(Optional: To include your `output/company_data.csv` screener snapshot in the Cloud Run image, remove `output/*` exclusion for `output/company_data.csv` in `.dockerignore` or upload it to a free-tier Google Cloud Storage bucket and sync at startup.)*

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

### Option B: Firebase Authentication (Best If You Later Add Saved Watchlists / DB)
- Go to [console.firebase.google.com](https://console.firebase.google.com/), link your existing `value-investing-alpha` GCP project, enable **Authentication → Sign-in method → Google**, and use Firebase's **Spark (Free)** plan (50,000 MAU free).

---

## 4. Quick Checklist
- [ ] Activate $300 GCP credits + set $5/month budget alert
- [ ] Enable Cloud Run, Cloud Build, Artifact Registry APIs
- [ ] Create Cloud Run service connected to `gp1981/Value_Investing_Alpha` (`main` branch, `/Dockerfile`)
- [ ] Set `EDGAR_IDENTITY`, `EDGAR_LOCAL_DATA_DIR=/tmp/edgar_data`, `EDGAR_CACHE_DIR=/tmp/edgar_cache`, `JWT_SECRET`
- [ ] Test live Cloud Run URL, then create OAuth Client ID when ready to wire up `POST /api/auth/google`
