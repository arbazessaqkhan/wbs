"use client";

import { useState } from "react";
import { DocumentDTO } from "@/types";
import { DocumentReviewModal } from "@/components/documents/document-review-modal";
import {
  FileText,
  Download,
  Lock,
  Unlock,
  Trash2,
  RotateCcw,
  XCircle,
  EyeOff,
  User,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MessageSquare,
} from "lucide-react";
import { format } from "date-fns";

interface DocumentVersionTableProps {
  documents: (DocumentDTO & { projectTitle?: string; projectCode?: string })[];
  userRole?: string;
  userId?: string;
  onRefresh?: () => void;
}

// Role badge color mapping
function getRoleBadgeColor(role?: string) {
  switch (role) {
    case "CONTRACTOR":
      return "bg-[#533afd]/10 text-[#533afd]";
    case "NODAL_OFFICER":
      return "bg-blue-100 text-blue-700";
    case "ADMIN":
      return "bg-amber-100 text-amber-700";
    case "SITE_ENGINEER":
      return "bg-emerald-100 text-emerald-700";
    case "FINANCE_OFFICER":
      return "bg-teal-100 text-teal-700";
    case "MANAGEMENT":
      return "bg-slate-200 text-slate-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export function DocumentVersionTable({
  documents,
  userRole = "NODAL_OFFICER",
  userId,
  onRefresh,
}: DocumentVersionTableProps) {
  const [viewTab, setViewTab] = useState<"active" | "trash">("active");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [reviewingDoc, setReviewingDoc] = useState<
    (DocumentDTO & { projectTitle?: string; projectCode?: string }) | null
  >(null);

  const userRoleUpper = (userRole || "").toUpperCase();
  const isAdmin = userRoleUpper === "ADMIN";
  const isNodal = userRoleUpper === "NODAL_OFFICER";
  const canLock = isAdmin || isNodal;
  const isContractor = userRoleUpper === "CONTRACTOR";

  // Filter documents based on role, tab, and status filter
  const filteredDocs = (documents || []).filter((doc) => {
    // If Contractor: hide if hiddenForContractor is true
    if (isContractor && doc.hiddenForContractor) return false;

    // Filter by Active vs Archived
    const matchesTab = viewTab === "active" ? !doc.isArchived : doc.isArchived;
    if (!matchesTab) return false;

    // Filter by Review Status
    if (statusFilter !== "ALL") {
      const docStatus = doc.status || "SUBMITTED";
      if (statusFilter === "PENDING" && docStatus !== "SUBMITTED" && docStatus !== "PENDING") return false;
      if (statusFilter === "APPROVED" && docStatus !== "APPROVED") return false;
      if (statusFilter === "REVISION_REQUESTED" && docStatus !== "REVISION_REQUESTED") return false;
      if (statusFilter === "REJECTED" && docStatus !== "REJECTED") return false;
    }

    return true;
  });

  const handleAction = async (
    documentId: string,
    action: "lock" | "unlock" | "soft-delete" | "restore" | "hard-delete"
  ) => {
    if (
      action === "hard-delete" &&
      !confirm(
        "Are you sure you want to permanently hard delete this file from cloud storage? This action cannot be undone."
      )
    ) {
      return;
    }

    if (action === "soft-delete" && !confirm("Move this document to trash?")) {
      return;
    }

    setLoadingId(documentId);
    try {
      if (action === "hard-delete") {
        const res = await fetch(`/api/documents/${documentId}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to hard delete document");
        alert("Document permanently deleted from cloud.");
      } else {
        const res = await fetch(`/api/documents/${documentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update document");
      }

      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoadingId(null);
    }
  };

  const hasProjectInfo = documents?.some((d) => d.projectCode || d.projectTitle);

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs space-y-0">
      {/* Table Top Controls & Tabs */}
      <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider">
            Document Vault & Governance Control
          </h3>
          <span className="text-[10px] bg-[#533afd]/10 text-[#533afd] font-mono px-2.5 py-0.5 rounded-full font-bold">
            {filteredDocs.length} File(s)
          </span>

          {/* Review Status Filter Pills */}
          {viewTab === "active" && (
            <div className="flex items-center gap-1 bg-white border border-[#e3e8ee] p-0.5 rounded-full text-[10px]">
              {[
                { key: "ALL", label: "All Status" },
                { key: "PENDING", label: "Pending Review" },
                { key: "APPROVED", label: "Approved" },
                { key: "REVISION_REQUESTED", label: "Revision Requested" },
                { key: "REJECTED", label: "Rejected" },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setStatusFilter(f.key)}
                  className={`px-2.5 py-0.5 rounded-full font-semibold transition-all ${
                    statusFilter === f.key
                      ? "bg-[#533afd] text-white shadow-2xs"
                      : "text-[#64748d] hover:bg-slate-100"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tab Filters: Active vs Archived / Trash Vault */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewTab("active")}
            className={`text-xs font-semibold px-3 py-1 rounded-full transition-all ${
              viewTab === "active"
                ? "bg-[#533afd] text-white shadow-xs"
                : "bg-slate-100 text-[#64748d] hover:bg-slate-200"
            }`}
          >
            Active Documents
          </button>
          <button
            onClick={() => setViewTab("trash")}
            className={`text-xs font-semibold px-3 py-1 rounded-full transition-all ${
              viewTab === "trash"
                ? "bg-slate-800 text-white shadow-xs"
                : "bg-slate-100 text-[#64748d] hover:bg-slate-200"
            }`}
          >
            Archived / Trash Vault
          </button>
        </div>
      </div>

      {filteredDocs.length === 0 ? (
        <div className="p-8 text-center bg-white text-xs text-[#64748d] space-y-2">
          <FileText className="w-8 h-8 text-[#a8c3de] mx-auto" />
          <p className="font-semibold text-[#0d253d]">
            {viewTab === "active" ? "No matching active documents found" : "No archived files in trash vault"}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
              <tr>
                <th className="p-3">Document Title & Description</th>
                {hasProjectInfo && <th className="p-3">Project</th>}
                <th className="p-3">Category</th>
                <th className="p-3">Version</th>
                <th className="p-3">Review & Governance Status</th>
                <th className="p-3">Uploaded By</th>
                <th className="p-3">Date</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {filteredDocs.map((doc) => {
                const uploaderRole =
                  doc.uploadedBy?.role ||
                  (doc.category === "LOA_DOCUMENT"
                    ? "NODAL_OFFICER"
                    : doc.uploadedById === "cms5vkkn400008svrm3fdjkn0" || doc.uploadedById?.includes("NODAL_OFFICER")
                    ? "NODAL_OFFICER"
                    : "CONTRACTOR");
                const uploaderName = doc.uploadedBy?.name || uploaderRole;
                const uploaderId = doc.uploadedById;

                // Ownership-based delete:
                const isSameRole = userRoleUpper === uploaderRole;
                const isSameUser = userId
                  ? userId === uploaderId || (userRoleUpper === "NODAL_OFFICER" && uploaderRole === "NODAL_OFFICER")
                  : false;
                const isDocOwner = isSameRole || isSameUser;
                const canUserDelete = isAdmin || isDocOwner;

                const isContractorDoc = uploaderRole === "CONTRACTOR";
                const showLockControl = canLock && isContractorDoc;

                const docStatus = doc.status || "SUBMITTED";

                return (
                  <tr key={doc.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                    {/* Title & Description & Review Feedback */}
                    <td className="p-3 font-medium text-[#0d253d]">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#533afd] shrink-0" />
                          <div>
                            <span className="font-semibold text-[#0d253d]">{doc.title}</span>
                            {doc.description && (
                              <p className="text-[10px] text-[#64748d] font-normal line-clamp-1">
                                {doc.description}
                              </p>
                            )}
                          </div>
                          {doc.isLatest && (
                            <span className="text-[9px] bg-[#533afd]/15 text-[#533afd] px-2 py-0.5 rounded-full font-extrabold shrink-0">
                              LATEST (v{doc.version})
                            </span>
                          )}
                        </div>

                        {/* Display Nodal Officer Technical Remarks if present */}
                        {doc.reviewNotes && (
                          <div className="ml-6 p-2 bg-[#f8fafc] border-l-2 border-[#533afd] text-[10px] text-[#334155] rounded-r-md flex items-start gap-1.5 mt-1">
                            <MessageSquare className="w-3 h-3 text-[#533afd] shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold text-[#0d253d]">N.O. Review Note: </span>
                              <span>{doc.reviewNotes}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Project Code */}
                    {hasProjectInfo && (
                      <td className="p-3 text-[#0d253d] font-mono text-[11px]">
                        <span className="font-semibold">{doc.projectCode || "N/A"}</span>
                      </td>
                    )}

                    {/* Category */}
                    <td className="p-3">
                      <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-[#64748d] font-mono">
                        {doc.category}
                      </span>
                    </td>

                    {/* Version */}
                    <td className="p-3 font-tabular font-semibold text-[#0d253d]">
                      v{doc.version}.0
                    </td>

                    {/* Review Decision & Governance Status */}
                    <td className="p-3">
                      <div className="flex flex-col gap-1.5">
                        {/* Technical Review Badge */}
                        {docStatus === "APPROVED" ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200 w-fit">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> APPROVED
                          </span>
                        ) : docStatus === "REVISION_REQUESTED" ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full border border-amber-200 w-fit">
                            <AlertTriangle className="w-3 h-3 text-amber-600" /> REVISION REQUESTED
                          </span>
                        ) : docStatus === "REJECTED" ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-rose-50 text-rose-700 px-2.5 py-0.5 rounded-full border border-rose-200 w-fit">
                            <XCircle className="w-3 h-3 text-rose-600" /> REJECTED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full border border-blue-200 w-fit">
                            <Clock className="w-3 h-3 text-blue-600" /> PENDING REVIEW
                          </span>
                        )}

                        {/* Lock / Hidden Badge */}
                        <div className="flex items-center gap-1">
                          {isContractorDoc ? (
                            doc.isLocked ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-200 w-fit">
                                <Lock className="w-2.5 h-2.5 text-amber-600" /> Locked
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[9px] font-medium text-emerald-600 w-fit">
                                <Unlock className="w-2.5 h-2.5" /> Unlocked
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[9px] font-medium text-slate-500 w-fit">
                              Official Doc
                            </span>
                          )}

                          {canLock && doc.hiddenForContractor && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full border border-rose-200 w-fit">
                              <EyeOff className="w-2.5 h-2.5 text-rose-600" /> Hidden
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Uploaded By */}
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3 h-3 text-[#64748d] shrink-0" />
                        <div className="flex flex-col">
                          <span className="text-[#0d253d] font-medium text-[11px]">
                            {uploaderName}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0 rounded-sm w-fit ${getRoleBadgeColor(
                              uploaderRole
                            )}`}
                          >
                            {uploaderRole}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Upload Date */}
                    <td className="p-3 text-[11px] text-[#64748d] font-mono whitespace-nowrap">
                      {doc.createdAt ? format(new Date(doc.createdAt), "dd MMM yyyy") : "—"}
                    </td>

                    {/* Actions Column */}
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* View / Download */}
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] bg-[#533afd] text-white hover:bg-[#4434d4] px-2.5 py-1 rounded-full font-medium transition-all shadow-xs"
                        >
                          <Download className="w-3 h-3" /> View
                        </a>

                        {/* Review Drawing / Document Action (Nodal Officer & Admin ONLY) */}
                        {canLock && viewTab === "active" && (
                          <button
                            onClick={() => setReviewingDoc(doc)}
                            className="inline-flex items-center gap-1 text-[10px] bg-indigo-50 border border-[#533afd] text-[#533afd] hover:bg-indigo-100 px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer shadow-2xs"
                            title="Review Document & Technical Drawing (Approve, Request Revision, or Reject)"
                          >
                            <ShieldCheck className="w-3 h-3" /> Review
                          </button>
                        )}

                        {/* Lock / Unlock Action (ONLY for Nodal Officer & Admin) */}
                        {showLockControl && viewTab === "active" && (
                          <button
                            onClick={() => handleAction(doc.id, doc.isLocked ? "unlock" : "lock")}
                            disabled={loadingId === doc.id}
                            className={`p-1 rounded-md transition-all ${
                              doc.isLocked
                                ? "bg-amber-100 hover:bg-amber-200 text-amber-800"
                                : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                            }`}
                            title={
                              doc.isLocked
                                ? "Unlock Document"
                                : "Lock Document (Prevents contractor deletion)"
                            }
                          >
                            {doc.isLocked ? (
                              <Lock className="w-3.5 h-3.5 text-amber-700" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}

                        {/* Soft Delete */}
                        {canUserDelete && viewTab === "active" && (
                          <button
                            onClick={() => handleAction(doc.id, "soft-delete")}
                            disabled={loadingId === doc.id || (isContractor && doc.isLocked)}
                            className={`p-1 rounded-md transition-all ${
                              isContractor && doc.isLocked
                                ? "opacity-30 cursor-not-allowed text-slate-400"
                                : "bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700"
                            }`}
                            title={
                              isContractor && doc.isLocked
                                ? "Cannot delete — document is locked"
                                : "Move to Trash"
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Restore Action */}
                        {canUserDelete && viewTab === "trash" && (
                          <button
                            onClick={() => handleAction(doc.id, "restore")}
                            disabled={loadingId === doc.id}
                            className="p-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-md transition-all"
                            title="Restore Document back to Active Vault"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Hard Delete Action */}
                        {canUserDelete && viewTab === "trash" && (
                          <button
                            onClick={() => handleAction(doc.id, "hard-delete")}
                            disabled={loadingId === doc.id || (isContractor && doc.isLocked)}
                            className={`p-1 rounded-md transition-all ${
                              isContractor && doc.isLocked
                                ? "opacity-30 cursor-not-allowed text-slate-400"
                                : "bg-rose-100 hover:bg-rose-200 text-rose-700"
                            }`}
                            title={
                              isContractor && doc.isLocked
                                ? "File is locked by Nodal Officer"
                                : "Permanent Hard Delete from Cloud Storage"
                            }
                          >
                            <XCircle className="w-3.5 h-3.5" />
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

      {/* Review Modal Dialog */}
      {reviewingDoc && (
        <DocumentReviewModal
          isOpen={Boolean(reviewingDoc)}
          onClose={() => setReviewingDoc(null)}
          document={reviewingDoc}
          onSuccess={() => {
            if (onRefresh) onRefresh();
          }}
        />
      )}
    </div>
  );
}
