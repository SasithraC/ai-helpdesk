from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from core.database import get_db
from core.security import ROLE_IT_AGENT, get_current_user
from modules.tickets.repository import TicketRepository
from modules.tickets.schemas import EscalateRequest, JsonPatchOp, TicketCreate, TicketResponse
from modules.tickets.utils import build_patch, get_ticket_for_user

# Every ticket route needs a logged-in user
router = APIRouter(prefix="/tickets", tags=["Tickets & Incidents"])


@router.get("", response_model=List[TicketResponse])
def list_tickets(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    """IT agents get every ticket, employees get only their own. Optional status & priority filters."""
    requester_email = None if user.role == ROLE_IT_AGENT else user.email
    tickets = TicketRepository(db).get_all(status=status, priority=priority, requester_email=requester_email)
    return [TicketResponse.from_orm_with_links(t) for t in tickets]


@router.post("", response_model=TicketResponse, status_code=status.HTTP_201_CREATED)
def create_ticket(req: TicketCreate, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Raise a new IT ticket for the logged-in user."""
    ticket = TicketRepository(db).create(
        title=req.title,
        description=req.description,
        category=req.category,
        priority=req.priority,
        requester_email=user.email,
        requester_name=user.full_name,
        department=user.department,
    )
    return TicketResponse.from_orm_with_links(ticket)


@router.get("/{ticket_id}", response_model=TicketResponse)
def get_ticket(ticket_id: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Retrieve details for a single ticket with dynamic HATEOAS links."""
    return TicketResponse.from_orm_with_links(get_ticket_for_user(db, ticket_id, user))


@router.patch("/{ticket_id}", response_model=TicketResponse)
def patch_ticket(
    ticket_id: str,
    patch_ops: List[JsonPatchOp],
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    """Apply RFC 6902 JSON Patch operations to a ticket atomically."""
    get_ticket_for_user(db, ticket_id, user)
    raw_ops = [op.model_dump(by_alias=True, exclude_none=True) for op in patch_ops]
    try:
        updated = TicketRepository(db).apply_json_patch(ticket_id, raw_ops)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"Invalid JSON Patch: {e}")
    return TicketResponse.from_orm_with_links(updated)


@router.post("/{ticket_id}/reopen", response_model=TicketResponse)
def reopen_ticket(ticket_id: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Reopen a previously resolved ticket."""
    get_ticket_for_user(db, ticket_id, user)
    updated = TicketRepository(db).apply_json_patch(ticket_id, build_patch('reopen'))
    return TicketResponse.from_orm_with_links(updated)


@router.post("/{ticket_id}/escalate", response_model=TicketResponse)
def escalate_ticket(
    ticket_id: str, req: EscalateRequest, db: Session = Depends(get_db), user=Depends(get_current_user)
):
    """Escalate a ticket to Tier-2 Engineering."""
    get_ticket_for_user(db, ticket_id, user)
    updated = TicketRepository(db).apply_json_patch(ticket_id, build_patch('escalate', reason=req.reason))
    return TicketResponse.from_orm_with_links(updated)
