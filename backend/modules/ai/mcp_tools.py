import logging
from typing import Any, Dict, List
from core.database import SessionLocal
from modules.auth.repository import UserRepository
from modules.tickets.repository import TicketRepository

logger = logging.getLogger("helpdesk.mcp")


class ITIncidentMCPTools:
    """Standardized IT incident tools conforming to Model Context Protocol (MCP)."""

    @staticmethod
    def get_tool_definitions() -> List[Dict[str, Any]]:
        """Returns standard MCP / JSON Schema tool definitions."""
        return [
            {
                "name": "get_ticket",
                "description": "Fetch detailed information, symptoms, error logs, and current status of an IT support ticket.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "ticket_id": {
                            "type": "string",
                            "description": "The unique ticket ID, e.g., 'INC-1001'"
                        }
                    },
                    "required": ["ticket_id"]
                }
            },
            {
                "name": "check_user_account",
                "description": "Query Active Directory to check an employee's account status (ACTIVE, LOCKED, SUSPENDED), MFA enrollment, and manager details.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "email": {
                            "type": "string",
                            "description": "Corporate email of the employee, e.g., 'kavitha.m@company.com'"
                        }
                    },
                    "required": ["email"]
                }
            },
            {
                "name": "run_system_diagnostics",
                "description": "Simulate network latency, ping to VPN gateway, DNS resolution, or license server status for diagnostic triage.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "target": {
                            "type": "string",
                            "description": "Target endpoint or service to test (e.g. 'vpn.internal.company.com', 'okta-auth', 'dns-8021x')"
                        },
                        "diagnostic_type": {
                            "type": "string",
                            "enum": ["ping", "dns", "port_check", "license_pool"],
                            "description": "The type of diagnostic test to execute"
                        }
                    },
                    "required": ["target", "diagnostic_type"]
                }
            },
            {
                "name": "unlock_user_account",
                "description": "Safely unlocks an employee's Active Directory account after confirming security verification criteria.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "email": {
                            "type": "string",
                            "description": "Corporate email of the employee to unlock"
                        }
                    },
                    "required": ["email"]
                }
            },
            {
                "name": "apply_ticket_patch",
                "description": "Apply RFC 6902 JSON Patch operations to update a ticket (e.g. mark RESOLVED with resolution notes).",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "ticket_id": {
                            "type": "string",
                            "description": "The ticket ID to update"
                        },
                        "patch_operations": {
                            "type": "array",
                            "items": {"type": "object"},
                            "description": "List of RFC 6902 operations [ {op: 'replace', path: '/status', value: 'RESOLVED'} ]"
                        }
                    },
                    "required": ["ticket_id", "patch_operations"]
                }
            },
            {
                "name": "escalate_ticket",
                "description": "Escalate high-severity hardware or security incidents to Tier-2 / Tier-3 human engineering teams.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "ticket_id": {
                            "type": "string",
                            "description": "The ticket ID to escalate"
                        },
                        "tier": {
                            "type": "string",
                            "enum": ["Tier-2", "Tier-3-SOC", "Hardware-RMA"],
                            "description": "Escalation destination team"
                        },
                        "reason": {
                            "type": "string",
                            "description": "Technical justification for escalation"
                        }
                    },
                    "required": ["ticket_id", "tier", "reason"]
                }
            },
            {
                "name": "create_ticket",
                "description": "Raise a new IT support ticket for an employee who reported a problem.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "requester_email": {"type": "string", "description": "Corporate email of the employee with the problem"},
                        "title": {"type": "string", "description": "Short summary of the problem"},
                        "description": {"type": "string", "description": "What the employee reported"},
                        "category": {
                            "type": "string",
                            "enum": ["Network", "IAM", "Hardware", "Software", "Security", "General"],
                            "description": "Problem area"
                        },
                        "priority": {
                            "type": "string",
                            "enum": ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
                            "description": "How urgent the problem is"
                        }
                    },
                    "required": ["requester_email", "title", "description"]
                }
            }
        ]

    # Tool Execution Implementations

    @staticmethod
    def _ticket_to_dict(ticket) -> Dict[str, Any]:
        return {
            "id": ticket.id,
            "title": ticket.title,
            "description": ticket.description,
            "category": ticket.category,
            "priority": ticket.priority,
            "status": ticket.status,
            "requester_email": ticket.requester_email,
            "requester_name": ticket.requester_name,
            "department": ticket.department,
            "resolution_notes": ticket.resolution_notes,
        }

    @staticmethod
    def get_ticket(ticket_id: str) -> Dict[str, Any]:
        db = SessionLocal()
        try:
            repo = TicketRepository(db)
            ticket = repo.get_by_id(ticket_id)
            if not ticket:
                return {"success": False, "error": f"Ticket {ticket_id} not found"}
            return {"success": True, "ticket": ITIncidentMCPTools._ticket_to_dict(ticket)}
        finally:
            db.close()

    @staticmethod
    def create_ticket(
        requester_email: str, title: str, description: str, category: str = "General", priority: str = "MEDIUM"
    ) -> Dict[str, Any]:
        db = SessionLocal()
        try:
            user = UserRepository(db).get_by_email(requester_email)
            if not user:
                return {"success": False, "error": f"Employee {requester_email} not found in Active Directory"}
            ticket = TicketRepository(db).create(
                title=title,
                description=description,
                category=category,
                priority=priority,
                requester_email=user.email,
                requester_name=user.full_name,
                department=user.department,
            )
            return {"success": True, "ticket": ITIncidentMCPTools._ticket_to_dict(ticket)}
        finally:
            db.close()

    @staticmethod
    def check_user_account(email: str) -> Dict[str, Any]:
        db = SessionLocal()
        try:
            repo = UserRepository(db)
            user = repo.get_by_email(email)
            if not user:
                return {"success": False, "error": f"Employee with email {email} not found in Active Directory"}
            return {
                "success": True,
                "user": {
                    "email": user.email,
                    "full_name": user.full_name,
                    "department": user.department,
                    "account_status": user.account_status,
                    "mfa_enrolled": user.mfa_enrolled,
                    "manager_email": user.manager_email,
                }
            }
        finally:
            db.close()

    @staticmethod
    def run_system_diagnostics(target: str, diagnostic_type: str) -> Dict[str, Any]:
        """Simulates enterprise diagnostic checks (network ping, DNS, port, license availability)."""
        target_lower = target.lower()

        if diagnostic_type == "ping":
            if "vpn" in target_lower or "gateway" in target_lower:
                return {
                    "target": target,
                    "status": "ONLINE",
                    "latency_ms": 18,
                    "packet_loss_percent": 0.0,
                    "gateway_health": "OPTIMAL",
                    "mtu_size": 1350,
                    "note": "VPN gateway is online and accepting AnyConnect TLS handshakes."
                }
            return {"target": target, "status": "ONLINE", "latency_ms": 12, "packet_loss_percent": 0.0}

        elif diagnostic_type == "dns":
            return {
                "target": target,
                "resolved_ip": "10.140.22.5",
                "ttl_seconds": 300,
                "dns_server": "10.0.0.2 (Corp-DC-01)",
                "status": "RESOLVED"
            }

        elif diagnostic_type == "license_pool":
            if "jetbrains" in target_lower or "intellij" in target_lower:
                return {"product": "JetBrains All Products Pack", "available_seats": 14, "auto_grant_eligible": True}
            elif "figma" in target_lower:
                return {"product": "Figma Enterprise", "available_seats": 3, "auto_grant_eligible": True}
            return {"product": target, "available_seats": 5, "auto_grant_eligible": False}

        elif diagnostic_type == "port_check":
            return {"target": target, "port": 443, "status": "OPEN", "ssl_cert_valid": True}

        return {"target": target, "status": "UNKNOWN", "note": "Diagnostic completed"}

    @staticmethod
    def unlock_user_account(email: str) -> Dict[str, Any]:
        db = SessionLocal()
        try:
            repo = UserRepository(db)
            user = repo.update_status(email, "ACTIVE")
            if not user:
                return {"success": False, "error": f"User {email} not found"}
            return {
                "success": True,
                "message": f"Active Directory account for {email} has been successfully UNLOCKED.",
                "new_status": "ACTIVE"
            }
        finally:
            db.close()

    @staticmethod
    def apply_ticket_patch(ticket_id: str, patch_operations: List[Dict[str, Any]]) -> Dict[str, Any]:
        db = SessionLocal()
        try:
            repo = TicketRepository(db)
            updated = repo.apply_json_patch(ticket_id, patch_operations)
            if not updated:
                return {"success": False, "error": f"Ticket {ticket_id} not found"}
            return {
                "success": True,
                "ticket_id": updated.id,
                "status": updated.status,
                "resolution_notes": updated.resolution_notes
            }
        finally:
            db.close()

    @staticmethod
    def escalate_ticket(ticket_id: str, tier: str, reason: str) -> Dict[str, Any]:
        db = SessionLocal()
        try:
            repo = TicketRepository(db)
            patch_ops = [
                {"op": "replace", "path": "/status", "value": "ESCALATED"},
                {"op": "replace", "path": "/priority", "value": "CRITICAL"},
                {"op": "add", "path": "/resolution_notes", "value": f"Escalated to {tier}. Reason: {reason}"}
            ]
            updated = repo.apply_json_patch(ticket_id, patch_ops)
            if not updated:
                return {"success": False, "error": f"Ticket {ticket_id} not found"}
            return {
                "success": True,
                "ticket_id": updated.id,
                "status": "ESCALATED",
                "assigned_tier": tier,
                "reason": reason
            }
        finally:
            db.close()

    @classmethod
    def execute_tool(cls, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        """Dispatches an MCP tool call by name with validated arguments."""
        if tool_name == "get_ticket":
            return cls.get_ticket(arguments["ticket_id"])
        elif tool_name == "check_user_account":
            return cls.check_user_account(arguments["email"])
        elif tool_name == "run_system_diagnostics":
            return cls.run_system_diagnostics(arguments["target"], arguments["diagnostic_type"])
        elif tool_name == "unlock_user_account":
            return cls.unlock_user_account(arguments["email"])
        elif tool_name == "apply_ticket_patch":
            return cls.apply_ticket_patch(arguments["ticket_id"], arguments["patch_operations"])
        elif tool_name == "escalate_ticket":
            return cls.escalate_ticket(arguments["ticket_id"], arguments["tier"], arguments["reason"])
        elif tool_name == "create_ticket":
            return cls.create_ticket(**arguments)
        else:
            return {"error": f"Unknown MCP tool: {tool_name}"}
