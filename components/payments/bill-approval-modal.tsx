"use client";

import { useState } from "react";
import { X, CheckCircle2, ShieldCheck, FileCheck, RotateCcw, XCircle, Loader2, Award } from "lucide-react";
import { PaymentDTO } from "@/types";

interface BillApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: PaymentDTO & {
    projectTitle?: string;
    projectCode?: string;
  };
  onSuccess: () => void;
}

export function BillApprovalModal({
  isOpen,
  onClose,
  payment,
  onSuccess,
}: BillApprovalModalProps) {
  const [approvalReference, setApprovalReference] = useState(
    payment.approvalReference || `JKSPDC/SANCTION/${new Date().getFullYear()}/${Date.now().toString().slice(-4)}`
  );
  const [remarks, setRemarks] = useState(payment.approvalRemarks || "");
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  if (!isOpen) return null;

  const submitting = submittingAction !== null;
  const gross = payment.technicalAcceptedAmount || payment.grossAmount || payment.amount || 0;
  const netPayable = payment.netDisbursableAmount || gross;

  const handleAction = async (action: "APPROVE_BILL" | "RETURN_FOR_CORRECTION" | "REJECT_BILL") => {
    setSubmittingAction(action);
    try {
      const res = await fetch(`/api/projects/${payment.projectId}/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          approvalReference,
          approvalRemarks: remarks,
          reason: remarks,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process bill approval");

      alert(
        action === "APPROVE_BILL"
          ? `✅ Bill formally sanctioned and approved for payment! Sanction Ref: ${approvalReference}`
          : action === "RETURN_FOR_CORRECTION"
          ? "⚠️ Bill returned for correction."
          : "❌ Bill rejected."
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 font-sans animate-in fade-in duration-200">
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 sticky top-0 bg-white z-10">
          <div>
            <span className="text-[10px] uppercase font-bold text-[#0077b6] bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-200/80 font-mono">
              Competent Authority • Sanction & Approval
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-1 flex items-center gap-2">
              <Award className="w-5 h-5 text-[#0077b6]" />
              Sanction Bill: {payment.raBillNumber || payment.invoiceNumber || payment.title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {payment.projectCode ? `${payment.projectCode} • ` : ""}
              {payment.projectTitle || "JKSPDC Contract Package"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Financial Scrutiny Summary */}
        <div className="bg-sky-50/50 border border-sky-200/70 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Technically Verified Gross</span>
            <span className="text-xs font-bold text-slate-900">₹{gross.toLocaleString("en-IN")}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Statutory & Contractual Deductions</span>
            <span className="font-semibold text-rose-600">
              - ₹{((payment.retentionDeduction || 0) + (payment.tdsDeduction || 0) + (payment.gstTdsDeduction || 0) + (payment.labourCessDeduction || 0) + (payment.ldDeduction || 0) + (payment.advanceRecovery || 0)).toLocaleString("en-IN")}
            </span>
          </div>
          <div className="pt-2 border-t border-sky-200/80 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">Net Authorized for Disbursement</span>
            <span className="text-base font-black text-[#0077b6]">
              ₹{netPayable.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Verification & Audit Trail Summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Technical Signoff:</span>
            <span className="font-semibold text-emerald-700">
              {payment.technicalVerifiedByName || "Site Engineer"} (Accepted: ₹{(payment.technicalAcceptedAmount || gross).toLocaleString("en-IN")})
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Finance Scrutiny:</span>
            <span className="font-semibold text-emerald-700">
              {payment.financeAuditedBy || "Accounts / AAO"} (Verified: ₹{(payment.financeVerifiedAmount || netPayable).toLocaleString("en-IN")})
            </span>
          </div>
        </div>

        {/* Sanction Inputs */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sanction / Approval Order Reference <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={approvalReference}
              onChange={(e) => setApprovalReference(e.target.value)}
              placeholder="e.g. JKSPDC/SANCTION/2026/042"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0077b6]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sanction Remarks / Competent Authority Observations
            </label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter approval remarks or sanction details..."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#0077b6] resize-none h-18"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleAction("RETURN_FOR_CORRECTION")}
              className="px-3 py-2 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl text-xs font-semibold hover:bg-amber-100 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Return for Clarification
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleAction("REJECT_BILL")}
              className="px-3 py-2 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold hover:bg-rose-100 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              Reject
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || !approvalReference.trim()}
              onClick={() => handleAction("APPROVE_BILL")}
              className="px-4 py-2 bg-[#0077b6] hover:bg-[#005f92] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-[#0077b6]/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submittingAction === "APPROVE_BILL" ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sanctioning...
                </>
              ) : (
                <>
                  <FileCheck className="w-4 h-4" />
                  Sanction & Approve for Payment
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

