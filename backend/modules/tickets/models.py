from datetime import datetime
from sqlalchemy import Column, DateTime, String, Text
from core.database import Base


class TicketModel(Base):
    __tablename__ = "tickets"

    id = Column(String(50), primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(50), nullable=False, index=True)
    priority = Column(String(20), nullable=False, index=True)  # LOW, MEDIUM, HIGH, CRITICAL
    status = Column(String(20), nullable=False, index=True)    # OPEN, IN_PROGRESS, RESOLVED, ESCALATED
    requester_email = Column(String(100), nullable=False, index=True)
    requester_name = Column(String(100), nullable=False)
    department = Column(String(100), nullable=False)
    resolution_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
