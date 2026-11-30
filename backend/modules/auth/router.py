from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from core.database import get_db
from core.security import create_access_token, get_current_user, verify_password
from modules.auth.repository import UserRepository
from modules.auth.schemas import LoginRequest, TokenResponse, UserResponse

router = APIRouter(prefix="/auth", tags=["Authentication & JWT"])
users_router = APIRouter(prefix="/users", tags=["Users & Active Directory"])


@router.post("/login", response_model=TokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate with corporate email and password. Returns JWT token."""
    repo = UserRepository(db)
    user = repo.get_by_email(req.email)

    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid corporate email or password"
        )

    if user.account_status == "SUSPENDED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended by IT Security"
        )

    token = create_access_token(data={"sub": user.email, "name": user.full_name, "role": user.role})

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        department=user.department,
        account_status=user.account_status,
        role=user.role,
    )


@router.get("/me", response_model=UserResponse)
def get_me(user=Depends(get_current_user)):
    """Profile of the logged-in user. The frontend calls this on page load to check the saved token is still valid."""
    return user


def _lookup_user(email: str, db: Session):
    user = UserRepository(db).get_by_email(email)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"User {email} not found")
    return user


@router.get("/users/{email}", response_model=UserResponse)
def get_auth_user_by_email(email: str, db: Session = Depends(get_db), _=Depends(get_current_user)):
    """Active Directory employee lookup under /auth/users."""
    return _lookup_user(email, db)


@users_router.get("/{email}", response_model=UserResponse)
def get_user_by_email(email: str, db: Session = Depends(get_db), _=Depends(get_current_user)):
    """Active Directory employee profile lookup under /users/{email} (HATEOAS)."""
    return _lookup_user(email, db)
