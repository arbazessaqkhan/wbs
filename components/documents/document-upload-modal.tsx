"use client";

import { useState, useRef } from "react";
import { useProjects } from "@/hooks/use-projects";
import {
  UploadCloud,
  FileText,
  Trash2,
  X,
  CheckCircle,
  AlertCircle,
  Loader2,
  FolderOpen,
  Info,
} from "lucide-react";

interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId?: string;
  userRole?: string;
  defaultCategory?: string;
  onSuccess?: () => void;
}

const CATEGORIES = [
  { value: "LOA_DOCUMENT", label: "LOA (Tender & Corrigendums)" },
  { value: "WBS_SCHEDULE", label: "Work Breakdown Schedule (WBS)" },
  { value: "CONTRACTOR_SUBMISSION", label: "Contractor Submission (QA/Safety/BG)" },
  { value: "DESIGN_DRAWING", label: "Design Drawing & Technical Spec" },
  { value: "EWS_TEST_REPORT", label: "EWS Calibration & Test Certificate" },
  { value: "INSPECTION_LOG", label: "Site Inspection & Testing Log" },
  { value: "GENERAL", label: "General Project Document" },
];

export function DocumentUploadModal({
  isOpen,
  onClose,
  projectId: initialProjectId,
  userRole = "CONTRACTOR",
  defaultCategory = "GENERAL",
  onSuccess,
}: DocumentUploadModalProps) {
  const { data: projects = [] } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initialProjectId || "");
  const [category, setCategory] = useState(defaultCategory);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync selected project ID if updated
  if (!selectedProjectId && projects.length > 0) {
    setSelectedProjectId(projects[0].id);
  }

  if (!isOpen) return null;

  const activeProjectId = initialProjectId || selectedProjectId;

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;
    const newFiles = Array.from(files);

    // Filter out duplicates based on file name & size
    setSelectedFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const uniqueNew = newFiles.filter((f) => !existingKeys.has(`${f.name}-${f.size}`));
      return [...prev, ...uniqueNew];
    });

    if (!title && newFiles.length > 0) {
      setTitle(newFiles[0].name.replace(/\.[^/.]+$/, ""));
    }
    setError(null);
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    handleFileSelect(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!activeProjectId) {
      setError("Please select a target project for document upload.");
      return;
    }

    if (selectedFiles.length === 0) {
      setError("Please select at least one document file to upload.");
      return;
    }

    setUploading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const formData = new FormData();
      formData.append("projectId", activeProjectId);
      formData.append("category", category);
      if (title) formData.append("title", title);
      if (description) formData.append("description", description);

      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to upload document batch.");

      setSuccessMessage(
        `${selectedFiles.length} document(s) uploaded to cloud storage successfully!`
      );
      setSelectedFiles([]);
      setTitle("");
      setDescription("");

      if (onSuccess) onSuccess();

      // Auto close after brief delay
      setTimeout(() => {
        onClose();
        setSuccessMessage(null);
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Failed to upload document batch to cloud.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-[#e3e8ee] rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#533afd]/10 text-[#533afd] flex items-center justify-center">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Cloud Document Batch Uploader</h3>
              <p className="text-xs text-[#64748d]">
                Uploading as{" "}
                <span className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                  userRole === "CONTRACTOR" ? "bg-[#533afd]/10 text-[#533afd]"
                  : userRole === "NODAL_OFFICER" ? "bg-blue-100 text-blue-700"
                  : userRole === "ADMIN" ? "bg-amber-100 text-amber-700"
                  : "bg-slate-100 text-slate-600"
                }`}>{userRole}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-[#64748d] hover:text-[#0d253d] flex items-center justify-center transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {/* Target Project Selection (If not pre-filled) */}
          {!initialProjectId && (
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                Target Project <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Category & Title */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                Document Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                Document Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. LOA Tender Corrigendum No. 2"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
              />
            </div>
          </div>

          {/* Optional Description */}
          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1 flex items-center justify-between">
              <span>Optional Description</span>
              <span className="text-[10px] text-[#64748d] font-normal">Context, remarks, or revision notes</span>
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter optional description, contractual references, or notes for this upload batch..."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d]"
            />
          </div>

          {/* File Picker & Drag-and-Drop Area */}
          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1">
              Select Document Files <span className="text-rose-500">*</span>
            </label>
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#a8c3de] hover:border-[#533afd] rounded-xl p-5 bg-[#f6f9fc] hover:bg-[#533afd]/5 transition-all text-center cursor-pointer flex flex-col items-center justify-center gap-1.5"
            >
              <FolderOpen className="w-7 h-7 text-[#533afd]" />
              <p className="text-xs font-semibold text-[#0d253d]">
                Click to browse or Drag & Drop multiple files
              </p>
              <p className="text-[10px] text-[#64748d]">
                Supports PDF, DOCX, XLSX, DWG, PNG, JPG (Multiple files in single batch)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => handleFileSelect(e.target.files)}
                className="hidden"
              />
            </div>
          </div>

          {/* Uploaded Files Preview & Individual Delete Action */}
          {selectedFiles.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0d253d]">
                <span>Selected Files ({selectedFiles.length})</span>
                <button
                  type="button"
                  onClick={() => setSelectedFiles([])}
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  Clear All
                </button>
              </div>

              <div className="max-h-36 overflow-y-auto space-y-1.5 border border-[#e3e8ee] rounded-xl p-2 bg-[#f6f9fc]">
                {selectedFiles.map((f, idx) => (
                  <div
                    key={`${f.name}-${f.size}-${idx}`}
                    className="p-2 bg-white border border-[#e3e8ee] rounded-lg text-xs flex items-center justify-between gap-2 shadow-2xs group hover:border-[#533afd]"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="w-4 h-4 text-[#533afd] shrink-0" />
                      <span className="font-medium text-[#0d253d] truncate">{f.name}</span>
                      <span className="text-[10px] text-[#64748d] font-mono shrink-0">
                        ({formatFileSize(f.size)})
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveFile(idx)}
                      className="w-6 h-6 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-all shrink-0"
                      title="Remove file from batch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              {error}
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              {successMessage}
            </div>
          )}
        </form>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
          <span className="text-[11px] text-[#64748d]">
            {selectedFiles.length > 0 ? `${selectedFiles.length} file(s) ready` : "No files selected"}
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-[#64748d] hover:text-[#0d253d] px-4 py-2"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={uploading || selectedFiles.length === 0}
              className="bg-[#533afd] text-white hover:bg-[#4434d4] disabled:opacity-50 text-xs font-semibold px-6 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-2"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
              {uploading ? "Uploading to Cloud..." : `Upload ${selectedFiles.length || ""} File(s)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
