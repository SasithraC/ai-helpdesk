export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  ticket_id?: string | null;
  ticket_status?: string | null;
  steps_log?: string[] | null;
  timestamp: string;
}
