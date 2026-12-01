"use client";

import { useState } from "react";
import { DocumentDTO } from "@/types";
import { DocumentUploadModal } from "@/components/documents/document-upload-modal";
import {
  FileText,
  Download,
  Lock,
  Unlock,
  Trash2,
  RotateCcw,
  Search,
  Filter,
  Loader2,
  Send,
  MessageSquare,
  Building2,
  Calendar,
  Layers,
  Paperclip,
  ExternalLink,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Select } from "@/components/ui/select";
import { format } from "date-fns";

interface DocumentVersionTableProps {
  documents: (DocumentDTO & { projectTitle?: string; projectCode?: string })[];
  userRole?: string;
  userId?: string;
  onRefresh?: () => void;
}

// Helper to resolve document uploader identity & role
export function getUploaderInfo(doc: any) {
  if (doc.uploadedBy?.name && doc.uploadedBy?.role) {
    return { name: doc.uploadedBy.name, role: doc.uploadedBy.role };
  }
  const id = doc.uploadedById || "";
  if (id.includes("ADMIN") || id.includes("admin")) {
    return { name: "System Administrator", role: "ADMIN" };
  }
  if (id.includes("NODAL") || id.includes("nodal")) {
    return { name: "JKSPDC Nodal Officer", role: "NODAL_OFFICER" };
  }
  if (id.includes("CONTRACTOR") || id.includes("contractor")) {
    return { name: "Contractor Representative", role: "CONTRACTOR" };
  }
  if (id.includes("SITE") || id.includes("site")) {
    return { name: "JKSPDC Site Engineer", role: "SITE_ENGINEER" };
  }
  if (id.includes("FINANCE") || id.includes("finance")) {
    return { name: "JKSPDC Finance Officer", role: "FINANCE_OFFICER" };
  }
  return {
    name: doc.uploadedBy?.name || "Official User",
    role: doc.uploadedBy?.role || "USER",
  };
}

// Role badge styling
function getRoleBadge(role?: string) {
  switch (role) {
    case "CONTRACTOR":
      return "bg-amber-100 text-amber-900 border border-amber-300";
    case "NODAL_OFFICER":
      return "bg-blue-100 text-blue-900 border border-blue-300";
    case "ADMIN":
      return "bg-purple-100 text-purple-900 border border-purple-300";
    case "SITE_ENGINEER":
      return "bg-emerald-100 text-emerald-900 border border-emerald-300";
    default:
      return "bg-slate-100 text-slate-800 border border-slate-300";
  }
}

export function DocumentVersionTable({
  documents,
  userRole = "CONTRACTOR",
  userId,
  onRefresh,
}: DocumentVersionTableProps) {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState<"stream" | "table">("stream");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const isAdmin = userRole === "ADMIN" || userRole === "MANAGEMENT";
  const isNodal = userRole === "NODAL_OFFICER";
  const canLock = isAdmin || isNodal;

  // Active documents
  const activeDocs = documents.filter((d) => !d.isArchived);

  // Filter logic
  const filteredDocs = activeDocs.filter((doc) => {
    const matchesSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.description && doc.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (doc.projectTitle && doc.projectTitle.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (doc.projectCode && doc.projectCode.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = categoryFilter === "ALL" || doc.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  // Extract unique categories
  const categories = Array.from(new Set(activeDocs.map((d) => d.category).filter(Boolean)));

  const handleLockToggle = async (docId: string, currentLocked: boolean) => {
    setLoadingAction(`lock-${docId}`);
    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isLocked: !currentLocked }),
      });
      if (!res.ok) throw new Error("Failed to update lock status");
      if (onRefresh) onRefresh();
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDelete = async (docId: string, title: string) => {
    if (!confirm(`Are you sure you want to delete '${title}'? This action cannot be undone.`)) return;

    setLoadingAction(`delete-${docId}`);
    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete document");
      if (onRefresh) onRefresh();
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const formatFileSize = (bytes?: number | null) => {
    if (!bytes || bytes <= 0) return "N/A";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl shadow-xs overflow-hidden space-y-0">
      {/* Header Bar */}
      <div className="p-5 border-b border-[#e3e8ee] bg-[#f8fafc] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] text-[#047857] uppercase font-bold tracking-wider flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#047857]" />
            Official Correspondence & Contractual Records
          </span>
          <h3 className="text-sm font-semibold text-[#0d253d]">
            Official Communication & Document Portal
          </h3>
          <p className="text-xs text-[#64748d]">
            Official letters, site directives, technical submittals, drawings, and enclosures exchanged between JKSPDC and Contractors.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-white border border-[#cbd5e1] rounded-lg p-0.5 shadow-2xs">
            <button
              onClick={() => setViewMode("stream")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === "stream"
                  ? "bg-[#047857] text-white shadow-2xs"
                  : "text-[#64748d] hover:text-[#0d253d]"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Correspondence Stream
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === "table"
                  ? "bg-[#047857] text-white shadow-2xs"
                  : "text-[#64748d] hover:text-[#0d253d]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Enclosures Table
            </button>
          </div>

          {/* New Official Communication Button */}
          <button
            onClick={() => setShowUploadModal(true)}
            className="bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold px-4 py-2 rounded-lg transition-all shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            Send Letter / Upload Enclosure
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 border-b border-[#e3e8ee] bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 flex-1 min-w-[260px] max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-[#64748d] absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by subject, letter ref, or remarks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-[#f8fafc] border border-[#cbd5e1] rounded-lg text-xs text-[#0d253d] focus:bg-white focus:border-[#047857] transition-all"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-[#64748d]" />
          <span className="text-[11px] font-semibold text-[#64748d]">Category:</span>
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-48"
            triggerClassName="bg-[#f8fafc] border border-[#cbd5e1] rounded-lg px-2.5 py-1.5 text-xs text-[#0d253d] font-medium"
            aria-label="Filter documents by category"
          >
            <option value="ALL">All Categories ({activeDocs.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat.replace(/_/g, " ")}
              </option>
            ))}
          </Select>

          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="text-[11px] text-[#047857] hover:underline font-semibold ml-2 cursor-pointer"
            >
              Clear Search
            </button>
          )}
        </div>
      </div>

      {/* Content Area */}
      {filteredDocs.length === 0 ? (
        <div className="p-12 text-center bg-white text-xs text-[#64748d] space-y-2">
          <FileText className="w-8 h-8 text-[#a8c3de] mx-auto" />
          <p className="font-semibold text-[#0d253d]">No official communications or documents found.</p>
          <p className="text-[11px] text-[#64748d]">
            Click <strong>"Send Letter / Upload Enclosure"</strong> to record official correspondence.
          </p>
        </div>
      ) : viewMode === "stream" ? (
        /* ========================================================= */
        /* VIEW 1: CORRESPONDENCE & OFFICIAL COMMUNICATIONS STREAM   */
        /* ========================================================= */
        <div className="p-6 space-y-4 bg-[#f8fafc] max-h-[720px] overflow-y-auto">
          {filteredDocs.map((doc) => {
            const { name: uploaderName, role: uploaderRole } = getUploaderInfo(doc);
            const isDeletable = isAdmin || (userId && userId === doc.uploadedById);

            return (
              <div
                key={doc.id}
                className="bg-white border border-[#e2e8f0] rounded-xl p-5 space-y-3 shadow-2xs hover:border-[#cbd5e1] transition-all"
              >
                {/* Header: Subject, Category, Sender, Date */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f1f5f9] pb-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#0f172a]">{doc.title}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-[#475569] border border-slate-200 font-bold uppercase">
                        {doc.category.replace(/_/g, " ")}
                      </span>
                      {doc.projectCode && (
                        <span className="text-[10px] font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {doc.projectCode}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#64748d] text-[11px]">Exchanged By:</span>
                      <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${getRoleBadge(uploaderRole)}`}>
                        {uploaderName} ({uploaderRole.replace(/_/g, " ")})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-[#64748d] font-mono flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#64748d]" />
                      {doc.createdAt ? format(new Date(doc.createdAt), "MMM dd, yyyy 'at' hh:mm a") : "N/A"}
                    </span>

                    {/* Lock & Delete Actions */}
                    {canLock && (
                      <button
                        onClick={() => handleLockToggle(doc.id, Boolean(doc.isLocked))}
                        disabled={loadingAction === `lock-${doc.id}`}
                        title={doc.isLocked ? "Unlock Document" : "Lock Document"}
                        className="text-slate-400 hover:text-amber-700 p-1 cursor-pointer transition-colors"
                      >
                        {doc.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-700" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    )}

                    {isDeletable && (
                      <button
                        onClick={() => handleDelete(doc.id, doc.title)}
                        disabled={loadingAction === `delete-${doc.id}`}
                        title="Delete Official Entry"
                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Message Body / Remarks */}
                {doc.description && (
                  <p className="text-xs text-[#334155] leading-relaxed font-sans bg-[#f8fafc] p-3 rounded-lg border border-[#e2e8f0] whitespace-pre-wrap">
                    {doc.description}
                  </p>
                )}

                {/* Attached Enclosure File Card */}
                {doc.fileUrl && (
                  <div className="p-3 bg-white border border-[#cbd5e1] rounded-xl flex items-center justify-between gap-3 text-xs hover:border-[#047857] transition-all group">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#047857] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="overflow-hidden">
                        <span className="font-semibold text-[#0d253d] truncate block group-hover:text-[#047857]">
                          {doc.title}
                        </span>
                        <span className="text-[10px] text-[#64748d] font-mono">
                          Enclosure File ({formatFileSize(doc.fileSize)})
                        </span>
                      </div>
                    </div>

                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-emerald-50 hover:bg-emerald-100 text-[#047857] border border-emerald-200 text-xs font-bold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      View / Download
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* ========================================================= */
        /* VIEW 2: RECORDS & ENCLOSURES TABULAR REGISTER             */
        /* ========================================================= */
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
              <tr>
                <th className="p-3 pl-5">Document Title & Reference</th>
                {documents.some((d) => d.projectCode) && <th className="p-3">Project</th>}
                <th className="p-3">Category</th>
                <th className="p-3">Attached File Size</th>
                <th className="p-3">Exchanged By</th>
                <th className="p-3">Date</th>
                <th className="p-3 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {filteredDocs.map((doc) => {
                const { name: uploaderName, role: uploaderRole } = getUploaderInfo(doc);
                const isDeletable = isAdmin || (userId && userId === doc.uploadedById);

                return (
                  <tr key={doc.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                    {/* Document Title */}
                    <td className="p-3 pl-5 font-medium text-[#0d253d]">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-[#047857] shrink-0" />
                        <div>
                          <span className="font-semibold text-[#0d253d] block">{doc.title}</span>
                          {doc.description && (
                            <p className="text-[10px] text-[#64748d] line-clamp-1">{doc.description}</p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Project Code */}
                    {documents.some((d) => d.projectCode) && (
                      <td className="p-3 text-[#0d253d] font-mono font-semibold text-[11px]">
                        {doc.projectCode || "N/A"}
                      </td>
                    )}

                    {/* Category */}
                    <td className="p-3">
                      <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-[#64748d] font-mono">
                        {doc.category.replace(/_/g, " ")}
                      </span>
                    </td>

                    {/* File Size */}
                    <td className="p-3 font-mono text-[11px] text-[#64748d]">
                      {formatFileSize(doc.fileSize)}
                    </td>

                    {/* Exchanged By */}
                    <td className="p-3">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${getRoleBadge(uploaderRole)}`}>
                        {uploaderName}
                      </span>
                    </td>

                    {/* Date */}
                    <td className="p-3 text-[11px] font-mono text-[#64748d]">
                      {doc.createdAt ? format(new Date(doc.createdAt), "MMM dd, yyyy") : "N/A"}
                    </td>

                    {/* Actions */}
                    <td className="p-3 pr-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {doc.fileUrl && (
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="Download Document"
                            className="bg-[#047857]/10 hover:bg-[#047857]/20 text-[#047857] p-1.5 rounded-md transition-all inline-flex items-center gap-1 font-bold text-[11px]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download
                          </a>
                        )}

                        {canLock && (
                          <button
                            onClick={() => handleLockToggle(doc.id, Boolean(doc.isLocked))}
                            disabled={loadingAction === `lock-${doc.id}`}
                            title={doc.isLocked ? "Unlock Document" : "Lock Document"}
                            className="text-slate-400 hover:text-amber-700 p-1.5 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            {doc.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-700" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                        )}

                        {isDeletable && (
                          <button
                            onClick={() => handleDelete(doc.id, doc.title)}
                            disabled={loadingAction === `delete-${doc.id}`}
                            title="Delete"
                            className="text-slate-400 hover:text-rose-600 p-1.5 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Upload & Communication Modal */}
      <DocumentUploadModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        userRole={userRole}
        onSuccess={() => {
          if (onRefresh) onRefresh();
          queryClient.invalidateQueries({ queryKey: ["projects"] });
        }}
      />
    </div>
  );
}
