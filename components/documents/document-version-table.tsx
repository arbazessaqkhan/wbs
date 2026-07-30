"use client";

import { DocumentDTO } from "@/types";
import { FileText, Download, CheckCircle, Clock, ExternalLink } from "lucide-react";
import { format } from "date-fns";

interface DocumentVersionTableProps {
  documents: (DocumentDTO & { projectTitle?: string; projectCode?: string })[];
}

export function DocumentVersionTable({ documents }: DocumentVersionTableProps) {
  if (!documents || documents.length === 0) {
    return (
      <div className="p-8 text-center bg-white border border-[#e3e8ee] rounded-xl text-xs text-[#64748d] space-y-2">
        <FileText className="w-8 h-8 text-[#a8c3de] mx-auto" />
        <p className="font-semibold text-[#0d253d]">No documents uploaded yet</p>
        <p className="text-[11px] text-[#64748d]">
          Upload LOA tenders, WBS schedules, designs, or EWS calibration reports using the upload box above.
        </p>
      </div>
    );
  }

  const hasProjectInfo = documents.some((d) => d.projectCode || d.projectTitle);

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
      <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[#0d253d]">Submitted Documents & Cloud Version Control</h3>
        <span className="text-[10px] bg-[#533afd]/10 text-[#533afd] font-mono px-2.5 py-0.5 rounded-full font-bold">
          Total Docs: {documents.length}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
            <tr>
              <th className="p-3">Document Title</th>
              {hasProjectInfo && <th className="p-3">Project</th>}
              <th className="p-3">Category</th>
              <th className="p-3">Version</th>
              <th className="p-3">Uploaded By</th>
              <th className="p-3">Date</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e3e8ee]">
            {documents.map((doc) => (
              <tr key={doc.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                <td className="p-3 font-medium text-[#0d253d]">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#533afd] shrink-0" />
                    <div>
                      <span className="font-semibold text-[#0d253d]">{doc.title}</span>
                      {doc.description && (
                        <p className="text-[10px] text-[#64748d] font-normal line-clamp-1">{doc.description}</p>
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
                <td className="p-3 font-tabular font-semibold text-[#0d253d]">v{doc.version}.0</td>
                <td className="p-3 text-[#64748d]">
                  {doc.uploadedBy?.name ? (
                    <span>
                      {doc.uploadedBy.name}{" "}
                      <span className="text-[9px] font-mono text-[#533afd]">({doc.uploadedBy.role || "USER"})</span>
                    </span>
                  ) : (
                    "Contractor"
                  )}
                </td>
                <td className="p-3 font-tabular text-[#64748d]">
                  {format(new Date(doc.createdAt), "MMM dd, yyyy")}
                </td>
                <td className="p-3">
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      doc.status === "APPROVED"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {doc.status === "APPROVED" ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {doc.status}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <a
                    href={doc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] bg-[#533afd] text-white hover:bg-[#4434d4] px-3 py-1 rounded-full font-medium transition-all shadow-xs"
                  >
                    <Download className="w-3 h-3" /> View / Download
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
