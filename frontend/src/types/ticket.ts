export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "ESCALATED";

export interface HateoasLink {
  href: string;
  method: string;
  type?: string;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  requester_email: string;
  requester_name: string;
  department: string;
  resolution_notes?: string | null;
  created_at: string;
  updated_at: string;
  _links?: Record<string, HateoasLink>;
}

export interface NewTicket {
  title: string;
  description: string;
  category: string;
  priority: TicketPriority;
}

export interface JsonPatchOp {
  op: "add" | "remove" | "replace" | "move" | "copy" | "test";
  path: string;
  value?: any;
  from?: string;
}
