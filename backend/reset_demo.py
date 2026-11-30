"""
Puts the demo data back to its starting state. Run before a demo:  python reset_demo.py
- Tickets INC-1001..INC-1030 get their original status / priority / notes back; any other ticket is deleted
- Users get their original account status and role back (e.g. Sarah Jenkins is LOCKED again)
- Uploaded documents are deleted (DB + storage/uploads + Pinecone); the 5 sample runbooks stay
"""
from pathlib import Path

from core.database import SessionLocal
from modules.ai.rag_service import rag_service
from modules.auth.models import UserModel
from modules.auth.seed import USERS_SEED_DATA
from modules.documents.models import DocumentModel
from modules.documents.seed import DOC_IDS
from modules.tickets.models import TicketModel
from modules.tickets.seed import TICKETS_SEED_DATA

TICKET_FIELDS = ("title", "description", "category", "priority", "status", "resolution_notes")


def reset_demo():
    db = SessionLocal()
    try:
        # Tickets
        seed_tickets = {t["id"]: t for t in TICKETS_SEED_DATA}
        deleted_tickets, reset_tickets = [], 0
        for ticket in db.query(TicketModel).all():
            seed = seed_tickets.get(ticket.id)
            if not seed:
                deleted_tickets.append(ticket.id)
                db.delete(ticket)
                continue
            for field in TICKET_FIELDS:
                setattr(ticket, field, seed[field])
            reset_tickets += 1

        # Users
        for seed in USERS_SEED_DATA:
            user = db.query(UserModel).filter(UserModel.id == seed["id"]).first()
            if user:
                user.account_status = seed["account_status"]
                user.role = seed.get("role", "EMPLOYEE")

        # Uploaded documents (keep the 5 sample runbooks)
        deleted_docs = []
        for doc in db.query(DocumentModel).all():
            if doc.id in DOC_IDS.values():
                continue
            rag_service.remove_document(doc.id)
            Path(doc.file_path).unlink(missing_ok=True)
            deleted_docs.append(doc.filename)
            db.delete(doc)

        db.commit()
        print(f"Tickets reset: {reset_tickets} | deleted: {deleted_tickets or 'none'}")
        print(f"Users reset: {len(USERS_SEED_DATA)} (Sarah Jenkins is LOCKED again)")
        print(f"Uploaded documents deleted: {deleted_docs or 'none'}")
        print("Demo data is ready. Tip: log out and in again in the browser; chat history is in the browser and is not reset.")
    finally:
        db.close()


if __name__ == "__main__":
    reset_demo()
