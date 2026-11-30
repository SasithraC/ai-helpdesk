import React from "react";
import { KnowledgeDocument } from "@/types/document";
import { Card } from "../atoms/Card";
import { Badge } from "../atoms/Badge";
import { Caption } from "../atoms/Typography";
import { BookOpen, FileText, Trash2 } from "lucide-react";

export interface DocumentCardItemProps {
  document: KnowledgeDocument;
  onView: (doc: KnowledgeDocument) => void;
  onDelete?: (doc: KnowledgeDocument) => void; // not given = user can't delete
}

export const DocumentCardItem: React.FC<DocumentCardItemProps> = ({ document, onView, onDelete }) => {
  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  return (
    <Card hoverEffect onClick={() => onView(document)} className="p-4 border-slate-800 hover:border-indigo-500/50">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="p-2 bg-indigo-950/40 border border-indigo-800/40 text-indigo-400 rounded-lg">
          <BookOpen className="w-5 h-5" />
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant="default" size="sm">
            {document.category}
          </Badge>
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation(); // don't open the viewer when clicking delete
                onDelete(document);
              }}
              className="p-1 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
              title="Delete runbook"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <h4 className="text-sm font-semibold text-slate-100 line-clamp-1 mb-1">{document.title}</h4>
      <Caption className="text-slate-400 font-mono block mb-3">{document.filename}</Caption>

      <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-800">
        <div className="flex items-center gap-1">
          <FileText className="w-3.5 h-3.5" />
          <span>{formatBytes(document.file_size_bytes)}</span>
        </div>
        <span className="text-indigo-400 font-medium hover:underline">View Runbook →</span>
      </div>
    </Card>
  );
};
