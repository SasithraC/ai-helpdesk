import glob
import os
from sqlalchemy.orm import Session

from modules.ai.rag_service import rag_service
from modules.documents.repository import DocumentRepository
from modules.documents.service import derive_title

CATEGORY_MAP = {
    "vpn": "Network",
    "mfa": "IAM",
    "wifi": "Network",
    "software": "Software",
    "hardware": "Hardware",
}

DOC_IDS = {
    "vpn_troubleshooting_guide.md": "DOC-RUN-001",
    "active_directory_mfa_policy.md": "DOC-RUN-002",
    "wifi_enterprise_8021x.md": "DOC-RUN-003",
    "software_approval_catalog.md": "DOC-RUN-004",
    "hardware_battery_diagnostics.md": "DOC-RUN-005",
}


def seed_documents(db: Session, runbooks_dir: str = "storage/runbooks") -> int:
    """Saves the sample runbooks in storage/runbooks/*.md to the DB and Pinecone (skips existing)."""
    repo = DocumentRepository(db)
    seeded_count = 0

    for file_path in sorted(glob.glob(os.path.join(runbooks_dir, "*.md"))):
        filename = os.path.basename(file_path)
        if repo.get_by_filename(filename):
            continue

        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()

        category = next((v for k, v in CATEGORY_MAP.items() if k in filename.lower()), "General")

        saved = repo.save(
            doc_id=DOC_IDS.get(filename, f"DOC-SEED-{seeded_count + 1:03d}"),
            title=derive_title(filename, content),
            filename=filename,
            category=category,
            file_size_bytes=os.path.getsize(file_path),
            mime_type="text/markdown",
            file_path=file_path.replace("\\", "/"),
        )
        rag_service.add_document(saved, content)
        seeded_count += 1

    print(f"[Documents Module] Seeded {seeded_count} new IT runbooks into the database and Pinecone.")
    return seeded_count
