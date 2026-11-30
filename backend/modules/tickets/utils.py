# modules/tickets/utils.py
from typing import List, Dict, Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from core.security import ROLE_IT_AGENT
from modules.tickets.models import TicketModel
from modules.tickets.repository import TicketRepository


def get_ticket_for_user(db: Session, ticket_id: str, user) -> TicketModel:
    """Returns the ticket if this user may see it: IT agents see every ticket, employees only their own."""
    ticket = TicketRepository(db).get_by_id(ticket_id)
    if not ticket or (user.role != ROLE_IT_AGENT and ticket.requester_email != user.email):
        # Same 404 for "doesn't exist" and "not yours", so employees can't guess other people's ticket IDs
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Ticket {ticket_id} not found")
    return ticket


def build_patch(action: str, *, reason: str | None = None) -> List[Dict[str, Any]]:
    """Return a JSON‑Patch list for a given ticket *action*.

    Parameters
    ----------
    action: str
        Supported actions are ``"reopen"`` and ``"escalate"``.
    reason: str | None, optional
        Required only for ``"escalate"`` – the text that explains why the
        ticket is being escalated.
    """
    if action == "reopen":
        return [
            {"op": "replace", "path": "/status", "value": "OPEN"},
            {
                "op": "add",
                "path": "/resolution_notes",
                "value": "Reopened by user request.",
            },
        ]
    if action == "escalate":
        note = (
            f"Escalated to Tier-2. Reason: {reason}" if reason else "Escalated to Tier-2."
        )
        return [
            {"op": "replace", "path": "/status", "value": "ESCALATED"},
            {"op": "replace", "path": "/priority", "value": "CRITICAL"},
            {"op": "add", "path": "/resolution_notes", "value": note},
        ]
    raise ValueError(f"Unsupported ticket action: {action}")
