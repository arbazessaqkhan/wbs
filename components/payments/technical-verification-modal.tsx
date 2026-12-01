"use client";

import { useState } from "react";
import { X, CheckCircle2, ShieldAlert, ShieldCheck, FileText, RotateCcw, XCircle, Loader2, Layers, CheckSquare } from "lucide-react";
import { PaymentDTO } from "@/types";

interface TechnicalVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: PaymentDTO & {
    projectTitle?: string;
    projectCode?: string;
  };
  onSuccess: () => void;
}

export function TechnicalVerificationModal({
  isOpen,
  onClose,
  payment,
  onSuccess,
}: TechnicalVerificationModalProps) {
  const [technicalAcceptedAmount, setTechnicalAcceptedAmount] = useState<number>(
    payment.technicalAcceptedAmount || payment.grossAmount || payment.amount || 0
  );
  const [remarks, setRemarks] = useState("");
  const [evidenceNotes, setEvidenceNotes] = useState(payment.technicalEvidence || "");
  const [chkPhysicalInspection, setChkPhysicalInspection] = useState(true);
  const [chkSpecsCompliance, setChkSpecsCompliance] = useState(true);
  const [chkRateConsistency, setChkRateConsistency] = useState(true);
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  if (!isOpen) return null;

  const submitting = submittingAction !== null;
  const isCivil = payment.billType === "RA_BILL" || (!payment.billType && payment.raBillNumber);
  const isSupply = payment.billType === "SUPPLY_EQUIPMENT";
  const isMilestone = payment.billType === "MILESTONE_BILL";
  const isConsultancy = payment.billType === "CONSULTANCY_SERVICES";
  const isAmc = payment.billType === "SERVICE_AMC";
  const isAdvance = payment.billType === "ADVANCE_PAYMENT";
  const isFinal = payment.billType === "FINAL_BILL" || payment.isFinalBill;

  const handleAction = async (action: "TECHNICAL_VERIFY" | "RETURN_FOR_CORRECTION" | "REJECT_BILL") => {
    setSubmittingAction(action);
    try {
      const res = await fetch(`/api/projects/${payment.projectId}/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          technicalRemarks: remarks,
          technicalEvidence: evidenceNotes,
          technicalAcceptedAmount: Number(technicalAcceptedAmount),
          reason: remarks,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process technical verification");

      alert(
        action === "TECHNICAL_VERIFY"
          ? "✅ Bill technically verified and forwarded for Finance Scrutiny."
          : action === "RETURN_FOR_CORRECTION"
          ? "⚠️ Bill returned to submitting party for correction."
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
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 sticky top-0 bg-white z-10">
          <div>
            <span className="text-[10px] uppercase font-bold text-[#0077b6] bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-200/80 font-mono">
              Engineering Wing • Technical Verification
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-1 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0077b6]" />
              Verify Technical Claim: {payment.raBillNumber || payment.invoiceNumber || payment.title}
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

        {/* Claim Summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-[10px] text-slate-500 font-medium block">Bill Type</span>
            <span className="font-semibold text-slate-800">{payment.billType || "RA_BILL"}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-medium block">Claimed Gross</span>
            <span className="font-bold text-[#0077b6]">
              ₹{(payment.grossAmount || payment.amount || 0).toLocaleString("en-IN")}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-medium block">Submitting Party</span>
            <span className="font-semibold text-slate-800">
              {payment.submittingParty || "CONTRACTOR"} ({payment.submissionChannel || "PORTAL"})
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-medium block">Invoice Date</span>
            <span className="font-semibold text-slate-800">
              {payment.invoiceDate ? new Date(payment.invoiceDate).toLocaleDateString("en-IN") : "N/A"}
            </span>
          </div>
        </div>

        {/* Verification Checklist */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4 text-[#0077b6]" />
            Site & Technical Scrutiny Criteria
          </h4>
          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 p-2.5 bg-sky-50/50 border border-sky-100 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={chkPhysicalInspection}
                onChange={(e) => setChkPhysicalInspection(e.target.checked)}
                className="rounded border-slate-300 text-[#0077b6] focus:ring-[#0077b6]"
              />
              <span className="text-slate-700">
                {isCivil && "Physical measurement verified against recorded Measurement Book (MB) entries."}
                {isSupply && "Factory inspection (FAT/SAT), MICC, and delivery gate pass verified."}
                {isMilestone && "Milestone completion criteria met as per contract schedule."}
                {isConsultancy && "Deliverable / milestone report reviewed and accepted."}
                {isAmc && "Service logs and uptime reports checked against SLA terms."}
                {isAdvance && "Mobilisation advance terms and valid advance BG verified."}
                {isFinal && "Comprehensive reconciliation of all completed work items verified."}
              </span>
            </label>

            <label className="flex items-center gap-2 p-2.5 bg-sky-50/50 border border-sky-100 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={chkSpecsCompliance}
                onChange={(e) => setChkSpecsCompliance(e.target.checked)}
                className="rounded border-slate-300 text-[#0077b6] focus:ring-[#0077b6]"
              />
              <span className="text-slate-700">
                Specifications and quality standards conform to contractual technical requirements.
              </span>
            </label>

            <label className="flex items-center gap-2 p-2.5 bg-sky-50/50 border border-sky-100 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={chkRateConsistency}
                onChange={(e) => setChkRateConsistency(e.target.checked)}
                className="rounded border-slate-300 text-[#0077b6] focus:ring-[#0077b6]"
              />
              <span className="text-slate-700">
                Claimed rates match accepted contract schedule of rates (BoQ / Contract Scope).
              </span>
            </label>
          </div>
        </div>

        {/* Technical Amount & Evidence */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Technically Accepted Gross Amount (₹) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              value={technicalAcceptedAmount}
              onChange={(e) => setTechnicalAcceptedAmount(Number(e.target.value))}
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0077b6]"
              min="0"
            />
            {Number(technicalAcceptedAmount) < (payment.grossAmount || payment.amount || 0) && (
              <p className="text-[11px] text-amber-600 mt-1">
                ⚠️ Accepted amount is less than claimed gross. Please detail deductions in remarks.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Technical Evidence / References (MB No., MICC, Inspection Certificate, Deliverables)
            </label>
            <textarea
              value={evidenceNotes}
              onChange={(e) => setEvidenceNotes(e.target.value)}
              placeholder="e.g. Verified via MB No. 42, Pages 10-15; Material Inspection Clearance Cert No. MICC-08"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#0077b6] resize-none h-18"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Verification Remarks / Instructions
            </label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter remarks for finance scrutiny or reason for return/rejection..."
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
              Return for Correction
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleAction("REJECT_BILL")}
              className="px-3 py-2 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold hover:bg-rose-100 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              Reject Bill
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
              disabled={submitting || !chkPhysicalInspection || !chkSpecsCompliance || !chkRateConsistency || technicalAcceptedAmount <= 0}
              onClick={() => handleAction("TECHNICAL_VERIFY")}
              className="px-4 py-2 bg-[#0077b6] hover:bg-[#005f92] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-[#0077b6]/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submittingAction === "TECHNICAL_VERIFY" ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Technically Verify & Forward to Finance
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

