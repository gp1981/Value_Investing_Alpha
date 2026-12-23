"""
Admin approval gate for Value Investing Alpha.

Supports zero-cost Firebase Spark-compatible approval without requiring
Identity Platform blocking functions or Cloud Functions:
  1. ADMIN_EMAILS      (comma-separated env var; always approved + admin privileges)
  2. APPROVED_EMAILS   (comma-separated env var; instant zero-infra allowlist)
  3. Firebase custom claims (`approved: true`)
  4. Optional Cloud Firestore `approved_users/{uid}` (or `{email}` pre-approval doc)
     when `APPROVAL_MODE=firestore` or `USE_FIRESTORE_APPROVAL=true`.

Because FastAPI serves all application data (not client-side Firestore),
Firestore Security Rules should deny all direct client access (`allow read, write: if false;`).
"""

from datetime import datetime, timezone
import json
import logging
import os
import threading
import urllib.request
from typing import Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)


def _parse_bool(value: Optional[str], default: bool) -> bool:
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def _parse_email_set(env_var: str) -> set[str]:
    raw = os.getenv(env_var, "")
    return {
        item.strip().lower()
        for item in raw.split(",")
        if item.strip()
    }


def get_admin_emails() -> set[str]:
    return _parse_email_set("ADMIN_EMAILS")


def get_approved_emails() -> set[str]:
    return _parse_email_set("APPROVED_EMAILS")


def is_admin_email(email: Optional[str]) -> bool:
    if not email:
        return False
    return email.strip().lower() in get_admin_emails()


def is_approval_required_for_firebase() -> bool:
    """Fail-closed default for Firebase Sign-In / Registration."""
    return _parse_bool(os.getenv("REQUIRE_ADMIN_APPROVAL"), default=True)


def is_approval_required_for_local() -> bool:
    """Local non-Firebase auth requires approval only when explicitly enabled."""
    return _parse_bool(os.getenv("REQUIRE_ADMIN_APPROVAL"), default=False)


def is_data_auth_required() -> bool:
    """When true, screener/company/superinvestor routes require a valid terminal JWT."""
    return _parse_bool(os.getenv("REQUIRE_AUTH_FOR_DATA"), default=False)


def is_firestore_approval_enabled() -> bool:
    mode = os.getenv("APPROVAL_MODE", "").strip().lower()
    if mode == "firestore":
        return True
    return _parse_bool(os.getenv("USE_FIRESTORE_APPROVAL"), default=False)


def _get_firestore_client():
    import firebase_admin
    from firebase_admin import firestore

    if not firebase_admin._apps:
        firebase_admin.initialize_app()
    return firestore.client()


def check_firebase_approval(
    uid: str,
    email: str,
    full_name: str = "",
    claims: Optional[dict] = None,
) -> Tuple[bool, str, str]:
    """
    Determine whether a Firebase-authenticated user is approved to access the terminal.

    Returns (is_approved, status, tier), where status is 'approved', 'pending', or 'denied'.
    """
    clean_email = email.strip().lower()
    if not is_approval_required_for_firebase():
        return True, "approved", "PRO" if is_admin_email(clean_email) else "FREE"

    if clean_email in get_admin_emails():
        return True, "approved", "PRO"

    if clean_email in get_approved_emails():
        return True, "approved", "FREE"

    if claims and claims.get("approved") is True:
        tier = str(claims.get("tier") or "FREE").upper()
        return True, "approved", tier if tier in ("FREE", "PRO") else "FREE"

    if is_firestore_approval_enabled():
        collection_name = os.getenv("FIRESTORE_APPROVAL_COLLECTION", "approved_users").strip() or "approved_users"
        try:
            db = _get_firestore_client()
            col = db.collection(collection_name)

            # 1. Check UID document first
            uid_ref = col.document(uid)
            uid_doc = uid_ref.get()
            if uid_doc.exists:
                data = uid_doc.to_dict() or {}
                status = str(data.get("status") or ("approved" if data.get("approved") is True else "pending")).lower()
                tier = str(data.get("tier") or "FREE").upper()
                if status == "approved":
                    return True, "approved", tier if tier in ("FREE", "PRO") else "FREE"
                if status in ("denied", "revoked", "blocked"):
                    return False, "denied", "FREE"
                return False, "pending", "FREE"

            # 2. Check pre-approved email document (allows admin to pre-approve before first sign-in)
            email_doc = col.document(clean_email).get()
            if email_doc.exists:
                data = email_doc.to_dict() or {}
                status = str(data.get("status") or ("approved" if data.get("approved") is True else "pending")).lower()
                tier = str(data.get("tier") or "FREE").upper()
                if status == "approved":
                    uid_ref.set({
                        "uid": uid,
                        "email": clean_email,
                        "full_name": full_name,
                        "status": "approved",
                        "tier": tier if tier in ("FREE", "PRO") else "FREE",
                        "approved_via": "preapproved_email",
                        "approved_at": datetime.now(timezone.utc).isoformat(),
                    }, merge=True)
                    return True, "approved", tier if tier in ("FREE", "PRO") else "FREE"
                if status in ("denied", "revoked", "blocked"):
                    return False, "denied", "FREE"

            # 3. Record pending access request so admin can approve with one click in Console
            uid_ref.set({
                "uid": uid,
                "email": clean_email,
                "full_name": full_name,
                "status": "pending",
                "tier": "FREE",
                "requested_at": datetime.now(timezone.utc).isoformat(),
            }, merge=True)
        except Exception as exc:
            logger.error("Firestore approval check failed for %s (%s): %s", clean_email, uid, exc)
            return False, "pending", "FREE"

    return False, "pending", "FREE"


def notify_pending_access_request(email: str, uid: str = "", full_name: str = "") -> None:
    """Log pending access requests and optionally POST to APPROVAL_WEBHOOK_URL."""
    logger.warning(
        "Pending admin approval request: email=%s full_name=%s uid=%s",
        email,
        full_name or "-",
        uid or "-",
    )
    webhook_url = os.getenv("APPROVAL_WEBHOOK_URL", "").strip()
    if not webhook_url:
        return

    payload = json.dumps({
        "text": (
            f"[Value Investing Alpha] Pending access request: "
            f"{full_name or email} ({email})"
            + (f" [uid: {uid}]" if uid else "")
        )
    }).encode("utf-8")

    def _send():
        try:
            req = urllib.request.Request(
                webhook_url,
                data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=5):
                pass
        except Exception as exc:
            logger.warning("Approval webhook notification failed: %s", exc)

    threading.Thread(target=_send, daemon=True).start()


def list_firestore_approval_records() -> List[Dict]:
    collection_name = os.getenv("FIRESTORE_APPROVAL_COLLECTION", "approved_users").strip() or "approved_users"
    db = _get_firestore_client()
    out: List[Dict] = []
    for doc in db.collection(collection_name).stream():
        data = doc.to_dict() or {}
        data.setdefault("id", doc.id)
        out.append(data)
    return out


def set_firestore_user_approval(
    doc_id: str,
    status: str,
    tier: str = "FREE",
    email: Optional[str] = None,
) -> Dict:
    collection_name = os.getenv("FIRESTORE_APPROVAL_COLLECTION", "approved_users").strip() or "approved_users"
    db = _get_firestore_client()
    record = {
        "status": status,
        "tier": tier,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    if email:
        record["email"] = email.strip().lower()
    if status == "approved":
        record["approved_at"] = datetime.now(timezone.utc).isoformat()
    db.collection(collection_name).document(doc_id).set(record, merge=True)
    record["id"] = doc_id
    return record
