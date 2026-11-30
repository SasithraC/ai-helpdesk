from core.database import Base, SessionLocal, engine
from modules.auth.models import UserModel
from modules.auth.seed import seed_auth
from modules.documents.models import DocumentModel
from modules.documents.seed import seed_documents
from modules.tickets.models import TicketModel
from modules.tickets.seed import seed_tickets


def run_all_seeds():
    print("=" * 60)
    print("Initializing Database Schema & Running Modular Seeders...")
    print("=" * 60)

    # 1. Create tables if not present
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        # 2. Seed Users & Auth
        seed_auth(db)

        # 3. Seed Runbooks & Documents (DB + Pinecone)
        seed_documents(db)

        # 4. Seed Incident Tickets
        seed_tickets(db)

        total_users = db.query(UserModel).count()
        total_tickets = db.query(TicketModel).count()
        total_docs = db.query(DocumentModel).count()

        print("=" * 60)
        print("Master Seeding Complete!")
        print(f" - Active Directory Users : {total_users} (Default password: Password123!)")
        print(f" - IT Incident Tickets    : {total_tickets}")
        print(f" - Knowledge Base Runbooks: {total_docs}")
        print("=" * 60)

    finally:
        db.close()


if __name__ == "__main__":
    run_all_seeds()
