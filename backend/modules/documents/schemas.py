from core.time_utils import UTCDateTime
from typing import Dict
from pydantic import BaseModel, Field


class DocumentResponse(BaseModel):
    id: str
    title: str
    filename: str
    category: str
    file_size_bytes: int
    mime_type: str
    created_at: UTCDateTime
    links: Dict[str, Dict[str, str]] = Field(default_factory=dict, alias="_links")

    class Config:
        populate_by_name = True
        from_attributes = True

    @classmethod
    def from_orm_with_links(cls, doc, base_url: str = "/api/v1") -> "DocumentResponse":
        hateoas = {
            "self": {"href": f"{base_url}/documents/{doc.id}", "method": "GET"},
            "text": {"href": f"{base_url}/documents/{doc.id}/text", "method": "GET"},
            "file": {"href": f"{base_url}/documents/{doc.id}/file", "method": "GET"},
            "delete": {"href": f"{base_url}/documents/{doc.id}", "method": "DELETE"},
        }
        return cls(
            id=doc.id,
            title=doc.title,
            filename=doc.filename,
            category=doc.category,
            file_size_bytes=doc.file_size_bytes,
            mime_type=doc.mime_type,
            created_at=doc.created_at,
            _links=hateoas,
        )


class DocumentTextResponse(BaseModel):
    id: str
    content: str
