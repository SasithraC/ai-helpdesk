from sqlalchemy.orm import Session
from core.security import hash_password
from modules.auth.models import UserModel

DEFAULT_PASSWORD = "Password123!"
DEFAULT_HASH = hash_password(DEFAULT_PASSWORD)

USERS_SEED_DATA = [
    {"id": "EMP-101", "email": "kavitha.m@company.com", "full_name": "Kavitha Murugan", "department": "Payments Engineering", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "suresh.k@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-102", "email": "rahul.sharma@company.com", "full_name": "Rahul Sharma", "department": "DevOps & Cloud", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "anita.desai@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-103", "email": "sarah.jenkins@company.com", "full_name": "Sarah Jenkins", "department": "Product Management", "account_status": "LOCKED", "mfa_enrolled": False, "manager_email": "david.ross@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-104", "email": "aravind.kumar@company.com", "full_name": "Aravind Kumar", "department": "Frontend Engineering", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "suresh.k@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-105", "email": "elena.rostova@company.com", "full_name": "Elena Rostova", "department": "Data Science", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "vikram.patel@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-106", "email": "david.ross@company.com", "full_name": "David Ross", "department": "Product Management", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "ceo@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-107", "email": "priya.nair@company.com", "full_name": "Priya Nair", "department": "People & HR", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "anita.desai@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-108", "email": "michael.chen@company.com", "full_name": "Michael Chen", "department": "Security Operations", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "ciso@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-109", "email": "anita.desai@company.com", "full_name": "Anita Desai", "department": "Infrastructure VP", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "cto@company.com", "password_hash": DEFAULT_HASH},
    {"id": "EMP-110", "email": "alex.vance@company.com", "full_name": "Alex Vance", "department": "QA Automation", "account_status": "SUSPENDED", "mfa_enrolled": False, "manager_email": "suresh.k@company.com", "password_hash": DEFAULT_HASH},
    # IT support staff: can see and work on every ticket
    {"id": "EMP-201", "email": "it.support@company.com", "full_name": "Ravi Kumar", "department": "IT Service Desk", "account_status": "ACTIVE", "mfa_enrolled": True, "manager_email": "anita.desai@company.com", "password_hash": DEFAULT_HASH, "role": "IT_AGENT"},
]


def seed_auth(db: Session) -> int:
    """Populates 10 Active Directory employee profiles."""
    count = 0
    for u in USERS_SEED_DATA:
        existing = db.query(UserModel).filter(UserModel.id == u["id"]).first()
        if existing:
            existing.password_hash = u["password_hash"]
            existing.role = u.get("role", "EMPLOYEE")
        else:
            db.add(UserModel(**u))
            count += 1
    db.commit()
    return count
