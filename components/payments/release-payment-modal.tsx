"use client";

import { useState } from "react";
import { X, IndianRupee, ShieldAlert, CheckCircle2, FileText, Calendar, Loader2 } from "lucide-react";

interface ReleasePaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: {
    id: string;
    projectId: string;
    title: string;
    amount: number;
    ldDeduction?: number;
    projectTitle?: string;
    projectCode?: string;
  };
  onSuccess: () => void;
}

export function ReleasePaymentModal({ isOpen, onClose, payment, onSuccess }: ReleasePaymentModalProps) {
  const [voucherNumber, setVoucherNumber] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const grossAmount = payment.amount || 0;
  const ldDeduction = payment.ldDeduction || 0;
  const netAmount = Math.max(0, grossAmount - ldDeduction);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch(`/api/projects/${payment.projectId}/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "RELEASED",
          releasedAmount: netAmount,
          voucherNumber: voucherNumber.trim() || undefined,
          paymentDate,
          pendingReason: remarks.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to release payment");

      alert("✅ Payment successfully disbursed with Net Amount ₹" + netAmount.toLocaleString("en-IN") + "!");
      onSuccess();
      onClose();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 font-sans animate-in fade-in duration-200">
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <span className="text-[10px] uppercase font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-mono">
              Official Voucher Entry
            </span>
            <h3 className="text-base font-bold text-[#0d253d] mt-1">
              Release Milestone Payment & Financial Disbursement
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Financial Calculation Breakdown Box */}
        <div className="p-4 bg-slate-50 border border-[#e3e8ee] rounded-xl space-y-3 font-mono text-xs">
          <div className="flex justify-between items-center text-slate-700">
            <span>Gross Milestone Amount:</span>
            <strong className="text-slate-900 font-bold">₹{grossAmount.toLocaleString("en-IN")}</strong>
          </div>

          {ldDeduction > 0 ? (
            <div className="flex justify-between items-center text-rose-700 font-semibold bg-rose-50 p-2 rounded border border-rose-200">
              <span className="flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                Recoverable LD Penalty Deduction:
              </span>
              <span>- ₹{ldDeduction.toLocaleString("en-IN")}</span>
            </div>
          ) : (
            <div className="flex justify-between items-center text-slate-500">
              <span>LD Deductions Applicable:</span>
              <span>₹0 (No Imposed Penalties)</span>
            </div>
          )}

          <div className="pt-2 border-t border-[#e3e8ee] flex justify-between items-center text-sm font-bold text-emerald-700 bg-emerald-50/80 p-2.5 rounded-lg border border-emerald-200">
            <span>Net Disbursable Amount:</span>
            <span>₹{netAmount.toLocaleString("en-IN")}</span>
          </div>
        </div>

        {/* Voucher & Transaction Details Form */}
        <form onSubmit={handleSubmit}>
          <fieldset disabled={submitting} className="space-y-4 border-0 p-0 m-0 min-w-0">
          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1">
              Voucher / Bank Transaction Reference No. <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={voucherNumber}
              onChange={(e) => setVoucherNumber(e.target.value)}
              placeholder="e.g. VOUCH-JKSPDC-2026-9821"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1">
              Disbursement Date
            </label>
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1">
              Finance & Audit Remarks (Optional)
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Verified by Site Eng & Audited by Finance Officer. Net disbursement approved."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e3e8ee]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#0077b6] hover:bg-[#00669e] text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition-all shadow-sm shadow-blue-500/20 flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:translate-y-px"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>{submitting ? "Processing Release..." : "Confirm & Release Net Payment"}</span>
            </button>
          </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
