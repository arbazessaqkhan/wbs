"use client";

import { useState } from "react";
import { X, CheckCircle2, ShieldAlert, ShieldCheck, FileText, Calculator, Building2, CheckSquare, Square, Wallet, AlertCircle, Loader2 } from "lucide-react";
import { PaymentDTO } from "@/types";

interface FinanceAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: PaymentDTO & {
    projectTitle?: string;
    projectCode?: string;
    ldDeduction?: number;
  };
  onSuccess: () => void;
}

export function FinanceAuditModal({
  isOpen,
  onClose,
  payment,
  onSuccess,
}: FinanceAuditModalProps) {
  const gross = payment.grossAmount || payment.amount || 50000;
  const gstRate = payment.gstRate || 18;
  const gstAmt = payment.gstAmount || (gross * gstRate) / 100;
  const totalClaim = gross + gstAmt;

  // Audit Checklist items state
  const statutorySnap = (payment as any).statutoryDeductionsSnapshot
    ? (() => {
        try {
          return JSON.parse((payment as any).statutoryDeductionsSnapshot);
        } catch {
          return null;
        }
      })()
    : null;

  const [chkInvoice, setChkInvoice] = useState(true);
  const [chkMbRecord, setChkMbRecord] = useState(payment.siteVerified ?? true);
  const [chkNodalApproval, setChkNodalApproval] = useState(payment.milestoneApproved ?? true);
  const [chkStatutoryDocs, setChkStatutoryDocs] = useState(true);

  // Statutory Deduction States
  const [retentionPct, setRetentionPct] = useState<number>(5); // 5% Retention
  const [tdsPct, setTdsPct] = useState<number>(statutorySnap?.deductions?.incomeTaxTds?.ratePercent ?? 2);
  const [gstTdsPct, setGstTdsPct] = useState<number>(statutorySnap?.deductions?.gstTds?.ratePercent ?? 2);
  const [labourCessPct, setLabourCessPct] = useState<number>(statutorySnap?.deductions?.bocwCess?.ratePercent ?? 1);
  const [customLd, setCustomLd] = useState<number>(payment.ldDeduction || 0);
  const [advRecovery, setAdvRecovery] = useState<number>(0);

  const [voucherNumber, setVoucherNumber] = useState(
    payment.voucherNumber || `VOUCH-JKSPDC-${Date.now().toString().slice(-6)}`
  );
  const [bankTxnRef, setBankTxnRef] = useState(payment.bankTxnRef || "");
  const [remarks, setRemarks] = useState(payment.pendingReason || "");
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);
  const submitting = submittingAction !== null;

  if (!isOpen) return null;

  // Deductions calculations (applied on Gross)
  const retentionAmt = (gross * retentionPct) / 100;
  const tdsAmt = (gross * tdsPct) / 100;
  const gstTdsAmt = (gross * gstTdsPct) / 100;
  const labourCessAmt = (gross * labourCessPct) / 100;
  const totalDeductions = retentionAmt + tdsAmt + gstTdsAmt + labourCessAmt + customLd + advRecovery;

  const netPayable = Math.max(0, totalClaim - totalDeductions);
  const isAllDocsVerified = chkInvoice && chkMbRecord && chkNodalApproval && chkStatutoryDocs;

  const handleAuditAction = async (targetStatus: "APPROVED_FOR_RELEASE" | "RELEASED" | "PENDING_DOCUMENTATION" | "REJECTED" | "FINANCE_SCRUTINIZE" | "RETURN_FOR_CORRECTION") => {
    setSubmittingAction(targetStatus);
    try {
      const isScrutiny = targetStatus === "FINANCE_SCRUTINIZE" || targetStatus === "APPROVED_FOR_RELEASE";
      const action = isScrutiny ? "FINANCE_SCRUTINIZE" : targetStatus === "RETURN_FOR_CORRECTION" || targetStatus === "PENDING_DOCUMENTATION" ? "RETURN_FOR_CORRECTION" : targetStatus === "REJECTED" ? "REJECT_BILL" : undefined;

      const res = await fetch(`/api/projects/${payment.projectId}/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          status: targetStatus,
          grossAmount: gross,
          gstRate,
          gstAmount: gstAmt,
          ldDeduction: customLd,
          retentionDeduction: retentionAmt,
          tdsDeduction: tdsAmt,
          gstTdsDeduction: gstTdsAmt,
          labourCessDeduction: labourCessAmt,
          advanceRecovery: advRecovery,
          netDisbursableAmount: netPayable,
          financeRemarks: remarks.trim() || undefined,
          releasedAmount: targetStatus === "RELEASED" ? netPayable : 0,
          docsVerified: isAllDocsVerified,
          financeAudited: true,
          voucherNumber: voucherNumber.trim() || undefined,
          bankTxnRef: bankTxnRef.trim() || undefined,
          pendingReason: remarks.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit action failed");

      if (targetStatus === "RELEASED") {
        alert(`✅ Payment Disbursement Complete! Net released: ₹${netPayable.toLocaleString("en-IN")} under Voucher #${voucherNumber}`);
      } else if (targetStatus === "FINANCE_SCRUTINIZE" || targetStatus === "APPROVED_FOR_RELEASE") {
        alert(`✅ Bill scrutinized and recommended for approval! Net payable: ₹${netPayable.toLocaleString("en-IN")}`);
      } else {
        alert(`⚠️ Bill status updated: ${targetStatus}.`);
      }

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
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-mono">
                Finance Scrutiny & Statutory Deduction Gate
              </span>
              <span className="text-xs text-[#64748d] font-mono">{payment.raBillNumber || "RA Bill Audit"}</span>
            </div>
            <h3 className="text-base font-bold text-[#0d253d] mt-1">
              {payment.title}
            </h3>
            <p className="text-xs text-[#64748d]">
              Project: <strong className="text-slate-800">{payment.projectTitle}</strong> ({payment.projectCode})
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <fieldset disabled={submitting} className="space-y-5 border-0 p-0 m-0 min-w-0">
        {/* Section 1: Document Completeness Audit Checklist */}
        <div className="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-4 space-y-3">
          <h4 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#047857]" />
            1. Document & Verification Audit Checklist
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-[#e3e8ee] cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={chkInvoice}
                onChange={(e) => setChkInvoice(e.target.checked)}
                className="w-4 h-4 text-[#047857] rounded"
              />
              <div>
                <span className="font-semibold block">Contractor Tax Invoice</span>
                <span className="text-[10px] text-[#64748d]">Invoice #{payment.invoiceNumber || "Attached"}</span>
              </div>
            </label>

            <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-[#e3e8ee] cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={chkMbRecord}
                onChange={(e) => setChkMbRecord(e.target.checked)}
                className="w-4 h-4 text-[#047857] rounded"
              />
              <div>
                <span className="font-semibold block">Site Eng MB Inspection Record</span>
                <span className="text-[10px] text-[#64748d]">
                  {payment.siteVerified ? "✓ Verified on Ground" : "Requires Site Verification"}
                </span>
              </div>
            </label>

            <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-[#e3e8ee] cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={chkNodalApproval}
                onChange={(e) => setChkNodalApproval(e.target.checked)}
                className="w-4 h-4 text-[#047857] rounded"
              />
              <div>
                <span className="font-semibold block">Nodal Officer Milestone Gate</span>
                <span className="text-[10px] text-[#64748d]">Approved for Billing</span>
              </div>
            </label>

            <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-[#e3e8ee] cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={chkStatutoryDocs}
                onChange={(e) => setChkStatutoryDocs(e.target.checked)}
                className="w-4 h-4 text-[#047857] rounded"
              />
              <div>
                <span className="font-semibold block">Labour Welfare / PF Clearance</span>
                <span className="text-[10px] text-[#64748d]">Statutory Proof Attached</span>
              </div>
            </label>
          </div>

          {!isAllDocsVerified && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-amber-800 text-[11px]">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>Some verification checks are incomplete. You can save as "Pending Documentation".</span>
            </div>
          )}
        </div>

        {/* Statutory Withholding Banner */}
        {statutorySnap && (
          <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-1.5 font-sans text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-blue-950 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-700" />
                Statutory Withholding Assessment (B4.1 Engine)
              </span>
              <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-blue-300 text-blue-800">
                {statutorySnap.isPost2026TaxAct ? "Income-tax Act, 2025" : "Income-tax Act, 1961"}
              </span>
            </div>
            <p className="text-[11px] text-blue-900 font-semibold">
              {statutorySnap.incomeTaxSectionCitation} • Classification: <strong>{statutorySnap.contractorClassification}</strong>
            </p>
            {statutorySnap.deductions?.incomeTaxTds?.exemptionReason && (
              <p className="text-[10px] text-blue-700 italic">
                ℹ️ {statutorySnap.deductions.incomeTaxTds.exemptionReason}
              </p>
            )}
          </div>
        )}

        {/* Section 2: Statutory Deductions & Net Calculation Matrix */}
        <div className="bg-white border border-[#e3e8ee] rounded-xl p-4 space-y-3 font-mono text-xs">
          <h4 className="font-sans font-bold text-[#0d253d] text-xs uppercase tracking-wider flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-600" />
            2. Statutory & Contractual Deduction Matrix
          </h4>

          {/* Base Claim & GST */}
          <div className="grid grid-cols-2 gap-4 pb-3 border-b border-[#e3e8ee]">
            <div>
              <span className="text-[10px] text-[#64748d] block font-sans">Gross Base Claim:</span>
              <strong className="text-slate-900 font-extrabold text-sm">₹{gross.toLocaleString("en-IN")}</strong>
            </div>
            <div>
              <span className="text-[10px] text-[#64748d] block font-sans">GST Claim ({gstRate}%):</span>
              <strong className="text-emerald-700 font-extrabold text-sm">+ ₹{gstAmt.toLocaleString("en-IN")}</strong>
            </div>
          </div>

          {/* Deductions Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div>
              <label className="text-[10px] text-[#64748d] font-sans font-semibold block mb-1">
                Security Deposit / Retention ({retentionPct}%):
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={retentionPct}
                  onChange={(e) => setRetentionPct(parseFloat(e.target.value) || 0)}
                  className="w-16 bg-[#f6f9fc] border border-[#a8c3de] rounded p-1 font-bold text-slate-800"
                />
                <span className="text-slate-500 font-bold text-[11px]">₹{retentionAmt.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div>
              <label className="text-[10px] text-[#64748d] font-sans font-semibold block mb-1">
                Income Tax TDS ({tdsPct}%):
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={tdsPct}
                  onChange={(e) => setTdsPct(parseFloat(e.target.value) || 0)}
                  className="w-16 bg-[#f6f9fc] border border-[#a8c3de] rounded p-1 font-bold text-slate-800"
                />
                <span className="text-slate-500 font-bold text-[11px]">₹{tdsAmt.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div>
              <label className="text-[10px] text-[#64748d] font-sans font-semibold block mb-1">
                GST TDS ({gstTdsPct}%):
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={gstTdsPct}
                  onChange={(e) => setGstTdsPct(parseFloat(e.target.value) || 0)}
                  className="w-16 bg-[#f6f9fc] border border-[#a8c3de] rounded p-1 font-bold text-slate-800"
                />
                <span className="text-slate-500 font-bold text-[11px]">₹{gstTdsAmt.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div>
              <label className="text-[10px] text-[#64748d] font-sans font-semibold block mb-1">
                Labour Cess ({labourCessPct}%):
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={labourCessPct}
                  onChange={(e) => setLabourCessPct(parseFloat(e.target.value) || 0)}
                  className="w-16 bg-[#f6f9fc] border border-[#a8c3de] rounded p-1 font-bold text-slate-800"
                />
                <span className="text-slate-500 font-bold text-[11px]">₹{labourCessAmt.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div>
              <label className="text-[10px] text-rose-700 font-sans font-semibold block mb-1">
                LD Penalty Recoverable:
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  value={customLd}
                  onChange={(e) => setCustomLd(parseFloat(e.target.value) || 0)}
                  className="w-full bg-rose-50 border border-rose-200 rounded p-1 font-bold text-rose-800"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] text-[#64748d] font-sans font-semibold block mb-1">
                Mobilization Advance Recovery:
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  value={advRecovery}
                  onChange={(e) => setAdvRecovery(parseFloat(e.target.value) || 0)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded p-1 font-bold text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Total Deductions vs Net Payable Summary */}
          <div className="p-3 bg-slate-50 border border-[#e3e8ee] rounded-xl space-y-1.5 pt-2">
            <div className="flex justify-between text-rose-700 font-semibold">
              <span>Total Statutory & Penal Deductions:</span>
              <span>- ₹{totalDeductions.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between font-extrabold text-emerald-700 text-sm pt-1.5 border-t border-[#e3e8ee] bg-emerald-50/80 p-2 rounded-lg border border-emerald-200">
              <span>Net Disbursement Approved:</span>
              <span>₹{netPayable.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {/* Section 3: Official Payment Voucher & Bank Details */}
        <div className="space-y-3 font-sans text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">
                JKSPDC Voucher Reference Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={voucherNumber}
                onChange={(e) => setVoucherNumber(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Bank Transaction / UTR Ref</label>
              <input
                type="text"
                value={bankTxnRef}
                onChange={(e) => setBankTxnRef(e.target.value)}
                placeholder="e.g. JKB-UTR-908123719"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Finance Audit & Scrutiny Remarks</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Scrutinized by Finance Officer. Approved after deducting TDS, GST TDS, Labour Cess, and Retention Money."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs"
            />
          </div>
        </div>
        </fieldset>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#e3e8ee]">
          <button
            type="button"
            onClick={() => handleAuditAction("PENDING_DOCUMENTATION")}
            disabled={submitting}
            className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submittingAction === "PENDING_DOCUMENTATION" && (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            )}
            <span>Flag Missing Documents / Query Contractor</span>
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => handleAuditAction("APPROVED_FOR_RELEASE")}
              disabled={submitting}
              className="bg-[#0077b6] hover:bg-[#00669e] text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm shadow-blue-500/20 flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:translate-y-px"
            >
              {submittingAction === "APPROVED_FOR_RELEASE" && (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              )}
              <span>{submittingAction === "APPROVED_FOR_RELEASE" ? "Passing Bill..." : "Pass & Approve Bill"}</span>
            </button>

            <button
              type="button"
              onClick={() => handleAuditAction("RELEASED")}
              disabled={submitting}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submittingAction === "RELEASED" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Wallet className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{submittingAction === "RELEASED" ? "Disbursing..." : "Disburse Net Payment Now"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
