import { KnowledgeDocument } from "@/types/document";
import { request } from "./api_client";

export async function fetchDocuments(): Promise<KnowledgeDocument[]> {
  return request<KnowledgeDocument[]>("/documents");
}

export async function uploadDocument(file: File, category: string = "General"): Promise<KnowledgeDocument> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("category", category);

  return request<KnowledgeDocument>("/documents/upload", {
    method: "POST",
    body: formData,
  });
}

export async function fetchDocumentText(doc: KnowledgeDocument): Promise<string> {
  const href = doc._links?.text?.href || `/documents/${doc.id}/text`;
  const res = await request<{ id: string; content: string }>(href);
  return res.content;
}

export async function deleteDocument(doc: KnowledgeDocument): Promise<void> {
  const href = doc._links?.delete?.href || `/documents/${doc.id}`;
  return request<void>(href, { method: "DELETE" });
}
