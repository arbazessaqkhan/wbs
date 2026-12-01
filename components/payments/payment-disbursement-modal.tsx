"use client";

import { useState } from "react";
import { X, CheckCircle2, IndianRupee, CreditCard, Building2, Wallet, Loader2 } from "lucide-react";
import { PaymentDTO } from "@/types";
import { Select } from "@/components/ui/select";

interface PaymentDisbursementModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: PaymentDTO & {
    projectTitle?: string;
    projectCode?: string;
    contractorName?: string;
  };
  onSuccess: () => void;
}

export function PaymentDisbursementModal({
  isOpen,
  onClose,
  payment,
  onSuccess,
}: PaymentDisbursementModalProps) {
  const authorizedNet = payment.netDisbursableAmount || payment.grossAmount || payment.amount || 0;
  const previouslyDisbursed = payment.releasedAmount || 0;
  const remainingBalance = Math.max(0, authorizedNet - previouslyDisbursed);

  const [disbursedAmount, setDisbursedAmount] = useState<number>(remainingBalance);
  const [paymentMode, setPaymentMode] = useState<string>("PFMS");
  const [bankTxnRef, setBankTxnRef] = useState(`UTR-JKSPDC-${Date.now().toString().slice(-8)}`);
  const [voucherNumber, setVoucherNumber] = useState(
    payment.voucherNumber || `VOUCH-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`
  );
  const [disbursementDate, setDisbursementDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [payerAccount, setPayerAccount] = useState("JK Bank - JKSPDC Corporate A/c (0021010100000042)");
  const [payeeName, setPayeeName] = useState(payment.contractorName || "Contractor Corporate Account");
  const [payeeAccount, setPayeeAccount] = useState("0110040100098765");
  const [payeeIfsc, setPayeeIfsc] = useState("JAKA0GRBBR");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (disbursedAmount <= 0) {
      alert("Disbursed amount must be greater than zero.");
      return;
    }
    if (disbursedAmount > remainingBalance + 0.01) {
      alert(`Disbursed amount (₹${disbursedAmount.toLocaleString("en-IN")}) exceeds remaining authorized balance (₹${remainingBalance.toLocaleString("en-IN")}).`);
      return;
    }
    if (!bankTxnRef.trim() || !voucherNumber.trim()) {
      alert("Both UTR/Transaction Reference and Voucher Number are mandatory.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${payment.projectId}/payments/${payment.id}/disbursements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(disbursedAmount),
          paymentMode,
          bankTxnRef,
          voucherNumber,
          disbursementDate,
          payerAccount,
          payeeName,
          payeeAccount,
          payeeIfsc,
          remarks,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment disbursement");

      alert(`✅ Disbursement of ₹${disbursedAmount.toLocaleString("en-IN")} recorded successfully!\nUTR: ${bankTxnRef}\nStatus: ${data.paymentStatus}`);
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
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 sticky top-0 bg-white z-10">
          <div>
            <span className="text-[10px] uppercase font-bold text-[#0077b6] bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-200/80 font-mono">
              Finance & Treasury Wing • Disbursement
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-1 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#0077b6]" />
              Record Payment Disbursement: {payment.raBillNumber || payment.invoiceNumber || payment.title}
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

        {/* Financial Balance Summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-[10px] text-slate-500 font-medium block">Authorized Net</span>
            <span className="font-bold text-slate-900">₹{authorizedNet.toLocaleString("en-IN")}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-medium block">Previously Paid</span>
            <span className="font-semibold text-emerald-700">₹{previouslyDisbursed.toLocaleString("en-IN")}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-medium block">Remaining Balance</span>
            <span className="font-extrabold text-[#0077b6]">₹{remainingBalance.toLocaleString("en-IN")}</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <fieldset disabled={submitting} className="space-y-4 border-0 p-0 m-0 min-w-0">
            {/* Amount & Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Disbursed Amount (₹) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="number"
                    step="0.01"
                    value={disbursedAmount}
                    onChange={(e) => setDisbursedAmount(Number(e.target.value))}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0077b6]"
                    min="1"
                    max={remainingBalance}
                    required
                  />
                </div>
                <div className="flex justify-between items-center mt-1">
                  <button
                    type="button"
                    onClick={() => setDisbursedAmount(remainingBalance)}
                    className="text-[10px] font-semibold text-[#0077b6] hover:underline"
                  >
                    Disburse Full Balance (₹{remainingBalance.toLocaleString("en-IN")})
                  </button>
                  {disbursedAmount < remainingBalance && (
                    <span className="text-[10px] text-amber-600 font-medium">Partial Payment</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Payment Mode <span className="text-rose-500">*</span>
                </label>
                <Select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <option value="PFMS">PFMS (Public Financial Management System)</option>
                  <option value="RTGS">RTGS (Real-Time Gross Settlement)</option>
                  <option value="NEFT">NEFT (National Electronic Funds Transfer)</option>
                  <option value="TREASURY_CHEQUE">Treasury Government Cheque</option>
                </Select>
              </div>
            </div>

            {/* UTR & Voucher Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bank UTR / Transaction Reference <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={bankTxnRef}
                  onChange={(e) => setBankTxnRef(e.target.value)}
                  placeholder="e.g. JKBBR261106000123"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0077b6]"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bank / Treasury Voucher Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={voucherNumber}
                  onChange={(e) => setVoucherNumber(e.target.value)}
                  placeholder="e.g. VOUCH-JKSPDC-2026-0042"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0077b6]"
                  required
                />
              </div>
            </div>

            {/* Dates & Accounts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Disbursement Date</label>
                <input
                  type="date"
                  value={disbursementDate}
                  onChange={(e) => setDisbursementDate(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0077b6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payer Bank Account</label>
                <input
                  type="text"
                  value={payerAccount}
                  onChange={(e) => setPayerAccount(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#0077b6]"
                />
              </div>
            </div>

            {/* Payee Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payee Name</label>
                <input
                  type="text"
                  value={payeeName}
                  onChange={(e) => setPayeeName(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0077b6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payee A/c No.</label>
                <input
                  type="text"
                  value={payeeAccount}
                  onChange={(e) => setPayeeAccount(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0077b6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">IFSC Code</label>
                <input
                  type="text"
                  value={payeeIfsc}
                  onChange={(e) => setPayeeIfsc(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0077b6]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Disbursement Remarks</label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional treasury release notes..."
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#0077b6] resize-none h-16"
              />
            </div>

            {/* Footer Buttons */}
            <div className="border-t border-slate-100 pt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || disbursedAmount <= 0}
                className="px-5 py-2 bg-[#0077b6] hover:bg-[#005f92] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-[#0077b6]/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    Record Disbursement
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

