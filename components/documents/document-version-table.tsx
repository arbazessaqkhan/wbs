"use client";

import { useState } from "react";
import { DocumentDTO } from "@/types";
import {
  FileText,
  Download,
  Lock,
  Unlock,
  Trash2,
  RotateCcw,
  XCircle,
  EyeOff,
} from "lucide-react";
import { format } from "date-fns";

interface DocumentVersionTableProps {
  documents: (DocumentDTO & { projectTitle?: string; projectCode?: string })[];
  userRole?: string;
  onRefresh?: () => void;
}

export function DocumentVersionTable({
  documents,
  userRole = "NODAL_OFFICER",
  onRefresh,
}: DocumentVersionTableProps) {
  const [viewTab, setViewTab] = useState<"active" | "trash">("active");
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const isAdmin = userRole === "ADMIN";
  const isNodal = userRole === "NODAL_OFFICER" || isAdmin;
  const isContractor = userRole === "CONTRACTOR";

  // Filter documents based on role and tab
  const filteredDocs = (documents || []).filter((doc) => {
    // If Contractor: hide if hiddenForContractor is true
    if (isContractor && doc.hiddenForContractor) return false;

    // For Nodal Officers & Others: locked docs removed on contractor side stay in Active Tab (NOT in trash)!
    if (viewTab === "active") {
      return !doc.isArchived;
    } else {
      return doc.isArchived;
    }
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
        <div className="flex items-center gap-3">
          <h3 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider">
            Document Vault & Governance Control
          </h3>
          <span className="text-[10px] bg-[#533afd]/10 text-[#533afd] font-mono px-2.5 py-0.5 rounded-full font-bold">
            {filteredDocs.length} File(s)
          </span>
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
            {viewTab === "active" ? "No active documents found" : "No archived files in trash vault"}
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
                <th className="p-3">Lock & Visibility</th>
                <th className="p-3">Uploaded By</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {filteredDocs.map((doc) => {
                const uploaderRole =
                  doc.uploadedBy?.role ||
                  (doc.category === "LOA_DOCUMENT" ? "NODAL_OFFICER" : "CONTRACTOR");

                // RULE: Delete trash icon is ONLY shown to the role who uploaded the file or Admin!
                const canUserDelete = isAdmin || userRole === uploaderRole;

                return (
                  <tr key={doc.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                    <td className="p-3 font-medium text-[#0d253d]">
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
                    </td>

                    {hasProjectInfo && (
                      <td className="p-3 text-[#0d253d] font-mono text-[11px]">
                        <span className="font-semibold">{doc.projectCode || "N/A"}</span>
                      </td>
                    )}

                    <td className="p-3">
                      <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-[#64748d] font-mono">
                        {doc.category}
                      </span>
                    </td>

                    <td className="p-3 font-tabular font-semibold text-[#0d253d]">
                      v{doc.version}.0
                    </td>

                    {/* Lock & Governance Badges (ONLY FOR NODAL / ADMIN) */}
                    <td className="p-3">
                      <div className="flex flex-col gap-1">
                        {isNodal ? (
                          <>
                            {doc.isLocked ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-200 w-fit">
                                <Lock className="w-2.5 h-2.5 text-amber-600" /> Locked by Nodal
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[9px] font-medium text-slate-500 w-fit">
                                <Unlock className="w-2.5 h-2.5" /> Unlocked
                              </span>
                            )}

                            {doc.hiddenForContractor && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full border border-rose-200 w-fit">
                                <EyeOff className="w-2.5 h-2.5 text-rose-600" /> Removed on Contractor side
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[9px] font-medium text-emerald-600 w-fit">
                            Active
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-3 text-[#64748d]">
                      {doc.uploadedBy?.name ? (
                        <span>
                          {doc.uploadedBy.name}{" "}
                          <span className="text-[9px] font-mono text-[#533afd]">
                            ({doc.uploadedBy.role || "USER"})
                          </span>
                        </span>
                      ) : (
                        <span>
                          {uploaderRole}{" "}
                          <span className="text-[9px] font-mono text-[#533afd]">({uploaderRole})</span>
                        </span>
                      )}
                    </td>

                    {/* Actions Column */}
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* View / Download */}
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] bg-[#533afd] text-white hover:bg-[#4434d4] px-2.5 py-1 rounded-full font-medium transition-all shadow-xs"
                        >
                          <Download className="w-3 h-3" /> View
                        </a>

                        {/* Nodal Officer Lock / Unlock Action */}
                        {isNodal && (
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
                                : "Lock Document (Protects file from contractor deletion)"
                            }
                          >
                            {doc.isLocked ? (
                              <Lock className="w-3.5 h-3.5 text-amber-700" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}

                        {/* Nodal Officer Unhide for Contractor action */}
                        {isNodal && doc.hiddenForContractor && viewTab === "active" && (
                          <button
                            onClick={() => handleAction(doc.id, "restore")}
                            disabled={loadingId === doc.id}
                            className="p-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-md transition-all flex items-center gap-1 text-[10px] px-2 font-medium"
                            title="Restore document visibility on Contractor side"
                          >
                            <RotateCcw className="w-3 h-3" /> Unhide for Contractor
                          </button>
                        )}

                        {/* Soft Delete Action: Shown ONLY if user is uploader role / Admin AND in Active Tab */}
                        {canUserDelete && viewTab === "active" && (
                          <button
                            onClick={() => handleAction(doc.id, "soft-delete")}
                            disabled={loadingId === doc.id}
                            className="p-1 bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 rounded-md transition-all"
                            title="Soft Delete (Moves to Trash Vault)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Restore Action (ONLY in Trash Vault Tab) */}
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

                        {/* Permanent Hard Delete Action: Shown ONLY if user is uploader role / Admin AND in Trash Vault Tab */}
                        {canUserDelete && viewTab === "trash" && (
                          <button
                            onClick={() => handleAction(doc.id, "hard-delete")}
                            disabled={
                              loadingId === doc.id || (isContractor && doc.isLocked)
                            }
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
    </div>
  );
}
