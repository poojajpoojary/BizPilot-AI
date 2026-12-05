import hashlib
import hmac
import secrets

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserSession
from app.schemas import (
    RegisterRequest,
    LoginRequest,
    AuthResponse,
    PasswordResetRequest,
)


router = APIRouter(prefix="/auth", tags=["Authentication"])

security = HTTPBearer(auto_error=False)

SESSION_DAYS = 7
PBKDF2_ITERATIONS = 600_000


# --------------------------------------------------
# PASSWORD SECURITY
# --------------------------------------------------

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)

    password_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )

    return f"{PBKDF2_ITERATIONS}${salt.hex()}${password_hash.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        iterations, salt_hex, hash_hex = stored_hash.split("$")

        actual_hash = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            bytes.fromhex(salt_hex),
            int(iterations),
        )

        return hmac.compare_digest(
            actual_hash,
            bytes.fromhex(hash_hex),
        )

    except (ValueError, TypeError):
        return False


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


# --------------------------------------------------
# CURRENT USER
# --------------------------------------------------

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please log in to continue",
        )

    token_digest = hash_token(credentials.credentials)

    user_session = (
        db.query(UserSession)
        .filter(
            UserSession.token_hash == token_digest,
            UserSession.expires_at > datetime.utcnow(),
        )
        .first()
    )

    if user_session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired login session",
        )

    user = db.query(User).filter(
        User.id == user_session.user_id
    ).first()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found",
        )

    return user


# --------------------------------------------------
# ROLE PROTECTION
# --------------------------------------------------

def require_owner(
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "owner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Owner access required",
        )

    return current_user


def require_customer(
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "customer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Customer access required",
        )

    return current_user


# --------------------------------------------------
# CREATE SESSION
# --------------------------------------------------

def create_user_session(user: User, db: Session):
    token = secrets.token_urlsafe(32)

    user_session = UserSession(
        user_id=user.id,
        token_hash=hash_token(token),
        expires_at=datetime.utcnow() + timedelta(days=SESSION_DAYS),
    )

    db.add(user_session)
    db.commit()

    return token


def create_auth_response(user: User, token: str):
    return AuthResponse(
        access_token=token,
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
    )


# --------------------------------------------------
# REGISTER
# --------------------------------------------------

@router.post("/register", response_model=AuthResponse)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
):
    existing_user = db.query(User).filter(
        User.email == data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    if data.role == "owner":
        existing_owner = db.query(User).filter(
            User.role == "owner"
        ).first()

        if existing_owner:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="An owner account already exists. Please log in.",
            )

    user = User(
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=data.role,
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_user_session(user, db)

    return create_auth_response(user, token)


# --------------------------------------------------
# LOGIN
# --------------------------------------------------

@router.post("/login", response_model=AuthResponse)
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(
        User.email == data.email
    ).first()

    if user is None or not verify_password(
        data.password,
        user.password_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    if data.role and user.role != data.role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This account is registered as a {user.role}.",
        )

    token = create_user_session(user, db)

    return create_auth_response(user, token)


# --------------------------------------------------
# LOGOUT
# --------------------------------------------------

@router.post("/logout")
def logout(
    current_user: User = Depends(get_current_user),
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    token_digest = hash_token(credentials.credentials)

    db.query(UserSession).filter(
        UserSession.token_hash == token_digest,
        UserSession.user_id == current_user.id,
    ).delete()

    db.commit()

    return {"message": "Logged out successfully"}


# --------------------------------------------------
# CURRENT ACCOUNT
# --------------------------------------------------

@router.get("/me")
def get_me(
    current_user: User = Depends(get_current_user),
):
    return {
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "role": current_user.role,
    }


# --------------------------------------------------
# CHANGE PASSWORD
# --------------------------------------------------

@router.post("/reset-password")
def reset_password(
    data: PasswordResetRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(
        data.current_password,
        current_user.password_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    current_user.password_hash = hash_password(data.new_password)

    # Invalidate all existing sessions
    db.query(UserSession).filter(
        UserSession.user_id == current_user.id
    ).delete()

    db.commit()

    return {
        "message": "Password changed successfully. Please log in again."
    }