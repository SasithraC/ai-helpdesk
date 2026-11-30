from typing import List, Optional
from sqlalchemy.orm import Session

from modules.documents.models import DocumentModel


class DocumentRepository:
    """Handles CRUD operations on DocumentModel in database."""

    def __init__(self, db: Session):
        self.db = db

    def get_all(self) -> List[DocumentModel]:
        return self.db.query(DocumentModel).order_by(DocumentModel.created_at.desc()).all()

    def get_by_id(self, doc_id: str) -> Optional[DocumentModel]:
        return self.db.query(DocumentModel).filter(DocumentModel.id == doc_id).first()

    def get_by_filename(self, filename: str) -> Optional[DocumentModel]:
        return self.db.query(DocumentModel).filter(DocumentModel.filename == filename).first()

    def save(
        self,
        doc_id: str,
        title: str,
        filename: str,
        category: str,
        file_size_bytes: int,
        mime_type: str,
        file_path: str,
    ) -> DocumentModel:
        model = DocumentModel(
            id=doc_id,
            title=title,
            filename=filename,
            category=category,
            file_size_bytes=file_size_bytes,
            mime_type=mime_type,
            file_path=file_path,
        )
        self.db.add(model)
        self.db.commit()
        self.db.refresh(model)
        return model

    def delete(self, doc: DocumentModel) -> None:
        self.db.delete(doc)
        self.db.commit()
