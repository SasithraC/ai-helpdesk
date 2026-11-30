from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from core.database import get_db
from core.security import get_current_user, require_it_agent
from modules.documents.repository import DocumentRepository
from modules.documents.schemas import DocumentResponse, DocumentTextResponse
from modules.documents.service import delete_document as svc_delete
from modules.documents.service import read_document_text
from modules.documents.service import upload_document as svc_upload

# Any logged-in user can read runbooks; only IT agents can upload or delete them
router = APIRouter(prefix="/documents", tags=["Knowledge Base & Runbooks"], dependencies=[Depends(get_current_user)])


def _get_or_404(db: Session, doc_id: str):
    doc = DocumentRepository(db).get_by_id(doc_id)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Document {doc_id} not found")
    return doc


@router.get("", response_model=List[DocumentResponse])
def list_documents(db: Session = Depends(get_db)):
    """List all IT runbooks with HATEOAS links."""
    repo = DocumentRepository(db)
    return [DocumentResponse.from_orm_with_links(d) for d in repo.get_all()]


@router.get("/{doc_id}", response_model=DocumentResponse)
def get_document(doc_id: str, db: Session = Depends(get_db)):
    """Get the details of a specific runbook."""
    return DocumentResponse.from_orm_with_links(_get_or_404(db, doc_id))


@router.get("/{doc_id}/text", response_model=DocumentTextResponse)
def get_document_text(doc_id: str, db: Session = Depends(get_db)):
    """Get the readable text of a runbook (read from the stored file)."""
    doc = _get_or_404(db, doc_id)
    return DocumentTextResponse(id=doc.id, content=read_document_text(doc))


@router.get("/{doc_id}/file")
def get_document_file(doc_id: str, db: Session = Depends(get_db)):
    """Download / open the original file (PDF, DOCX, markdown)."""
    doc = _get_or_404(db, doc_id)
    if not Path(doc.file_path).exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"File for document {doc_id} is missing on disk")
    return FileResponse(doc.file_path, media_type=doc.mime_type, filename=doc.filename, content_disposition_type="inline")


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    category: str = Form(default="General"),
    db: Session = Depends(get_db),
    _=Depends(require_it_agent),
):
    """Upload a new runbook/SOP (markdown, PDF, DOCX, TXT)."""
    raw_bytes = await file.read()
    saved = svc_upload(db, raw_bytes, file.filename or "", category)
    return DocumentResponse.from_orm_with_links(saved)


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(doc_id: str, db: Session = Depends(get_db), _=Depends(require_it_agent)):
    """Delete a runbook from Pinecone, disk and the database."""
    svc_delete(db, doc_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
