import secrets
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from typing import List, Literal, Optional
from src.api.auth import (
    register_user,
    get_user_by_email,
    verify_password,
    create_access_token,
    decode_access_token,
    initialize_default_users,
    list_users,
    update_user_approval,
)
from src.api.approval import (
    check_firebase_approval,
    get_admin_emails,
    get_approved_emails,
    is_admin_email,
    is_approval_required_for_local,
    is_data_auth_required,
    is_firestore_approval_enabled,
    list_firestore_approval_records,
    notify_pending_access_request,
    set_firestore_user_approval,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
security = HTTPBearer(auto_error=False)

initialize_default_users()


class UserRegisterRequest(BaseModel):
    email: str = Field(..., pattern=r"^[^@]+@[^@]+\.[^@]+$", description="Valid email address")
    password: str = Field(min_length=6, description="Password must be at least 6 characters")
    full_name: Optional[str] = "Analyst"


class UserLoginRequest(BaseModel):
    email: str = Field(..., pattern=r"^[^@]+@[^@]+\.[^@]+$", description="Valid email address")
    password: str


class FirebaseAuthRequest(BaseModel):
    id_token: str


class AdminApprovalRequest(BaseModel):
    target: str = Field(..., description="User UID (for Firestore) or email address")
    status: Literal["approved", "pending", "denied"]
    tier: Literal["FREE", "PRO"] = "FREE"
    email: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class UserResponse(BaseModel):
    email: str
    full_name: str
    tier: str
    created_at: str
    status: str = "approved"
    is_admin: bool = False


def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    """Dependency for securing endpoints requiring authentication."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = get_user_by_email(payload["sub"])
    if not user:
        # Support stateless Cloud Run containers where Firebase JWTs carry verified claims
        if payload.get("provider") == "firebase":
            return {
                "email": payload["sub"],
                "full_name": payload.get("name") or payload["sub"].split("@")[0],
                "tier": payload.get("tier", "FREE"),
                "status": "approved",
                "is_admin": bool(payload.get("is_admin") or is_admin_email(payload["sub"])),
                "created_at": payload.get("created_at", ""),
            }
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_optional_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> Optional[dict]:
    """Optional authentication dependency for soft-gating features."""
    if not credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        return None
    return get_user_by_email(payload["sub"])


def require_data_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> Optional[dict]:
    """
    Protect data API routes when REQUIRE_AUTH_FOR_DATA=true.
    Allows unauthenticated local dev / unit tests when false (default).
    """
    if not is_data_auth_required():
        return None
    return get_current_user(credentials)


def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Restrict admin endpoints to emails listed in ADMIN_EMAILS or marked is_admin."""
    if not (current_user.get("is_admin") or is_admin_email(current_user.get("email"))):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required",
        )
    return current_user


@router.post("/register", response_model=TokenResponse)
def register(request: UserRegisterRequest):
    """Register a new user account and return JWT session token (unless approval is required)."""
    clean_email = request.email.lower().strip()
    admin_flag = is_admin_email(clean_email)
    pre_approved = admin_flag or clean_email in get_approved_emails()
    require_approval = is_approval_required_for_local()

    initial_status = "approved" if (not require_approval or pre_approved) else "pending"
    initial_tier = "PRO" if admin_flag else "FREE"

    try:
        user = register_user(
            request.email,
            request.password,
            request.full_name or "",
            status=initial_status,
            tier=initial_tier,
            is_admin=admin_flag,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if initial_status != "approved":
        notify_pending_access_request(clean_email, full_name=request.full_name or "")
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "status": "pending",
                "message": (
                    f"Access request submitted for {clean_email}. "
                    "Your account is locked until an administrator approves your access."
                ),
            },
        )

    token = create_access_token({
        "sub": user["email"],
        "tier": user["tier"],
        "is_admin": admin_flag,
    })
    user_clean = {k: v for k, v in user.items() if k not in ["hashed_password", "salt"]}
    return TokenResponse(access_token=token, user=user_clean)


@router.post("/login", response_model=TokenResponse)
def login(request: UserLoginRequest):
    """Authenticate with email and password to receive JWT session token."""
    user = get_user_by_email(request.email)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not verify_password(request.password, user["hashed_password"], user["salt"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    clean_email = user["email"].lower().strip()
    admin_flag = bool(user.get("is_admin") or is_admin_email(clean_email))
    user_status = str(user.get("status") or "approved").lower()
    if is_approval_required_for_local() and not admin_flag and clean_email not in get_approved_emails():
        if user_status != "approved":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "status": user_status,
                    "message": (
                        "Your account access has been denied by an administrator."
                        if user_status == "denied"
                        else f"Your account ({clean_email}) is pending administrator approval."
                    ),
                },
            )

    token = create_access_token({
        "sub": user["email"],
        "tier": user["tier"],
        "is_admin": admin_flag,
    })
    user_clean = {k: v for k, v in user.items() if k not in ["hashed_password", "salt"]}
    return TokenResponse(access_token=token, user=user_clean)


@router.post("/firebase", response_model=TokenResponse)
def firebase_login(request: FirebaseAuthRequest):
    """
    Verify a Firebase ID token (Google Sign-In or Email/Password), enforce the
    admin approval gate, and issue a terminal JWT only for approved users.
    """
    try:
        import firebase_admin
        from firebase_admin import auth as firebase_auth
    except ImportError:
        raise HTTPException(
            status_code=503,
            detail="Firebase authentication is not installed on this server",
        )

    if not firebase_admin._apps:
        firebase_admin.initialize_app()

    try:
        decoded = firebase_auth.verify_id_token(request.id_token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid Firebase ID token")

    uid = str(decoded.get("uid") or decoded.get("sub") or "")
    email = decoded.get("email")
    if not email:
        raise HTTPException(status_code=400, detail="Firebase account has no email address")

    clean_email = email.strip().lower()
    full_name = decoded.get("name") or clean_email.split("@")[0]

    is_approved, approval_status, tier = check_firebase_approval(
        uid=uid,
        email=clean_email,
        full_name=full_name,
        claims=decoded,
    )
    if not is_approved:
        if approval_status == "pending":
            notify_pending_access_request(clean_email, uid=uid, full_name=full_name)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "status": "pending",
                    "message": (
                        f"Your account ({clean_email}) is pending administrator approval. "
                        "You will be able to sign in once approved."
                    ),
                },
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "status": "denied",
                "message": f"Access for {clean_email} has been denied or revoked by an administrator.",
            },
        )

    admin_flag = is_admin_email(clean_email)
    user = get_user_by_email(clean_email)
    if not user:
        user = register_user(
            clean_email,
            secrets.token_urlsafe(32),
            full_name,
            status="approved",
            tier=tier,
            is_admin=admin_flag,
        )
    else:
        user["tier"] = tier
        user["status"] = "approved"
        user["is_admin"] = admin_flag

    token = create_access_token({
        "sub": clean_email,
        "name": user.get("full_name") or full_name,
        "tier": tier,
        "is_admin": admin_flag,
        "provider": "firebase",
        "created_at": user.get("created_at", ""),
    })
    user_clean = {k: v for k, v in user.items() if k not in ["hashed_password", "salt"]}
    user_clean["status"] = "approved"
    user_clean["is_admin"] = admin_flag
    return TokenResponse(access_token=token, user=user_clean)


@router.get("/me", response_model=UserResponse)
def get_profile(current_user: dict = Depends(get_current_user)):
    """Retrieve current logged in user profile and tier."""
    return UserResponse(
        email=current_user["email"],
        full_name=current_user["full_name"],
        tier=current_user["tier"],
        created_at=current_user.get("created_at", ""),
        status=str(current_user.get("status") or "approved"),
        is_admin=bool(current_user.get("is_admin") or is_admin_email(current_user["email"])),
    )


@router.get("/admin/users")
def admin_list_users(_admin: dict = Depends(require_admin)):
    """List approval records (Firestore when enabled, otherwise local users store)."""
    if is_firestore_approval_enabled():
        return {
            "source": "firestore",
            "users": list_firestore_approval_records(),
        }
    return {
        "source": "local",
        "users": list_users(),
    }


@router.post("/admin/approval")
def admin_update_approval(
    request: AdminApprovalRequest,
    _admin: dict = Depends(require_admin),
):
    """Approve, mark pending, or deny a user account."""
    if is_firestore_approval_enabled():
        record = set_firestore_user_approval(
            doc_id=request.target.strip(),
            status=request.status,
            tier=request.tier,
            email=request.email,
        )
        return {"source": "firestore", "record": record}
    try:
        record = update_user_approval(request.target, request.status, request.tier)
        return {"source": "local", "record": record}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
