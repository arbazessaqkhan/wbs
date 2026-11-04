"use client";

import { useState, useRef } from "react";
import { UploadCloud, FileText, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { Select } from "@/components/ui/select";

interface CloudUploadDropzoneProps {
  projectId: string;
  userRole: string;
  phaseId?: string;
  milestoneId?: string;
  defaultCategory?: string;
  onSuccess?: () => void;
}

const CATEGORIES = [
  { value: "LOA_DOCUMENT", label: "LOA (Tender & Corrigendums)" },
  { value: "WBS_SCHEDULE", label: "Work Breakdown Schedule (WBS)" },
  { value: "CONTRACTOR_SUBMISSION", label: "Contractor Submission (QA/Safety/BG)" },
  { value: "DESIGN_DRAWING", label: "Design Drawing & Technical Spec" },
  { value: "EWS_TEST_REPORT", label: "EWS Calibration & Test Certificate" },
  { value: "GENERAL", label: "General Project Document" },
];

export function CloudUploadDropzone({
  projectId,
  userRole,
  phaseId,
  milestoneId,
  defaultCategory = "GENERAL",
  onSuccess,
}: CloudUploadDropzoneProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(defaultCategory);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      if (!title) setTitle(selected.name);
      setError(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selected = e.dataTransfer.files[0];
      setFile(selected);
      if (!title) setTitle(selected.name);
      setError(null);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a file to upload.");
      return;
    }

    setUploading(true);
    setError(null);
    setUploadSuccess(false);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("projectId", projectId);
      formData.append("title", title || file.name);
      formData.append("category", category);
      if (phaseId) formData.append("phaseId", phaseId);
      if (milestoneId) formData.append("milestoneId", milestoneId);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      setUploadSuccess(true);
      setUploadedUrl(data.fileUrl);
      setFile(null);
      setTitle("");

      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to upload file to cloud storage.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] text-[#047857] uppercase font-bold tracking-wider">Cloud Storage Upload</span>
          <h3 className="text-sm font-semibold text-[#0d253d]">Upload Contract & Execution Documents</h3>
          <p className="text-xs text-[#64748d]">Documents are stored in cloud storage and version controlled</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <fieldset disabled={uploading} className="space-y-4 border-0 p-0 m-0 min-w-0">
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className="border-2 border-dashed border-[#a8c3de] hover:border-[#047857] rounded-xl p-6 bg-[#f6f9fc] hover:bg-[#047857]/5 transition-all text-center cursor-pointer flex flex-col items-center justify-center gap-2"
        >
          <UploadCloud className="w-8 h-8 text-[#047857]" />
          <div>
            <p className="text-xs font-semibold text-[#0d253d]">
              {file ? file.name : "Drag & Drop file here, or click to browse"}
            </p>
            <p className="text-[10px] text-[#64748d] mt-0.5">
              Supports PDF, DOCX, XLSX, PNG, JPG (Max 50MB)
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {file && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] text-[#64748d] font-semibold block mb-1">Document Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
              />
            </div>
            <div>
              <label className="text-[10px] text-[#64748d] font-semibold block mb-1">Document Category</label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full"
                triggerClassName="bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            {error}
          </div>
        )}

        {uploadSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              Document uploaded to cloud storage successfully!
            </div>
            {uploadedUrl && (
              <a
                href={uploadedUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-bold underline hover:text-emerald-800"
              >
                View File
              </a>
            )}
          </div>
        )}

        {file && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="bg-[#047857] text-white text-xs font-semibold px-6 py-2 rounded-full hover:bg-[#065f46] transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
              {uploading ? "Uploading to Cloud..." : "Upload Document"}
            </button>
          </div>
        )}
        </fieldset>
      </form>
    </div>
  );
}
