from typing import Optional
from sqlalchemy.orm import Session
from modules.auth.models import UserModel


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_email(self, email: str) -> Optional[UserModel]:
        return self.db.query(UserModel).filter(UserModel.email == email.lower()).first()

    def get_by_id(self, user_id: str) -> Optional[UserModel]:
        return self.db.query(UserModel).filter(UserModel.id == user_id).first()

    def update_status(self, email: str, new_status: str) -> Optional[UserModel]:
        user = self.get_by_email(email)
        if not user:
            return None
        user.account_status = new_status.upper()
        self.db.commit()
        self.db.refresh(user)
        return user
