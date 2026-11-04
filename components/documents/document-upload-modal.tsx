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
  Send,
  Building2,
  Paperclip,
} from "lucide-react";
import { Select } from "@/components/ui/select";

interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId?: string;
  userRole?: string;
  defaultCategory?: string;
  onSuccess?: () => void;
}

const CATEGORIES = [
  { value: "SITE_INSTRUCTION", label: "Official Site Instruction / Directive" },
  { value: "CONTRACTUAL_LETTER", label: "Contractual Notice / Official Letter" },
  { value: "TECHNICAL_SUBMITTAL", label: "Technical Submittal / Proposal" },
  { value: "DESIGN_DRAWING", label: "Design Drawing & Technical Specification" },
  { value: "TEST_REPORT", label: "Inspection & Quality Test Certificate" },
  { value: "BILLING_ENCLOSURE", label: "Measurement Sheet / Billing Enclosure" },
  { value: "MINUTES_OF_MEETING", label: "Minutes of Meeting (MoM)" },
  { value: "GENERAL", label: "General Project Communication & Records" },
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

  if (!selectedProjectId && projects.length > 0) {
    setSelectedProjectId(projects[0].id);
  }

  if (!isOpen) return null;

  const activeProjectId = initialProjectId || selectedProjectId;

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;
    const newFiles = Array.from(files);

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
      setError("Please select a target project.");
      return;
    }

    if (!title.trim()) {
      setError("Please enter a subject or reference number for this official communication.");
      return;
    }

    if (selectedFiles.length === 0) {
      setError("Please attach at least one document or enclosure.");
      return;
    }

    setUploading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const formData = new FormData();
      formData.append("projectId", activeProjectId);
      formData.append("category", category);
      formData.append("title", title.trim());
      if (description.trim()) formData.append("description", description.trim());

      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record communication and upload files.");

      setSuccessMessage("Official communication & documents recorded successfully in project file!");
      setSelectedFiles([]);
      setTitle("");
      setDescription("");

      if (onSuccess) onSuccess();

      setTimeout(() => {
        onClose();
        setSuccessMessage(null);
      }, 1200);
    } catch (err: any) {
      setError(err.message || "Failed to record official communication.");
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
            <div className="w-10 h-10 rounded-xl bg-[#047857]/10 text-[#047857] flex items-center justify-center">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Official Project Communication & Document Filing</h3>
              <p className="text-xs text-[#64748d]">
                Exchanging official contractual correspondence between JKSPDC and Contractor.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={uploading}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-[#64748d] hover:text-[#0d253d] flex items-center justify-center transition-all disabled:opacity-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1">
          <fieldset disabled={uploading} className="space-y-4 border-0 p-0 m-0 min-w-0">
            {/* Target Project Selection (If not pre-filled) */}
            {!initialProjectId && (
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  Target Project <span className="text-rose-500">*</span>
                </label>
                <Select
                  required
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  placeholder="-- Select Target Project --"
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.title}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {/* Subject / Reference No. & Category */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  Subject / Reference No. <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Site Instruction #04 or LOA Acceptance"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d] font-medium focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  Communication Category <span className="text-rose-500">*</span>
                </label>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Official Message / Letter Body */}
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                Official Remarks / Letter Text (Optional)
              </label>
              <textarea
                rows={3}
                placeholder="Enter official correspondence remarks, directives, observations, or enclosure details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d] focus:bg-white transition-all"
              />
            </div>

            {/* File Drag-and-Drop Area */}
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                Attached Documents & Enclosures <span className="text-rose-500">*</span>
              </label>
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#a8c3de] hover:border-[#047857] bg-[#f6f9fc] hover:bg-emerald-50/20 rounded-xl p-5 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 group"
              >
                <input
                  type="file"
                  multiple
                  ref={fileInputRef}
                  onChange={(e) => handleFileSelect(e.target.files)}
                  className="hidden"
                  accept=".pdf,.dwg,.dxf,.doc,.docx,.xls,.xlsx,.zip,.rar,.png,.jpg,.jpeg"
                />
                <div className="w-10 h-10 rounded-full bg-white border border-[#e3e8ee] text-[#047857] flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                  <Paperclip className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0d253d]">
                    Click to attach or drag & drop files here
                  </p>
                  <p className="text-[10px] text-[#64748d] mt-0.5">
                    Supports PDF, CAD (DWG), Word, Excel, and Images (up to 50MB each)
                  </p>
                </div>
              </div>
            </div>

            {/* Selected Files List */}
            {selectedFiles.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                <span className="text-[10px] font-bold text-[#64748d] uppercase tracking-wider block">
                  Enclosures Selected ({selectedFiles.length})
                </span>
                <div className="space-y-1.5">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="p-2.5 bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        <FileText className="w-4 h-4 text-[#047857] shrink-0" />
                        <span className="font-medium text-[#0d253d] truncate">{file.name}</span>
                        <span className="text-[10px] text-[#64748d] font-mono shrink-0">
                          ({formatFileSize(file.size)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="pt-3 border-t border-[#e3e8ee] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={uploading}
                className="px-4 py-2 border border-[#cbd5e1] text-[#64748d] hover:bg-slate-100 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading || selectedFiles.length === 0}
                className="bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Record & Send Communication
                  </>
                )}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
