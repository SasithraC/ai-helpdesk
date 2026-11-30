from core.time_utils import UTCDateTime
from typing import Any, Dict, Literal, Optional
from pydantic import BaseModel, Field


class LinkSchema(BaseModel):
    href: str
    method: str = "GET"
    type: Optional[str] = None


class TicketResponse(BaseModel):
    id: str
    title: str
    description: str
    category: str
    priority: str
    status: str
    requester_email: str
    requester_name: str
    department: str
    resolution_notes: Optional[str] = None
    created_at: UTCDateTime
    updated_at: UTCDateTime
    links: Dict[str, LinkSchema] = Field(default_factory=dict, alias="_links")

    class Config:
        from_attributes = True
        populate_by_name = True

    @classmethod
    def from_orm_with_links(cls, model: Any, base_url: str = "/api/v1") -> "TicketResponse":
        """Factory method that converts ORM model and automatically attaches HATEOAS links."""
        links = {
            "self": LinkSchema(href=f"{base_url}/tickets/{model.id}", method="GET"),
            "requester": LinkSchema(href=f"{base_url}/auth/users/{model.requester_email}", method="GET"),
        }
        if model.status in ["OPEN", "IN_PROGRESS"]:
            links["patch"] = LinkSchema(href=f"{base_url}/tickets/{model.id}", method="PATCH", type="application/json-patch+json")
            links["investigate"] = LinkSchema(href=f"{base_url}/chat/investigate/{model.id}", method="POST")
            links["escalate"] = LinkSchema(href=f"{base_url}/tickets/{model.id}/escalate", method="POST")
        elif model.status == "RESOLVED":
            links["reopen"] = LinkSchema(href=f"{base_url}/tickets/{model.id}/reopen", method="POST")

        return cls(
            id=model.id,
            title=model.title,
            description=model.description,
            category=model.category,
            priority=model.priority,
            status=model.status,
            requester_email=model.requester_email,
            requester_name=model.requester_name,
            department=model.department,
            resolution_notes=model.resolution_notes,
            created_at=model.created_at,
            updated_at=model.updated_at,
            _links=links,
        )


class JsonPatchOp(BaseModel):
    op: Literal["add", "remove", "replace", "move", "copy", "test"]
    path: str
    value: Optional[Any] = None
    from_: Optional[str] = Field(default=None, alias="from")


class EscalateRequest(BaseModel):
    reason: str


class TicketCreate(BaseModel):
    title: str = Field(min_length=5, max_length=255)
    description: str = Field(min_length=10)
    category: Literal["Network", "IAM", "Hardware", "Software", "Security", "General"] = "General"
    priority: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] = "MEDIUM"
