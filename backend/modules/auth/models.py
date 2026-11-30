from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, String
from core.database import Base


class UserModel(Base):
    __tablename__ = "users"

    id = Column(String(50), primary_key=True, index=True)
    email = Column(String(100), unique=True, nullable=False, index=True)
    full_name = Column(String(100), nullable=False)
    department = Column(String(100), nullable=False)
    account_status = Column(String(20), default="ACTIVE", nullable=False)  # ACTIVE, LOCKED, SUSPENDED
    mfa_enrolled = Column(Boolean, default=True, nullable=False)
    manager_email = Column(String(100), nullable=False)
    password_hash = Column(String(255), nullable=True)
    role = Column(String(20), default="EMPLOYEE", nullable=False)  # EMPLOYEE, IT_AGENT
    created_at = Column(DateTime, default=datetime.utcnow)
