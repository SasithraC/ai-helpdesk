import io
import os
import uuid
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from modules.ai.rag_service import rag_service
from modules.documents.models import DocumentModel
from modules.documents.repository import DocumentRepository

UPLOAD_DIR = Path("storage/uploads")

# Only these file types can be converted to text, so only these are accepted.
ALLOWED_TYPES = {
    ".md": "text/markdown",
    ".txt": "text/plain",
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def extract_text(data: bytes, extension: str) -> str:
    """Extract plain text from markdown, text, PDF, or DOCX bytes."""
    try:
        if extension == ".pdf":
            from pdfminer.high_level import extract_text as pdf_to_text
            return pdf_to_text(io.BytesIO(data))

        if extension == ".docx":
            from docx import Document as DocxDocument
            return "\n".join(p.text for p in DocxDocument(io.BytesIO(data)).paragraphs)

        return data.decode("utf-8", errors="replace")
    except Exception as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"Could not read text from file: {e}")


def derive_title(filename: str, plain_text: str) -> str:
    """Use the first '# ' heading (markdown) or a short first line (PDF/DOCX) as title, fallback to filename."""
    lines = [line.strip() for line in plain_text.splitlines() if line.strip()]
    for line in lines:
        if line.startswith("# "):
            return line[2:].strip()
    if lines and len(lines[0]) <= 80:
        return lines[0]
    return Path(filename).stem.replace("_", " ").title()


def read_document_text(doc: DocumentModel) -> str:
    """Reads the original file from disk and returns its text."""
    path = Path(doc.file_path)
    if not path.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"File for document {doc.id} is missing on disk")
    return extract_text(path.read_bytes(), path.suffix.lower()).strip()


def upload_document(db: Session, raw_bytes: bytes, filename: str, category: str) -> DocumentModel:
    """
    Full upload pipeline:
    1. Validate file type & size
    2. Check for duplicate filename
    3. Extract plain text
    4. Save original file to disk (storage/uploads)
    5. Save document details + file path to DB
    6. Split text into chunks and store them in Pinecone
    """
    safe_filename = os.path.basename(filename or "uploaded_runbook.md")
    extension = Path(safe_filename).suffix.lower()

    # 1. Validate
    if extension not in ALLOWED_TYPES:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{extension}'. Allowed: {', '.join(ALLOWED_TYPES)}",
        )
    if not raw_bytes:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")

    # 2. Duplicate check
    repo = DocumentRepository(db)
    if repo.get_by_filename(safe_filename):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"File '{safe_filename}' already exists. Delete it first before re-uploading.",
        )

    # 3. Extract text (scanned PDFs have no text layer, so nothing for the AI to read)
    plain_text = extract_text(raw_bytes, extension).strip()
    if not plain_text:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No readable text found in file (scanned PDFs / images are not supported).",
        )

    # 4. Save file to disk. The doc id is used as the file name so two uploads never overwrite each other.
    doc_id = f"DOC-{uuid.uuid4().hex[:6].upper()}"
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    file_path = UPLOAD_DIR / f"{doc_id}{extension}"
    file_path.write_bytes(raw_bytes)

    # 5. Save details to DB
    saved = repo.save(
        doc_id=doc_id,
        title=derive_title(safe_filename, plain_text),
        filename=safe_filename,
        category=category,
        file_size_bytes=len(raw_bytes),
        mime_type=ALLOWED_TYPES[extension],
        file_path=file_path.as_posix(),
    )

    # 6. Store chunks in Pinecone. If this fails, undo steps 4 & 5 so we never keep a document the AI can't search.
    try:
        rag_service.add_document(saved, plain_text)
    except Exception as e:
        repo.delete(saved)
        file_path.unlink(missing_ok=True)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, detail=f"Could not index document in Pinecone: {e}")

    return saved


def delete_document(db: Session, doc_id: str) -> None:
    """Removes a document from Pinecone, disk and DB."""
    repo = DocumentRepository(db)
    doc = repo.get_by_id(doc_id)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Document {doc_id} not found")

    rag_service.remove_document(doc_id)
    Path(doc.file_path).unlink(missing_ok=True)
    repo.delete(doc)
