import logging
from typing import Any, Dict, List

from langchain_text_splitters import RecursiveCharacterTextSplitter

from core.config import settings

logger = logging.getLogger("helpdesk.rag")


class RAGService:
    """
    Stores document chunks in Pinecone and searches them by meaning.

    The Pinecone index uses integrated embedding (llama-text-embed-v2): we send plain text and
    Pinecone converts it into vectors itself, both when saving chunks and when searching.
    """

    def __init__(self):
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=400,
            chunk_overlap=50,
            separators=["\n## ", "\n### ", "\n\n", "\n", " "],
        )
        self.namespace = settings.PINECONE_NAMESPACE
        self.index = None
        if settings.PINECONE_API_KEY:
            from pinecone import Pinecone
            self.index = Pinecone(api_key=settings.PINECONE_API_KEY).Index(name=settings.PINECONE_INDEX_NAME)
        else:
            logger.warning("PINECONE_API_KEY is not set - document search is disabled.")

    def add_document(self, doc, text: str) -> int:
        """Splits the document text into chunks and saves them in Pinecone. Called after every upload."""
        if not self.index:
            raise RuntimeError("Pinecone is not configured")

        chunks = self.text_splitter.split_text(text)
        records = [
            {
                "_id": f"{doc.id}_{i}",       # e.g. DOC-RUN-001_0, DOC-RUN-001_1 ...
                "chunk_text": chunk,          # Pinecone turns this field into a vector
                "doc_id": doc.id,
                "title": doc.title,
                "filename": doc.filename,
                "category": doc.category or "General",
            }
            for i, chunk in enumerate(chunks)
        ]
        for start in range(0, len(records), 50):
            self.index.documents.upsert(namespace=self.namespace, documents=records[start:start + 50])
        return len(records)

    def remove_document(self, doc_id: str) -> None:
        """Deletes all chunks of a document from Pinecone. Called after every delete."""
        if self.index:
            self.index.documents.delete(namespace=self.namespace, filter={"doc_id": {"$eq": doc_id}})

    def search(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """Returns the chunks whose meaning is closest to the query."""
        if not self.index:
            return []
        try:
            res = self.index.documents.search(
                namespace=self.namespace,
                top_k=top_k,
                score_by=[{"type": "embed", "field": "chunk_text", "query": query}],
                include_fields=["chunk_text", "title", "doc_id", "filename", "category"],
            )
        except Exception as e:
            logger.warning(f"Pinecone search failed: {e}")
            return []

        return [
            {
                "doc_id": m.doc_id,
                "title": m.title,
                "filename": m.filename,
                "category": m.category,
                "text": m.chunk_text,
                "score": m.score,
            }
            for m in res.matches
        ]


# Singleton RAG instance
rag_service = RAGService()
