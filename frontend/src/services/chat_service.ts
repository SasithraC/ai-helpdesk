import { ChatMessage } from "@/types/chat";
import { request } from "./api_client";

export async function sendChatMessage(message: string, ticketId?: string): Promise<ChatMessage> {
  return request<ChatMessage>("/chat", {
    method: "POST",
    body: JSON.stringify({ message, ticket_id: ticketId }),
  });
}

export async function triggerInvestigation(ticketId: string): Promise<ChatMessage> {
  return request<ChatMessage>(`/chat/investigate/${ticketId}`, {
    method: "POST",
  });
}
