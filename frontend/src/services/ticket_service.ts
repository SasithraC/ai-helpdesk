import { JsonPatchOp, NewTicket, Ticket } from "@/types/ticket";
import { request } from "./api_client";

export async function createTicket(newTicket: NewTicket): Promise<Ticket> {
  return request<Ticket>("/tickets", {
    method: "POST",
    body: JSON.stringify(newTicket),
  });
}

export async function fetchTickets(status?: string, priority?: string): Promise<Ticket[]> {
  const params = new URLSearchParams();
  if (status) params.append("status", status);
  if (priority) params.append("priority", priority);
  const query = params.toString() ? `?${params.toString()}` : "";
  return request<Ticket[]>(`/tickets${query}`);
}

export async function fetchTicketById(id: string): Promise<Ticket> {
  return request<Ticket>(`/tickets/${id}`);
}

/**
 * Apply RFC 6902 JSON Patch to a ticket.
 * Uses HATEOAS link if available on the ticket object.
 */
export async function patchTicket(ticket: Ticket, patchOps: JsonPatchOp[]): Promise<Ticket> {
  const patchHref = ticket._links?.patch?.href || `/tickets/${ticket.id}`;
  return request<Ticket>(patchHref, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json-patch+json",
    },
    body: JSON.stringify(patchOps),
  });
}

export async function escalateTicket(ticket: Ticket, reason: string): Promise<Ticket> {
  const href = ticket._links?.escalate?.href || `/tickets/${ticket.id}/escalate`;
  return request<Ticket>(href, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export async function reopenTicket(ticket: Ticket): Promise<Ticket> {
  const href = ticket._links?.reopen?.href || `/tickets/${ticket.id}/reopen`;
  return request<Ticket>(href, {
    method: "POST",
  });
}
