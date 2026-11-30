from datetime import datetime
from typing import Any, Dict, List, Optional
import jsonpatch
from sqlalchemy.orm import Session
from modules.tickets.models import TicketModel


class TicketRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_all(
        self, status: Optional[str] = None, priority: Optional[str] = None, requester_email: Optional[str] = None
    ) -> List[TicketModel]:
        query = self.db.query(TicketModel)
        if requester_email:
            query = query.filter(TicketModel.requester_email == requester_email)
        if status:
            query = query.filter(TicketModel.status == status.upper())
        if priority:
            query = query.filter(TicketModel.priority == priority.upper())
        return query.order_by(TicketModel.created_at.desc()).all()

    def get_by_id(self, ticket_id: str) -> Optional[TicketModel]:
        return self.db.query(TicketModel).filter(TicketModel.id == ticket_id).first()

    def _next_ticket_id(self) -> str:
        """INC-1030 -> INC-1031. Finds the highest existing number and adds one."""
        numbers = [int(t.id.split("-")[-1]) for t in self.db.query(TicketModel.id).all() if t.id.split("-")[-1].isdigit()]
        return f"INC-{max(numbers, default=1000) + 1}"

    def create(self, **fields: Any) -> TicketModel:
        now = datetime.utcnow()
        ticket = TicketModel(id=self._next_ticket_id(), status="OPEN", created_at=now, updated_at=now, **fields)
        self.db.add(ticket)
        self.db.commit()
        self.db.refresh(ticket)
        return ticket

    def apply_json_patch(self, ticket_id: str, patch_operations: List[Dict[str, Any]]) -> Optional[TicketModel]:
        
        ticket = self.get_by_id(ticket_id)
        if not ticket:
            return None

        # State as mutable dict
        ticket_dict = {
            "title": ticket.title,
            "description": ticket.description,
            "category": ticket.category,
            "priority": ticket.priority,
            "status": ticket.status,
            "resolution_notes": ticket.resolution_notes or "",
        }

        # Apply RFC 6902 operations
        patch = jsonpatch.JsonPatch(patch_operations)
        patched = patch.apply(ticket_dict)

        # Update model
        ticket.title = patched.get("title", ticket.title)
        ticket.description = patched.get("description", ticket.description)
        ticket.category = patched.get("category", ticket.category)
        ticket.priority = patched.get("priority", ticket.priority)
        ticket.status = patched.get("status", ticket.status)
        ticket.resolution_notes = patched.get("resolution_notes", ticket.resolution_notes)
        ticket.updated_at = datetime.utcnow()

        self.db.commit()
        self.db.refresh(ticket)
        return ticket
