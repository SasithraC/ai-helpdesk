import React, { useState, useMemo } from "react";
import { KnowledgeDocument } from "@/types/document";
import { API_BASE } from "@/services/api_client";
import { fetchDocumentText } from "@/services/document_service";
import { DocumentCardItem } from "../molecules/DocumentCardItem";
import { DocumentDropzone } from "../molecules/DocumentDropzone";
import { SearchBar } from "../molecules/SearchBar";
import { Heading, Text } from "../atoms/Typography";
import { Button } from "../atoms/Button";
import { Spinner } from "../atoms/Spinner";
import { X, BookOpen, Download } from "lucide-react";

export interface DocumentLibraryOrganismProps {
  documents: KnowledgeDocument[];
  onUpload: (file: File, category: string) => Promise<void>;
  onDelete: (doc: KnowledgeDocument) => Promise<void>;
  canManage?: boolean; // IT agents can upload and delete runbooks, employees can only read them
  isLoading?: boolean;
}

export const DocumentLibraryOrganism: React.FC<DocumentLibraryOrganismProps> = ({
  documents,
  onUpload,
  onDelete,
  canManage = false,
  isLoading = false,
}) => {
  const [search, setSearch] = useState("");
  const [selectedDoc, setSelectedDoc] = useState<KnowledgeDocument | null>(null);
  const [docText, setDocText] = useState<string | null>(null);

  const filteredDocs = useMemo(() => {
    const q = search.toLowerCase();
    return documents.filter(
      (d) =>
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.filename.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
    );
  }, [documents, search]);

  // Open the viewer and load the document text from the backend
  const openDocument = async (doc: KnowledgeDocument) => {
    setSelectedDoc(doc);
    setDocText(null);
    try {
      setDocText(await fetchDocumentText(doc));
    } catch (err: any) {
      setDocText(`Could not load document: ${err.message}`);
    }
  };

  const handleDelete = async (doc: KnowledgeDocument) => {
    if (!window.confirm(`Delete "${doc.title}"? The AI agent will no longer use it.`)) return;
    try {
      await onDelete(doc);
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload Zone */}
      {canManage && <DocumentDropzone onUpload={onUpload} />}

      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Heading level={2} className="text-base">
            IT Runbooks & Standard Operating Procedures ({documents.length})
          </Heading>
          <Text muted className="text-xs">
            These documents are indexed into the Pinecone vector database for AI diagnosis.
          </Text>
        </div>

        <div className="w-full sm:w-72">
          <SearchBar value={search} onChange={setSearch} placeholder="Search runbooks..." />
        </div>
      </div>

      {/* Grid of Documents */}
      {isLoading ? (
        <div className="py-16 flex flex-col items-center gap-2">
          <Spinner size="lg" />
          <span className="text-xs text-slate-400 font-mono">Loading knowledge base...</span>
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="py-16 text-center text-slate-500 text-xs">
          {documents.length === 0 ? "No runbooks yet. Upload one above." : "No runbooks match your search."}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((doc) => (
            <DocumentCardItem
              key={doc.id}
              document={doc}
              onView={openDocument}
              onDelete={canManage ? handleDelete : undefined}
            />
          ))}
        </div>
      )}

      {/* Document View Modal */}
      {selectedDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedDoc(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">{selectedDoc.title}</h3>
                  <span className="text-xs text-slate-400 font-mono">
                    {selectedDoc.filename} • {selectedDoc.category}
                  </span>
                </div>
              </div>

              <Button variant="ghost" size="sm" onClick={() => setSelectedDoc(null)} className="p-1">
                <X className="w-5 h-5 text-slate-400" />
              </Button>
            </div>

            {/* Modal Body: the readable text of the document */}
            <div className="p-6 overflow-y-auto custom-scrollbar">
              {docText === null ? (
                <div className="py-10 flex justify-center">
                  <Spinner size="md" />
                </div>
              ) : (
                <pre className="text-xs text-slate-300 font-mono whitespace-pre-wrap leading-relaxed bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
                  {docText}
                </pre>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex justify-between">
              <a
                href={`${API_BASE}/documents/${selectedDoc.id}/file`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Open original file</span>
              </a>
              <Button variant="secondary" size="sm" onClick={() => setSelectedDoc(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
