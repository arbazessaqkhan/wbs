"use client";

import { useState } from "react";
import { Upload, FileText, CheckCircle, XCircle } from "lucide-react";

interface DocumentUploadModalProps {
  projectId: string;
  userRole?: string;
  onSuccess?: () => void;
}

export function DocumentUploadModal({ projectId, userRole = "CONTRACTOR", onSuccess }: DocumentUploadModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Design");
  const [fileUrl, setFileUrl] = useState("");
  const [loading, setLoading] = useState(false);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`/api/projects/${projectId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          fileUrl: fileUrl || `https://example.com/docs/${encodeURIComponent(title)}.pdf`,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert(`Document version v${data.version} submitted successfully!`);
        setTitle("");
        setFileUrl("");
        if (onSuccess) onSuccess();
      } else {
        alert(data.error || "Failed to upload document");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
      <div>
        <span className="text-[10px] text-[#533afd] uppercase font-bold tracking-wider">Document Action</span>
        <h3 className="text-sm font-semibold text-[#0d253d]">Upload Submission / Re-submission Document</h3>
        <p className="text-xs text-[#64748d]">Submits new documents with automatic versioning (v1 → v2 revision trail)</p>
      </div>

      <form onSubmit={handleUpload} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Document Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Detailed Hydro Design & Layout Schematic"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Document Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            >
              <option value="Design">Design & Drawings</option>
              <option value="WBS">WBS Schedule</option>
              <option value="InspectionReport">Site Inspection Report</option>
              <option value="BillingDoc">Billing / Invoice Document</option>
              <option value="CompletionCert">Completion Certificate</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">File URL / Attachment Reference</label>
          <input
            type="url"
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            placeholder="https://example.com/docs/drawing-v2.pdf"
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="bg-[#533afd] text-white text-xs font-semibold px-6 py-2 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-2"
          >
            <Upload className="w-3.5 h-3.5" />
            {loading ? "Uploading..." : "Upload & Create New Version"}
          </button>
        </div>
      </form>
    </div>
  );
}
