import json
import logging
import re
import time
from typing import Any, Dict, List, Optional
import httpx
from langgraph.graph import END, StateGraph

from core.config import settings
from core.database import SessionLocal
from modules.ai.mcp_tools import ITIncidentMCPTools
from modules.ai.rag_service import rag_service
from modules.ai.state import HelpdeskAgentState
from modules.tickets.repository import TicketRepository

logger = logging.getLogger("helpdesk.agent")

MAX_AGENT_TURNS = 6  # safety limit for the LLM <-> tools loop

SYSTEM_PROMPT = """You are an expert Tier-1 IT Support Engineer at a company helpdesk. You can use tools.
You decide which tools to call and when. Only call tools that are relevant to THIS message.

How to answer:
- Base your fix ONLY on the "Runbook Context". Do not invent commands or policies.
- If the Runbook Context does not contain a fix for this exact problem, do NOT write your own steps:
  raise / use the ticket and escalate it to "Tier-2", and tell the user an engineer will contact them.
- Give short, numbered, step-by-step instructions, and end with "Source: <runbook title>".
- Product names may differ from the runbook (e.g. IntelliJ is part of JetBrains) - use the matching entry.
- If the message is not an IT question at all, reply politely that you help with IT issues. Use no tools.

When to use which tool:
- create_ticket: REQUIRED whenever the user reports an IT problem in chat (something is broken, failing,
  locked, crashing, not working, or shows an error) and no ticket is given. Call it in your FIRST response,
  together with any checks. Do not use it for plain questions, greetings or non-IT issues.
  Category is one of Network, IAM, Hardware, Software, Security, General.
- get_ticket: the user mentions a ticket ID (e.g. INC-1031) and you need its details.
- check_user_account: the problem is about an account, login, password or MFA.
- unlock_user_account: check_user_account shows LOCKED and the user reports a lockout. When the logged-in
  user is an IT Agent, they have already verified the employee's identity, so unlock without asking.
- run_system_diagnostics: VPN problems (target "vpn.internal.company.com", type "ping") or
  Wi-Fi problems (target "Corp-Secure-WiFi", type "dns"). Not for other problems.
- escalate_ticket: the Runbook Context does not cover the problem (tier "Tier-2"), a swelling or bulging
  battery (tier "Hardware-RMA"), or ransomware (tier "Tier-3-SOC"). Use the ticket being investigated,
  or the ticket_id that create_ticket returned (so create the ticket first).
- apply_ticket_patch: update a ticket with JSON Patch operations, e.g.
  [{"op": "replace", "path": "/status", "value": "RESOLVED"}, {"op": "add", "path": "/resolution_notes", "value": "..."}].
  Set status RESOLVED ONLY when the user says the problem is fixed / working now. Never resolve a ticket
  just because you suggested a fix.
- Use the exact tool names and always include every required parameter.
- If you raised or updated a ticket, mention its ID in your answer."""

GREETINGS = {
    "hi", "hii", "hello", "hey", "hai", "vanakkam", "good morning", "good afternoon", "good evening",
    "thanks", "thank you", "thx", "ok", "okay", "bye", "how are you",
}


def _agent_tools() -> List[Dict[str, Any]]:
    """All 7 MCP tools, in the "tools" format the Groq / OpenAI API expects. The LLM chooses from these."""
    tools = []
    for t in ITIncidentMCPTools.get_tool_definitions():
        params = json.loads(json.dumps(t["parameters"]))  # copy, so the MCP definition itself is not changed
        if t["name"] == "create_ticket":
            # The requester defaults to the logged-in user, so the LLM may leave it out
            params["required"] = ["title", "description"]
            params["properties"]["requester_email"]["description"] += " (leave empty for the logged-in user)"
        tools.append({"type": "function", "function": {"name": t["name"], "description": t["description"], "parameters": params}})
    return tools


AGENT_TOOLS = _agent_tools()
AGENT_TOOL_NAMES = {t["function"]["name"] for t in AGENT_TOOLS}
TICKET_TOOLS = ("get_ticket", "escalate_ticket", "apply_ticket_patch")


def _issue_text(state: HelpdeskAgentState) -> str:
    """The text that describes the problem: the ticket (if any) plus the user's question."""
    ticket = state.get("ticket")
    ticket_text = f"{ticket['title']} {ticket['description']}" if ticket else ""
    return f"{ticket_text} {state['user_question']}".lower()


def _ticket_status(ticket_id: Optional[str]) -> Optional[str]:
    """Reads a ticket's current status from the DB (for the reply and the guardrails, not an AI action)."""
    if not ticket_id:
        return None
    db = SessionLocal()
    try:
        ticket = TicketRepository(db).get_by_id(ticket_id)
        return ticket.status if ticket else None
    finally:
        db.close()


# ---------------------------------------------------------------- Step 1: triage

def triage_node(state: HelpdeskAgentState) -> Dict[str, Any]:
    """Step 1: Loads the ticket being investigated (as context for the LLM) and spots greetings."""
    steps_log = list(state.get("steps_log", []))
    ticket_id = state.get("ticket_id")
    ticket = None

    # "hi", "thanks" etc. are not IT problems - no need to search runbooks or call the LLM
    cleaned_question = re.sub(r"[^a-z ]", "", state["user_question"].lower()).strip()
    if not ticket_id and cleaned_question in GREETINGS:
        steps_log.append(f"1. Triage: '{state['user_question']}' is a greeting, not an IT problem.")
        return {"is_small_talk": True, "ticket": None, "steps_log": steps_log}

    if ticket_id:
        # Context for the LLM, read straight from the DB (the router already checked the user may see it)
        db = SessionLocal()
        try:
            model = TicketRepository(db).get_by_id(ticket_id)
            ticket = ITIncidentMCPTools._ticket_to_dict(model) if model else None
        finally:
            db.close()
        if ticket:
            steps_log.append(
                f"1. Triage: Analyzed ticket [{ticket_id}] - '{ticket['title']}' (Category: {ticket['category']}, Priority: {ticket['priority']})"
            )
        else:
            steps_log.append(f"1. Triage: Ticket {ticket_id} not found in database.")
    else:
        steps_log.append(f"1. Triage: Analyzing user message: '{state['user_question']}'")

    return {"is_small_talk": False, "ticket": ticket, "steps_log": steps_log}


def small_talk_node(state: HelpdeskAgentState) -> Dict[str, Any]:
    """Replies to greetings without running the investigation steps."""
    steps_log = list(state.get("steps_log", []))
    steps_log.append("2. Small talk: friendly reply, investigation skipped.")
    return {
        "answer": (
            "Hi! 👋 I'm the IT Helpdesk assistant. Tell me your IT problem - for example "
            "\"VPN error 412\", \"MFA code not working\" or \"my account is locked\" - and I'll help you fix it."
        ),
        "ticket_status": None,
        "steps_log": steps_log,
    }


def route_after_triage(state: HelpdeskAgentState) -> str:
    """Conditional edge: greetings go to small_talk, everything else searches the runbooks."""
    return "small_talk" if state.get("is_small_talk") else "rag_retrieval"


# ---------------------------------------------------------------- Step 2: RAG

def rag_retrieval_node(state: HelpdeskAgentState) -> Dict[str, Any]:
    """Step 2: Searches the knowledge base (Pinecone) for runbook chunks relevant to the issue."""
    steps_log = list(state.get("steps_log", []))
    ticket = state.get("ticket")

    search_query = f"{ticket['title']} {ticket['description']}" if ticket else state["user_question"]
    retrieved_chunks = rag_service.search(search_query, top_k=3)

    if retrieved_chunks:
        titles = ", ".join(sorted({c["title"] for c in retrieved_chunks}))
        steps_log.append(
            f"2. RAG (Pinecone Vector DB): Retrieved {len(retrieved_chunks)} chunks from: {titles} (top relevance: {round(retrieved_chunks[0]['score'], 2)})"
        )
    else:
        steps_log.append("2. RAG (Pinecone Vector DB): No matching runbook found.")

    return {"runbook_chunks": retrieved_chunks, "steps_log": steps_log}


# ---------------------------------------------------------------- Step 3: agent (LLM) <-> tools loop

def _call_llm(messages: List[Dict[str, Any]], tools: Optional[List[Dict[str, Any]]] = None) -> Optional[Dict[str, Any]]:
    """
    Calls the Groq (or xAI) chat API. Returns the assistant message: its text and the tools it chose to call.
    Returns None if no key is set or the call fails. Waits and retries when the free rate limit is hit.
    """
    api_key = settings.AI_API_KEY
    if not api_key:
        return None

    # Auto-detect Groq vs xAI endpoint & model
    if api_key.startswith("gsk_"):
        endpoint = "https://api.groq.com/openai/v1/chat/completions"
        model = settings.AI_MODEL or "qwen/qwen3.8-27b"
    else:
        endpoint = "https://api.x.ai/v1/chat/completions"
        model = settings.AI_MODEL or "grok-beta"

    payload = {"model": model, "messages": list(messages), "temperature": 0.2, "max_tokens": 400}
    if model.startswith("openai/gpt-oss"):
        # gpt-oss "thinks" before answering; keep the thinking short and leave room for the answer
        payload.update({"reasoning_effort": "low", "max_tokens": 1500})
    if tools:
        payload["tools"] = tools

    for attempt in range(3):
        try:
            with httpx.Client(timeout=30.0) as client:
                res = client.post(endpoint, json=payload, headers={"Authorization": f"Bearer {api_key}"})
        except httpx.TimeoutException:
            logger.warning("LLM API timed out, retrying")
            if attempt < 2:
                continue
            return None
        except Exception as e:
            logger.warning(f"LLM API call failed: {e}")
            return None

        if res.status_code == 429 and attempt < 2:
            wait = min(float(res.headers.get("retry-after", 10)), 20)
            logger.warning(f"LLM rate limit hit, retrying in {wait}s")
            time.sleep(wait)
            continue
        if res.status_code == 400 and "tool_use_failed" in res.text and attempt < 2:
            # The LLM wrote an invalid tool call (wrong name / missing parameter): tell it what was wrong and retry
            error = res.json().get("error", {}).get("message", "invalid tool call")
            logger.warning(f"LLM made an invalid tool call, retrying: {error}")
            payload["messages"] = list(messages) + [{
                "role": "system",
                "content": f"Your previous tool call was invalid: {error}. Use the exact tool names and include every required parameter.",
            }]
            continue
        if res.status_code != 200:
            logger.warning(f"LLM API returned status {res.status_code}: {res.text[:300]}")
            return None

        msg = res.json()["choices"][0]["message"]
        # Reasoning models (e.g. Qwen3) may include their private thinking inside <think> tags - remove it.
        content = re.sub(r"<think>.*?</think>", "", msg.get("content") or "", flags=re.DOTALL).strip()
        reply: Dict[str, Any] = {"role": "assistant", "content": content}
        if msg.get("tool_calls"):
            reply["tool_calls"] = [
                {"id": c["id"], "type": "function", "function": {"name": c["function"]["name"], "arguments": c["function"]["arguments"]}}
                for c in msg["tool_calls"]
            ]
        return reply
    return None


def _build_context(state: HelpdeskAgentState) -> str:
    """Everything the LLM needs to know, sent as the first user message."""
    docs = state.get("runbook_chunks", [])
    runbooks = "\n\n".join(f"[{d['title']}] (relevance {round(d['score'], 2)})\n{d['text']}" for d in docs) or "No matching runbook found."
    role = (
        "IT Agent. They have already verified the identity of any employee they mention, so do not ask for "
        "verification. When they report a problem for an employee, use that employee's email as requester_email."
        if state.get("is_it_agent") else "Employee"
    )
    ticket = state.get("ticket")
    return (
        f"Logged-in user: {state.get('current_user_email')} ({role})\n"
        f"Ticket being investigated: {json.dumps(ticket) if ticket else 'none - this is a chat message'}\n\n"
        f"Runbook Context:\n{runbooks}\n\n"
        f"User message: {state['user_question']}"
    )


def agent_node(state: HelpdeskAgentState) -> Dict[str, Any]:
    """Step 3: The LLM looks at the problem and the runbooks, and DECIDES which MCP tools to call (or answers)."""
    steps_log = list(state.get("steps_log", []))
    messages = list(state.get("messages") or [])
    if not messages:
        messages = [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": _build_context(state)}]

    turns = state.get("agent_turns", 0) + 1
    reply = _call_llm(messages, tools=AGENT_TOOLS)
    if reply is None:
        steps_log.append("3. LLM unavailable: falling back to the best matching runbook.")
        docs = state.get("runbook_chunks", [])
        fallback = (
            f"**Relevant runbook: {docs[0]['title']}**\n\n{docs[0]['text']}\n\n*(Full guide available in the Knowledge Base tab)*"
            if docs else "I couldn't reach the AI service. Please try again in a minute."
        )
        return {"messages": messages, "agent_turns": turns, "answer": fallback, "steps_log": steps_log}

    messages.append(reply)
    if reply.get("tool_calls"):
        chosen = ", ".join(c["function"]["name"] for c in reply["tool_calls"])
        steps_log.append(f"3. LLM decided to call: {chosen}")
    else:
        steps_log.append(f"3. LLM ({settings.AI_MODEL}): wrote the answer (no more tools needed).")
    return {"messages": messages, "agent_turns": turns, "steps_log": steps_log}


def route_after_agent(state: HelpdeskAgentState) -> str:
    """Conditional edge: if the LLM asked for tools, run them and go back to the LLM; otherwise check safety."""
    messages = state.get("messages") or []
    wants_tools = bool(messages) and bool(messages[-1].get("tool_calls"))
    if wants_tools and state.get("agent_turns", 0) < MAX_AGENT_TURNS:
        return "tools"
    return "safety_check"


def _apply_guardrails(name: str, args: Dict[str, Any], state: HelpdeskAgentState, created_ticket_id: Optional[str]) -> Optional[Dict[str, Any]]:
    """
    The LLM chooses the tools, but the code still enforces the rules it must never break.
    Returns an error result to send back to the LLM, or None if the call is allowed.
    """
    me = (state.get("current_user_email") or "").lower()
    is_it_agent = state.get("is_it_agent")

    if name not in AGENT_TOOL_NAMES:
        return {"success": False, "error": f"Unknown tool: {name}"}

    # Employees may only check / unlock their own account
    if not is_it_agent and name in ("check_user_account", "unlock_user_account") and args.get("email", "").lower() != me:
        return {"success": False, "error": "Not allowed: employees can only check or unlock their own account."}

    # Employees may only read / escalate / update their own tickets
    if name in TICKET_TOOLS:
        found = ITIncidentMCPTools.get_ticket(args.get("ticket_id", ""))
        if not found.get("success") or (not is_it_agent and found["ticket"]["requester_email"].lower() != me):
            return {"success": False, "error": "Ticket not found."}
        if name == "escalate_ticket" and found["ticket"]["status"] in ("RESOLVED", "ESCALATED"):
            return {"success": False, "error": f"Ticket is already {found['ticket']['status']}."}
        if name == "apply_ticket_patch":
            ops = args.get("patch_operations") or []
            allowed_paths = {"/status", "/priority", "/resolution_notes"}
            if not ops or any(op.get("op") not in ("replace", "add") or op.get("path") not in allowed_paths for op in ops):
                return {"success": False, "error": "Only replace/add on /status, /priority or /resolution_notes is allowed."}

    # Only one ticket per problem
    if name == "create_ticket":
        existing = (state.get("ticket") or {}).get("id") or created_ticket_id
        if existing:
            return {"success": False, "error": f"A ticket already exists for this problem: {existing}. Use it."}
        if not is_it_agent:
            args["requester_email"] = me  # employees always raise tickets for themselves
    return None


def _summarize(name: str, result: Dict[str, Any]) -> str:
    """One readable line about a tool result, for the trace."""
    if not result.get("success", True) or "error" in result:
        return f"blocked/failed - {result.get('error')}"
    if name == "check_user_account":
        return f"{result['user']['email']} is {result['user']['account_status']}, MFA enrolled: {result['user']['mfa_enrolled']}"
    if name == "unlock_user_account":
        return result.get("message", "unlocked")
    if name == "run_system_diagnostics":
        return f"{result.get('target')} -> {result.get('status')}"
    if name == "create_ticket":
        return f"raised {result['ticket']['id']} for {result['ticket']['requester_name']}"
    if name == "escalate_ticket":
        return f"{result['ticket_id']} escalated to {result['assigned_tier']}"
    if name == "get_ticket":
        return f"{result['ticket']['id']} - {result['ticket']['title']} ({result['ticket']['status']})"
    if name == "apply_ticket_patch":
        return f"{result['ticket_id']} is now {result['status']}"
    return "done"


def tools_node(state: HelpdeskAgentState) -> Dict[str, Any]:
    """Runs the MCP tools the LLM chose, and gives the results back to the LLM."""
    steps_log = list(state.get("steps_log", []))
    messages = list(state.get("messages") or [])
    created_ticket_id = state.get("created_ticket_id")
    active_ticket_id = state.get("active_ticket_id")

    for call in messages[-1].get("tool_calls", []):
        name = call["function"]["name"]
        try:
            args = json.loads(call["function"]["arguments"] or "{}")
        except json.JSONDecodeError:
            args = {}

        result = _apply_guardrails(name, args, state, created_ticket_id)
        if result is None:
            try:
                result = ITIncidentMCPTools.execute_tool(name, args)
            except Exception as e:
                result = {"success": False, "error": f"Tool failed: {e}"}

        if result.get("success"):
            if name == "create_ticket":
                created_ticket_id = active_ticket_id = result["ticket"]["id"]
            elif name in TICKET_TOOLS:
                active_ticket_id = args.get("ticket_id")
        steps_log.append(f"3. MCP Tool [{name}]: {_summarize(name, result)}")
        messages.append({"role": "tool", "tool_call_id": call["id"], "content": json.dumps(result, default=str)})

    return {"messages": messages, "created_ticket_id": created_ticket_id, "active_ticket_id": active_ticket_id, "steps_log": steps_log}


# ---------------------------------------------------------------- Step 4: safety guardrail

def _check_safety_escalation(issue_text: str) -> Optional[Dict[str, str]]:
    """Safety-critical incidents that must always end up escalated."""
    if "battery" in issue_text and ("swell" in issue_text or "bulg" in issue_text):
        return {
            "tier": "Hardware-RMA",
            "reason": "Physical lithium-ion battery swelling poses safety and fire risk.",
            "message": (
                "🚨 **CRITICAL SAFETY ALERT:** Unplug the laptop now, shut it down, do not charge it, "
                "and place it on a non-flammable surface. The Hardware RMA team will replace it."
            ),
        }
    if "ransomware" in issue_text or ".locked" in issue_text:
        return {
            "tier": "Tier-3-SOC",
            "reason": "Active ransomware encryption detected on network volume.",
            "message": (
                "🚨 **SECURITY EMERGENCY:** Disconnect the machine from the network now and do NOT turn it off. "
                "The Security Operations Center (Tier-3) will contact you."
            ),
        }
    return None


def _current_ticket_id(state: HelpdeskAgentState) -> Optional[str]:
    return (state.get("ticket") or {}).get("id") or state.get("active_ticket_id") or state.get("created_ticket_id")


# Pinecone relevance we measured: problems the runbooks cover score 0.33+, uncovered ones score below 0.3
RUNBOOK_MATCH_THRESHOLD = 0.3


def safety_check_node(state: HelpdeskAgentState) -> Dict[str, Any]:
    """
    Step 4 (guardrail): emergencies, and ticketed problems no runbook covers, must end up escalated.
    If the LLM missed it, the code does NOT call the tool itself - it reminds the LLM once, and the LLM
    makes the tool calls.
    """
    if state.get("safety_reminded") or state.get("answer"):
        return {}
    ticket_id = _current_ticket_id(state)
    if _ticket_status(ticket_id) == "ESCALATED":
        return {}

    safety = _check_safety_escalation(_issue_text(state))
    chunks = state.get("runbook_chunks", [])
    not_covered = ticket_id and (not chunks or chunks[0]["score"] < RUNBOOK_MATCH_THRESHOLD)

    if safety:
        tier = safety["tier"]
        rule = f"this is an emergency ({safety['reason']})"
    elif not_covered:
        tier = "Tier-2"
        rule = (
            f"no runbook covers this problem (best relevance below {RUNBOOK_MATCH_THRESHOLD}). "
            "Do not give fix steps you made up; tell the user an engineer will contact them"
        )
    else:
        return {}

    steps_log = list(state.get("steps_log", []))
    steps_log.append(f"4. Guardrail: {rule.split(' (')[0]} -> reminding the LLM to escalate to {tier}.")
    reminder = {
        "role": "system",
        "content": f"Rule: {rule}. Escalate the ticket now with escalate_ticket to tier '{tier}'. If there is no ticket yet, call create_ticket first.",
    }
    return {"messages": list(state.get("messages") or []) + [reminder], "safety_reminded": True, "steps_log": steps_log}


def route_after_safety(state: HelpdeskAgentState) -> str:
    """Conditional edge: the guardrail just reminded the LLM -> back to the LLM, otherwise finish."""
    messages = state.get("messages") or []
    if messages and messages[-1]["role"] == "system" and state.get("agent_turns", 0) < MAX_AGENT_TURNS:
        return "agent"
    return "finalize"


# ---------------------------------------------------------------- Step 5: finalize

def finalize_node(state: HelpdeskAgentState) -> Dict[str, Any]:
    """Step 5: Builds the final reply and reports the status of the ticket the LLM worked on."""
    steps_log = list(state.get("steps_log", []))
    messages = state.get("messages") or []
    answer = state.get("answer") or next((m.get("content") for m in reversed(messages) if m["role"] == "assistant" and m.get("content")), "")
    ticket_id = _current_ticket_id(state)

    safety = _check_safety_escalation(_issue_text(state))
    if safety:
        # Backup only when the LLM could not be reached at all: then the code escalates the emergency itself
        if state.get("answer") and _ticket_status(ticket_id) != "ESCALATED":
            if not ticket_id:
                created = ITIncidentMCPTools.create_ticket(
                    requester_email=state.get("current_user_email"), title=state["user_question"][:80],
                    description=state["user_question"], priority="CRITICAL",
                    category="Security" if safety["tier"] == "Tier-3-SOC" else "Hardware",
                )
                ticket_id = created["ticket"]["id"] if created.get("success") else None
            if ticket_id:
                ITIncidentMCPTools.escalate_ticket(ticket_id, safety["tier"], safety["reason"])
                steps_log.append(f"5. Backup (LLM unreachable): escalated {ticket_id} to {safety['tier']}.")
        if "🚨" not in answer:
            answer = f"{safety['message']}\n\n{answer}".strip()

    ticket_status = _ticket_status(ticket_id)
    if ticket_id:
        if state.get("created_ticket_id") and ticket_id not in answer:
            answer = f"📋 I raised ticket **{ticket_id}** for this problem.\n\n{answer}"
        waiting = " - waiting for the user to confirm the fix." if ticket_status in ("OPEN", "IN_PROGRESS") else "."
        steps_log.append(f"5. Ticket {ticket_id} is {ticket_status}{waiting}")
    steps_log.append("6. Output: Reply delivered to user.")

    return {"answer": answer, "ticket_status": ticket_status, "active_ticket_id": ticket_id, "steps_log": steps_log}


# ---------------------------------------------------------------- Graph

def build_helpdesk_graph():
    """Builds and compiles the LangGraph StateGraph workflow."""
    workflow = StateGraph(HelpdeskAgentState)

    workflow.add_node("triage", triage_node)
    workflow.add_node("small_talk", small_talk_node)
    workflow.add_node("rag_retrieval", rag_retrieval_node)
    workflow.add_node("agent", agent_node)
    workflow.add_node("tools", tools_node)
    workflow.add_node("safety_check", safety_check_node)
    workflow.add_node("finalize", finalize_node)

    workflow.set_entry_point("triage")
    # Conditional edge 1: greeting -> small_talk, otherwise search the runbooks
    workflow.add_conditional_edges("triage", route_after_triage, ["small_talk", "rag_retrieval"])
    workflow.add_edge("small_talk", END)
    workflow.add_edge("rag_retrieval", "agent")
    # Conditional edge 2 (the agent loop): the LLM chose tools -> run them and return to the LLM
    workflow.add_conditional_edges("agent", route_after_agent, ["tools", "safety_check"])
    workflow.add_edge("tools", "agent")
    # Conditional edge 3: emergency not escalated -> remind the LLM, otherwise finish
    workflow.add_conditional_edges("safety_check", route_after_safety, ["agent", "finalize"])
    workflow.add_edge("finalize", END)

    return workflow.compile()


helpdesk_agent_graph = build_helpdesk_graph()
