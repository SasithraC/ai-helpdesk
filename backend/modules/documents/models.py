from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String

from core.database import Base


class DocumentModel(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    filename = Column(String, nullable=False, unique=True)
    category = Column(String, default="General")
    file_size_bytes = Column(Integer, default=0)
    mime_type = Column(String, nullable=False, default="text/markdown")
    file_path = Column(String, nullable=False)   # where the original file is stored on disk
    created_at = Column(DateTime, default=datetime.utcnow)
