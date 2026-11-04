"use client";

import { useState } from "react";
import { DocumentDTO } from "@/types";
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  X,
  Loader2,
  Download,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";

interface DocumentReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: DocumentDTO & { projectTitle?: string; projectCode?: string };
  onSuccess?: () => void;
}

export function DocumentReviewModal({
  isOpen,
  onClose,
  document,
  onSuccess,
}: DocumentReviewModalProps) {
  const [decision, setDecision] = useState<"approve" | "request-revision" | "reject">("approve");
  const [reviewNotes, setReviewNotes] = useState(document?.reviewNotes || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !document) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((decision === "request-revision" || decision === "reject") && !reviewNotes.trim()) {
      setError("Please provide technical review comments explaining the decision.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/documents/${document.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: decision,
          reviewNotes: reviewNotes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record document review decision");

      alert(`✅ Document review recorded successfully (${decision.replace("-", " ").toUpperCase()})!`);
      onClose();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to submit document review");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="p-5 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#047857]" />
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Technical Drawing & Document Review</h3>
              <p className="text-[11px] text-[#64748d]">Formal review sign-off by Nodal Officer / System Admin</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={submitting}
            className="p-1 rounded-lg text-[#64748d] hover:bg-slate-200 hover:text-[#0d253d] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <form onSubmit={handleSubmit} className="p-6">
          <fieldset disabled={submitting} className="space-y-5 border-0 p-0 m-0 min-w-0">
          {/* Document Summary Card */}
          <div className="p-3.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-xs space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 overflow-hidden">
                <FileText className="w-5 h-5 text-[#047857] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-[#0d253d] block">{document.title}</span>
                  {document.description && (
                    <p className="text-[11px] text-[#64748d] mt-0.5 font-normal line-clamp-2">
                      {document.description}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-1 text-[10px] text-[#64748d] font-mono">
                    <span>Category: <strong className="text-[#0d253d]">{document.category}</strong></span>
                    <span>·</span>
                    <span>Version: <strong className="text-[#0d253d]">v{document.version}.0</strong></span>
                  </div>
                </div>
              </div>

              <a
                href={document.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="bg-[#047857] text-white hover:bg-[#065f46] text-[10px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0 transition-all shadow-2xs"
              >
                <Download className="w-3 h-3" /> View Document
              </a>
            </div>
          </div>

          {/* Review Decision Choice */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#0d253d] uppercase tracking-wider block">
              Review Decision Selection
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDecision("approve")}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === "approve"
                    ? "bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-500/20"
                    : "bg-white border-[#e3e8ee] text-[#64748d] hover:bg-slate-50"
                }`}
              >
                <CheckCircle2 className={`w-5 h-5 ${decision === "approve" ? "text-emerald-600" : "text-slate-400"}`} />
                <span>Approve</span>
              </button>

              <button
                type="button"
                onClick={() => setDecision("request-revision")}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === "request-revision"
                    ? "bg-amber-50 border-amber-500 text-amber-800 ring-2 ring-amber-500/20"
                    : "bg-white border-[#e3e8ee] text-[#64748d] hover:bg-slate-50"
                }`}
              >
                <AlertTriangle className={`w-5 h-5 ${decision === "request-revision" ? "text-amber-600" : "text-slate-400"}`} />
                <span>Request Revision</span>
              </button>

              <button
                type="button"
                onClick={() => setDecision("reject")}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === "reject"
                    ? "bg-rose-50 border-rose-500 text-rose-800 ring-2 ring-rose-500/20"
                    : "bg-white border-[#e3e8ee] text-[#64748d] hover:bg-slate-50"
                }`}
              >
                <XCircle className={`w-5 h-5 ${decision === "reject" ? "text-rose-600" : "text-slate-400"}`} />
                <span>Reject</span>
              </button>
            </div>
          </div>

          {/* Technical Remarks & Review Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#0d253d] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#047857]" />
                Technical Observations & Review Remarks
              </span>
              {(decision === "request-revision" || decision === "reject") && (
                <span className="text-[10px] text-rose-600 font-normal">* Mandatory for revisions/rejection</span>
              )}
            </label>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder={
                decision === "approve"
                  ? "Enter optional approval notes or compliance comments..."
                  : decision === "request-revision"
                  ? "Specify required revisions, corrections, or missing technical details..."
                  : "Specify reason for document rejection..."
              }
              className="w-full bg-white border border-[#a8c3de] focus:border-[#047857] rounded-xl p-3 text-xs text-[#0d253d] focus:outline-none transition-colors"
            />
          </div>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e3e8ee]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-[#64748d] hover:text-[#0d253d] hover:bg-slate-100 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2 text-xs font-bold text-white rounded-full transition-all flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                decision === "approve"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : decision === "request-revision"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Recording Review...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" /> Record Decision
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
