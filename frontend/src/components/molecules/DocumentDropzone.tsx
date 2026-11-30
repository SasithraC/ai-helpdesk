import React, { useRef, useState } from "react";
import { UploadCloud, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "../atoms/Button";
import { Spinner } from "../atoms/Spinner";

// Must match ALLOWED_TYPES in backend/modules/documents/service.py
const ALLOWED_EXTENSIONS = [".md", ".txt", ".pdf", ".docx"];

export interface DocumentDropzoneProps {
  onUpload: (file: File, category: string) => Promise<void>;
}

export const DocumentDropzone: React.FC<DocumentDropzoneProps> = ({ onUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [category, setCategory] = useState("General");
  const [isUploading, setIsUploading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setErrorMsg(`Unsupported file type. Please upload one of: ${ALLOWED_EXTENSIONS.join(", ")}`);
      return;
    }

    try {
      setIsUploading(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      await onUpload(file, category);
      setSuccessMsg(`Successfully uploaded "${file.name}" to Pinecone RAG Knowledge Base!`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to upload file");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 mb-6">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-4">
        <div>
          <h4 className="text-sm font-semibold text-slate-100">Upload New IT Runbook or SOP</h4>
          <p className="text-xs text-slate-400">
            Text is extracted, split into chunks and indexed into Pinecone so the AI agent can search it.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400">Category:</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="Network">Network & VPN</option>
            <option value="IAM">IAM & Active Directory</option>
            <option value="Software">Software & Licensing</option>
            <option value="Hardware">Hardware Diagnostics</option>
            <option value="Security">Security & Compliance</option>
            <option value="General">General IT</option>
          </select>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
          isDragging
            ? "border-indigo-500 bg-indigo-950/20"
            : "border-slate-700/80 hover:border-slate-500 bg-slate-950/40"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_EXTENSIONS.join(",")}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = ""; // allow picking the same file again
          }}
          className="hidden"
        />

        {isUploading ? (
          <div className="py-4 flex flex-col items-center gap-2">
            <Spinner size="md" />
            <span className="text-xs text-indigo-400 font-mono">Processing document & indexing into RAG...</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="p-3 bg-slate-800 text-indigo-400 rounded-full">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-slate-200">
              Drag & drop your IT Runbook here, or <span className="text-indigo-400 underline">browse files</span>
            </p>
            <p className="text-xs text-slate-500 font-mono">Supports .md, .txt, .pdf and .docx</p>
          </div>
        )}
      </div>

      {successMsg && (
        <div className="mt-3 flex items-center gap-2 p-2.5 bg-emerald-950/50 border border-emerald-800/60 rounded-lg text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mt-3 flex items-center gap-2 p-2.5 bg-rose-950/50 border border-rose-800/60 rounded-lg text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
