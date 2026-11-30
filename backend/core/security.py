import hashlib
from datetime import datetime, timedelta
from typing import Optional
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from core.config import settings
from core.database import get_db

ROLE_EMPLOYEE = "EMPLOYEE"
ROLE_IT_AGENT = "IT_AGENT"

JWT_SECRET_KEY = settings.JWT_SECRET_KEY
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

security = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = "helpdesk_salt_2026"
    return hashlib.sha256(f"{salt}{password}".encode("utf-8")).hexdigest()


def verify_password(plain_password: str, hashed_password: Optional[str]) -> bool:
    """Verifies plain password against stored hash."""
    if not hashed_password:
        return False
    return hash_password(plain_password) == hashed_password


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Generates a signed JWT access token."""
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire, "iat": datetime.utcnow()})
    return jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[dict]:
    """Decodes and validates a JWT token."""
    try:
        return jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None


def get_current_user_email(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> str:
    """FastAPI dependency to extract verified email from JWT token."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Header with Bearer Token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired JWT Token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return payload["sub"]


def get_current_user(email: str = Depends(get_current_user_email), db: Session = Depends(get_db)):
    """FastAPI dependency: the logged-in user (from the JWT token). Add it to any route that needs login."""
    from modules.auth.repository import UserRepository

    user = UserRepository(db).get_by_email(email)
    if not user or user.account_status == "SUSPENDED":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User is not allowed to log in")
    return user


def require_it_agent(user=Depends(get_current_user)):
    """FastAPI dependency: only IT support staff can use the route."""
    if user.role != ROLE_IT_AGENT:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only IT support staff can do this")
    return user
