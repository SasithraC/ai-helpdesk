from typing import Any, Dict, List, Optional, TypedDict


class HelpdeskAgentState(TypedDict):
    # Input (from the API request)
    user_question: str
    ticket_id: Optional[str]
    current_user_email: str                   # who is logged in
    is_it_agent: bool                         # IT staff can work on any employee's account

    # Context loaded before the LLM runs (steps 1-2)
    is_small_talk: bool                       # step 1: "hi" / "thanks" - not an IT problem
    ticket: Optional[Dict[str, Any]]          # step 1: ticket details (when investigating a ticket)
    runbook_chunks: List[Dict[str, Any]]      # step 2: matching runbook parts from Pinecone

    # Agent loop (step 3): the conversation with the LLM, including the tools it chose and their results
    messages: List[Dict[str, Any]]
    agent_turns: int                          # how many times the LLM has been called (loop limit)
    created_ticket_id: Optional[str]          # ticket the LLM raised with create_ticket
    active_ticket_id: Optional[str]           # last ticket the LLM worked on (get / create / escalate / patch)
    safety_reminded: bool                     # step 4: guardrail already reminded the LLM about an emergency

    # Result (step 5)
    ticket_status: Optional[str]
    steps_log: List[str]                      # what each step did (shown as "AI Investigation Trace")
    answer: str                               # final reply sent to the user
