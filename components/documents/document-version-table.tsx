"use client";

import { DocumentDTO } from "@/types";
import { FileText, Download, CheckCircle, Clock } from "lucide-react";
import { format } from "date-fns";

interface DocumentVersionTableProps {
  documents: DocumentDTO[];
}

export function DocumentVersionTable({ documents }: DocumentVersionTableProps) {
  if (!documents || documents.length === 0) {
    return (
      <div className="p-8 text-center bg-white border border-[#e3e8ee] rounded-xl text-xs text-[#64748d]">
        No documents uploaded for this project yet.
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
      <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[#0d253d]">Submitted Documents & Version Control</h3>
        <span className="text-[10px] text-[#64748d]">Total Docs: {documents.length}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
            <tr>
              <th className="p-3">Document Title</th>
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
                <td className="p-3 font-medium text-[#0d253d] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#533afd]" />
                  <span>{doc.title}</span>
                  {doc.isLatest && (
                    <span className="text-[9px] bg-[#b9b9f9] text-[#4434d4] px-2 py-0.5 rounded-full font-bold">
                      LATEST (v{doc.version})
                    </span>
                  )}
                </td>
                <td className="p-3 text-[#64748d]">{doc.category}</td>
                <td className="p-3 font-tabular font-semibold text-[#0d253d]">v{doc.version}.0</td>
                <td className="p-3 text-[#64748d]">{doc.uploadedBy?.name || "Contractor"}</td>
                <td className="p-3 font-tabular text-[#64748d]">
                  {format(new Date(doc.createdAt), "MMM dd, yyyy")}
                </td>
                <td className="p-3">
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      doc.status === "APPROVED"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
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
                    className="inline-flex items-center gap-1 text-[11px] text-[#533afd] hover:underline font-medium"
                  >
                    <Download className="w-3 h-3" /> Download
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
