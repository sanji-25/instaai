import logging
import os
import secrets
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import HTTPException, Request

logger = logging.getLogger(__name__)

JWT_ALGORITHM = "HS256"
_EPHEMERAL_DEV_SECRET: str | None = None


def get_jwt_secret() -> str:
    global _EPHEMERAL_DEV_SECRET
    secret = os.environ.get("JWT_SECRET", "").strip()
    if secret:
        return secret
    if os.environ.get("VERCEL"):
        raise RuntimeError("JWT_SECRET environment variable must be configured in production")
    if _EPHEMERAL_DEV_SECRET is None:
        logger.warning("JWT_SECRET not set; generating ephemeral secret for local development")
        _EPHEMERAL_DEV_SECRET = secrets.token_urlsafe(32)
    return _EPHEMERAL_DEV_SECRET


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
        "type": "access",
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh",
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def decode_token(token: str, expected_type: str) -> dict:
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    if payload.get("type") != expected_type:
        raise HTTPException(status_code=401, detail="Invalid token type")
    return payload


async def get_current_user(request: Request, store) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    payload = decode_token(token, "access")
    user = await store.get_user_by_id(payload["sub"])
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    user_copy = dict(user)
    user_copy.pop("password_hash", None)
    return user_copy


async def seed_admin(store) -> None:
    """Seed the default admin user when absent (without writing plaintext creds to disk)."""
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@thafam.com").strip().lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    if not admin_email or not admin_password:
        return

    existing = await store.get_user_by_email(admin_email)
    if existing is None:
        hashed = hash_password(admin_password)
        await store.create_user(
            {
                "email": admin_email,
                "password_hash": hashed,
                "name": "Admin",
                "role": "admin",
                "created_at": datetime.now(timezone.utc),
            }
        )
        logger.info("Admin user seeded: %s", admin_email)
    elif os.environ.get("ADMIN_PASSWORD") and not verify_password(admin_password, existing["password_hash"]):
        await store.update_user_password(admin_email, hash_password(admin_password))
        logger.info("Admin password synced from environment: %s", admin_email)
