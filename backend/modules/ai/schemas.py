from datetime import datetime

from core.time_utils import UTCDateTime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(default="Investigate ticket", description="User question or incident inquiry")
    ticket_id: Optional[str] = Field(default=None, description="Optional incident ticket ID, e.g. 'INC-1001'")


class ChatResponse(BaseModel):
    id: str
    role: str = "assistant"
    content: str
    ticket_id: Optional[str] = None
    ticket_status: Optional[str] = None   # status after the AI ran, so the UI knows whether to ask "did this fix it?"
    steps_log: Optional[List[str]] = None
    timestamp: UTCDateTime = Field(default_factory=datetime.utcnow)


class MCPToolCallRequest(BaseModel):
    tool_name: str
    arguments: Dict[str, Any] = {}
