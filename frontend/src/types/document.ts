import { HateoasLink } from "./ticket";

export interface KnowledgeDocument {
  id: string;
  title: string;
  filename: string;
  category: string;
  file_size_bytes: number;
  mime_type: string;
  created_at: string;
  _links?: Record<string, HateoasLink>;
}
