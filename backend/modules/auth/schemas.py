from core.time_utils import UTCDateTime
from pydantic import BaseModel


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str
    full_name: str
    department: str
    account_status: str
    role: str


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    department: str
    account_status: str
    mfa_enrolled: bool
    manager_email: str
    role: str
    created_at: UTCDateTime

    class Config:
        from_attributes = True
