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

### B. Manually Add a User (Invite-Only / Pre-Approved)
1. In **Firebase Console → Authentication → Users**, click **Add user** to create an email/password account manually.
2. If you want **Google Sign-In to be invite-only** (so random visitors cannot enter even with a Google account):
   - Add an `ALLOWED_EMAILS` environment variable in Cloud Run (comma-separated, e.g. `alice@gmail.com,bob@gmail.com`) or store approved emails in **Cloud Firestore** (included in Firebase's **$0 Spark Free** tier: 1 GiB storage, 50,000 reads/day).
   - In `src/api/routes/auth.py` inside `firebase_login`, reject any email not in that list with HTTP `403 Forbidden`.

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
