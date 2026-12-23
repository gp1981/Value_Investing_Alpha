# User Monitoring, Manual Access Control & Automatic Payments Guide

This guide explains how to:
1. **Monitor** everyone who creates an account or signs in.
2. **Manually** grant, block, or upgrade user access (`FREE` vs. `PRO`).
3. **Automatically** grant access or upgrade users after a payment (e.g. Stripe).

---

## 1. How to Monitor Users Who Create Accounts

### Where to Look Today: Firebase Console ($0)
Every user who signs in with **Google** or **Email/Password** is stored permanently in **Firebase Authentication** (even when Cloud Run scales to zero):

1. Go to [console.firebase.google.com](https://console.firebase.google.com/) → select `value-investing-alpha`.
2. In the left menu, click **Build → Authentication → Users**.
3. Here you can see:
   - **Email / Identifier** (every registered user)
   - **Providers** (Google icon, Email/Password, etc.)
   - **Created** date (when they first signed up)
   - **Signed In** date (their latest login)
   - **User UID** (unique permanent ID)

> [!NOTE]
> Your backend also writes a local `users.json` file inside the Cloud Run container, which is **ephemeral** (it resets when Cloud Run redeploys or scales to zero). Always treat **Firebase Authentication** as your permanent source of truth for users.

---

## 2. How to Manually Give or Revoke Access

### A. Block or Delete a User (Already Available Today)
In **Firebase Console → Authentication → Users**:
- Click the **`⋮`** menu on the right side of any user row:
  - **Disable account**: Prevents them from logging in (reversible).
  - **Delete account**: Removes them permanently.

### B. Admin Approval Gate (How to Manage Approvals)

New users can sign up with Google or Email/Password in Firebase Authentication, but their accounts remain locked (`403 Forbidden`, no terminal JWT issued) until an administrator approves them.

Choose either approval workflow below:

1. **Option 1 — Zero-Infra Allowlist (No Firestore Required)**:
   - Set Cloud Run environment variables:
     - `ADMIN_EMAILS=you@example.com` (always approved + admin API access)
     - `APPROVED_EMAILS=alice@example.com,bob@example.com` (comma-separated approved users)
   - Optionally set `APPROVAL_WEBHOOK_URL` (Slack/Discord/generic webhook) to receive notifications when an unapproved user requests access.
2. **Option 2 — No-Redeploy Approval Queue via Firestore (`APPROVAL_MODE=firestore`)**:
   - Enable Cloud Firestore in production mode and apply the deny-all client rules shown in [Section 4](#4-approval-architecture--security-rationale).
   - When an unapproved user attempts to sign in, the backend logs the request, optionally fires `APPROVAL_WEBHOOK_URL`, and creates `approved_users/{uid}` with `{ "status": "pending", "email": "...", "tier": "FREE" }`.
   - In **Firebase Console → Firestore Database**, change `status` to `"approved"` (or `"denied"`) — takes effect immediately with **no redeploy**.
   - To pre-approve someone before their first sign-in, create `approved_users/<lowercase-email>` with `{ "status": "approved", "tier": "FREE" }`.
   - Admins (`ADMIN_EMAILS`) can also list and update approvals via API:
     - `GET /api/auth/admin/users`
     - `POST /api/auth/admin/approval` (`{ "target": "<uid-or-email>", "status": "approved", "tier": "FREE" }`)

> [!TIP]
> See [Section 4](#4-approval-architecture--security-rationale) for the security architecture and [Section 5](#5-firebase-billing-warning-blaze-vs-spark-plan) before changing your Firebase billing plan.

### C. Manually Upgrade a User to `PRO`
When you are ready to separate `FREE` vs. `PRO` features (e.g. unlimited exports, full 10Y XBRL audit, 13F alerts):
1. Enable **Cloud Firestore** in Firebase Console (**Build → Firestore Database → Create database → Start in production mode**, Free Spark tier).
2. Store one document per user in a `users` collection (keyed by email or UID) with `{ "tier": "FREE" }`.
3. To manually give someone `PRO` access, open **Firestore Database** in Firebase Console, click their document, and change `"tier"` from `"FREE"` to `"PRO"` — no code deploy required.
4. *(Alternative)* Use **Firebase Custom Claims** via `firebase_admin.auth.set_custom_user_claims(uid, {"tier": "PRO"})`.

---

## 3. How to Automatically Grant Access After a Payment (Stripe)

The standard, $0-monthly-cost way to automate upgrades is **Stripe Checkout + Webhooks** (Stripe only charges ~2.9% + $0.30 per successful payment):

```text
User clicks "Upgrade to PRO"
  └─▶ Backend creates Stripe Checkout URL (with user's email/UID)
        └─▶ User pays on Stripe's hosted page
              └─▶ Stripe sends signed Webhook to Cloud Run (/api/billing/webhook)
                    └─▶ Backend verifies signature & sets tier = "PRO" in Firestore
```

### Step-by-Step Implementation Plan (When Ready)
1. **Create a Stripe Account** at [stripe.com](https://stripe.com/) and create a **Product** (e.g. `Value Investing Alpha PRO — $19/month`).
2. **Add Stripe Secrets to Cloud Run** (**Variables & Secrets**):
   - `STRIPE_SECRET_KEY` (`sk_live_...` or `sk_test_...`)
   - `STRIPE_WEBHOOK_SECRET` (`whsec_...`)
   - `STRIPE_PRICE_ID` (`price_...`)
3. **Add Two Backend Endpoints (`src/api/routes/billing.py`)**:
   - `POST /api/billing/create-checkout-session`: Requires login (`Depends(get_current_user)`), creates a Stripe Checkout Session with `customer_email=user["email"]`, and returns the Stripe URL for the frontend to redirect to.
   - `POST /api/billing/webhook`: Verifies the Stripe signature header (`stripe.Webhook.construct_event(...)`), listens for:
     - `checkout.session.completed` → sets user `tier = "PRO"` in Firestore.
     - `customer.subscription.deleted` → reverts user `tier = "FREE"` in Firestore.
4. **Refresh User Tier on Login**:
   - In `POST /api/auth/firebase` (`src/api/routes/auth.py`), read the user's current `tier` from Firestore before calling `create_access_token({"sub": email, "tier": tier})`.

---

## 4. Approval Architecture & Security Rationale

### Allow Account Creation + Lock vs. Block Account Creation
| Approach | Spark (Free) Compatible? | Trade-offs |
| :--- | :--- | :--- |
| **Allow creation + lock in FastAPI until approved (Implemented)** | **Yes ($0)** | Works with Google Sign-In and Email/Password on Firebase Spark with zero Cloud Functions or Identity Platform upgrade. Unapproved users see a clear **"Pending Admin Approval"** notice and receive **no JWT**. Trade-off: unapproved sign-ups remain listed in Firebase Auth Users until deleted. |
| **Block account creation before access is granted** | **No** (for Google Sign-In) | Firebase `beforeCreate` blocking functions require upgrading to **Identity Platform + Blaze billing**. Without it, you can only block creation by disabling Google Sign-In and manually creating email/password users in Firebase Console. |

### Why Generic Firestore Security Rules Do Not Protect This App
- The browser client does **not** read application data from Firestore (`frontend/src/firebase.ts` only initializes `firebase/auth`).
- All screener, company, filing, and 13F superinvestor data is served by **FastAPI on Cloud Run**.
- Therefore, client-side Firestore Security Rules checking `approved_users/{uid}` **do not** secure the API endpoints.

### Implemented Backend Gate & Production Guardrails
1. **Single JWT gatekeeper**: FastAPI (`src/api/approval.py` + `POST /api/auth/firebase` in `src/api/routes/auth.py`) verifies Firebase ID tokens and refuses to mint a terminal JWT unless approved.
2. **Deny-all client Firestore rules**: When `APPROVAL_MODE=firestore` is enabled, **only the FastAPI backend (Admin SDK)** reads/writes `approved_users/{uid}` (or pre-approved `approved_users/{email}`), so client Firestore rules should deny all direct access:
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /{document=**} {
         allow read, write: if false;
       }
     }
   }
   ```
3. **Lock data endpoints (`REQUIRE_AUTH_FOR_DATA=true`)**: Enforces Bearer JWT authentication on `/api/screener/*`, `/api/company/*`, and `/api/superinvestors/*` (closing unauthenticated 13F/data access).
4. **Disable demo account (`DISABLE_DEMO_USER=true`)**: Disables the default `analyst@example.com` seed account in production.

---

## 5. Firebase Billing Warning: Blaze vs. Spark Plan

> [!WARNING]
> **Verified for this project:** Downgrading Firebase from **Blaze (pay-as-you-go)** to **Spark (no-cost)** unlinks the Cloud Billing account from the entire underlying Google Cloud project and **will disrupt live services**.

### Impact on Services Used by Value Investing Alpha
- **Cloud Run (`value-investing-alpha`)**: **Requires an active billing account (Blaze).** Stops working / becomes inaccessible on Spark even if usage fits inside the free tier.
- **Cloud Build & Artifact Registry** (`cloudbuild.yaml`): **Require billing** for automated GitHub → Cloud Run builds and container image storage.
- **Cloud Storage non-default bucket (`value-investing-alpha-data` mounted at `/app/output`)**: Non-default GCS buckets require Blaze; downgrading can make the mounted screener dataset inaccessible.
- **Firebase Authentication** (Google + Email/Password): Free up to 50,000 MAU on **both** Spark and Blaze.

### Recommended Admin Checklist
1. **Stay on Blaze** for `value-investing-alpha` — you still pay **$0/month** while usage remains inside the free tiers (Cloud Run scale-to-zero, Cloud Storage 5 GB free, Firebase Auth 50k MAU free, Firestore 50k reads/day free).
2. Keep cost guardrails active: **$5/month budget alert** (50% / 90% / 100%), Cloud Run `min-instances=0`, `max-instances=2`, and CPU allocated only during requests.
3. If you ever *must* move this project to Spark, first migrate or delete dependencies in Google Cloud Console (**Cloud Run**, **Cloud Build**, **Artifact Registry**, and any non-default **Cloud Storage** buckets), or host Spark-only Firebase Auth in a separate GCP project.
