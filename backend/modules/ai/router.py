import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.database import get_db
from core.security import ROLE_IT_AGENT, get_current_user, require_it_agent
from modules.ai.agent_graph import helpdesk_agent_graph
from modules.ai.mcp_tools import ITIncidentMCPTools
from modules.ai.schemas import ChatRequest, ChatResponse, MCPToolCallRequest
from modules.tickets.utils import get_ticket_for_user

chat_router = APIRouter(prefix="/chat", tags=["AI Helpdesk Assistant"])
# Calling MCP tools directly (unlock accounts, escalate tickets...) is only for IT support staff
mcp_router = APIRouter(prefix="/mcp", tags=["Model Context Protocol (MCP)"], dependencies=[Depends(require_it_agent)])


def _run_agent(question: str, ticket_id, user) -> ChatResponse:
    """Runs the LangGraph agent for the logged-in user and turns the result into a chat message."""
    result = helpdesk_agent_graph.invoke({
        "user_question": question,
        "ticket_id": ticket_id,
        "current_user_email": user.email,
        "is_it_agent": user.role == ROLE_IT_AGENT,
        "steps_log": [],
    })
    return ChatResponse(
        id=f"MSG-{uuid.uuid4().hex[:6].upper()}",
        role="assistant",
        content=result.get("answer", "Resolution processed."),
        # the ticket that was investigated, or the one the agent just raised from the chat message
        ticket_id=ticket_id or result.get("active_ticket_id"),
        ticket_status=result.get("ticket_status"),
        steps_log=result.get("steps_log", []),
    )


# --- Chat Endpoints ---

@chat_router.post("", response_model=ChatResponse)
def send_chat_message(req: ChatRequest, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """
    Send a general IT support inquiry or investigate a ticket.
    Traverses the LangGraph agent: Triage -> MCP -> RAG -> LLM -> Resolution.
    """
    if req.ticket_id:
        get_ticket_for_user(db, req.ticket_id, user)
    return _run_agent(req.message, req.ticket_id, user)


@chat_router.post("/investigate/{ticket_id}", response_model=ChatResponse)
def trigger_ticket_investigation(ticket_id: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """
    Directly triggers autonomous LangGraph investigation of a specific ticket.
    Cross-references Active Directory, simulated diagnostics, and Pinecone RAG runbooks.
    """
    get_ticket_for_user(db, ticket_id, user)
    return _run_agent(f"Investigate ticket {ticket_id}", ticket_id, user)


# --- MCP Endpoints ---

@mcp_router.get("/tools")
def list_mcp_tools():
    """Retrieve all available IT Incident Tools exposed through MCP (JSON-RPC 2.0 / MCP schema)."""
    return {
        "protocol": "Model Context Protocol (MCP)",
        "version": "2024-11-05",
        "tools": ITIncidentMCPTools.get_tool_definitions()
    }


@mcp_router.post("/call")
def call_mcp_tool(req: MCPToolCallRequest):
    """Execute an MCP tool directly via HTTP."""
    result = ITIncidentMCPTools.execute_tool(req.tool_name, req.arguments)
    return {
        "tool_name": req.tool_name,
        "result": result
    }
