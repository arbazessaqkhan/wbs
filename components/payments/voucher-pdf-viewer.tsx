"use client";

import { X, Printer, Download, Building2, CheckCircle2, ShieldAlert, FileText } from "lucide-react";
import { PaymentDTO } from "@/types";

interface VoucherPdfViewerProps {
  isOpen: boolean;
  onClose: () => void;
  payment: PaymentDTO & {
    projectTitle?: string;
    projectCode?: string;
    contractorName?: string;
  };
}

export function VoucherPdfViewer({ isOpen, onClose, payment }: VoucherPdfViewerProps) {
  if (!isOpen) return null;

  const gross = payment.grossAmount || payment.amount || 0;
  const gstRate = payment.gstRate || 18;
  const gstAmt = payment.gstAmount || (gross * gstRate) / 100;
  const totalClaim = gross + gstAmt;

  const retentionAmt = payment.retentionDeduction || 0;
  const tdsAmt = payment.tdsDeduction || 0;
  const gstTdsAmt = payment.gstTdsDeduction || 0;
  const labourCessAmt = payment.labourCessDeduction || 0;
  const ldAmt = payment.ldDeduction || 0;
  const advAmt = payment.advanceRecovery || 0;

  const totalDeductions = retentionAmt + tdsAmt + gstTdsAmt + labourCessAmt + ldAmt + advAmt;
  const netPaid = payment.releasedAmount || payment.netDisbursableAmount || Math.max(0, totalClaim - totalDeductions);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans animate-in fade-in duration-200">
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-3xl w-full p-6 space-y-6 shadow-2xl max-h-[95vh] overflow-y-auto print:max-w-none print:shadow-none print:p-0 print:border-0 print:static">
        {/* Controls Bar */}
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4 print:hidden">
          <div className="flex items-center gap-2">
            <span className="bg-emerald-50 text-emerald-800 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border border-emerald-200 font-mono">
              Official Sanction Order
            </span>
            <span className="text-xs text-[#64748d]">Voucher Ref: {payment.voucherNumber || "PENDING-VOUCHER"}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="bg-[#047857] hover:bg-[#065f46] text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Sanction Order Document */}
        <div className="space-y-6 text-slate-800 p-6 bg-white border border-slate-200 rounded-xl shadow-xs print:border-0 print:shadow-none print:p-0">
          {/* Header */}
          <div className="text-center border-b-2 border-slate-800 pb-4 space-y-1">
            <div className="flex items-center justify-center gap-2">
              <Building2 className="w-6 h-6 text-[#047857]" />
              <h1 className="text-lg font-black text-[#0d253d] tracking-wide uppercase">
                JAMMU & KASHMIR STATE POWER DEVELOPMENT CORPORATION (JKSPDC)
              </h1>
            </div>
            <p className="text-xs font-bold text-slate-600 uppercase">
              Finance & Accounts Wing — Project Disbursement Sanction Order
            </p>
            <span className="text-[11px] font-mono text-slate-500 block">
              Voucher No: <strong className="text-slate-900">{payment.voucherNumber || "VOUCH-JKSPDC-2026-9081"}</strong> · Date: {new Date(payment.releasedAt || Date.now()).toLocaleDateString("en-IN")}
            </span>
          </div>

          {/* Details Metadata */}
          <div className="grid grid-cols-2 gap-4 text-xs font-mono bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <span className="text-[10px] uppercase text-slate-500 font-bold block">Project Title & Code:</span>
              <strong className="text-slate-900">{payment.projectTitle || "HEP Emergency Early Warning System"}</strong> ({payment.projectCode || "JKSPDC-HEP-001"})
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-500 font-bold block">Contractor / Beneficiary:</span>
              <strong className="text-slate-900">{payment.contractorName || "M/S HydroTech Infrastructure India Ltd."}</strong>
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-500 font-bold block">RA Bill / Invoice Ref:</span>
              <strong className="text-slate-900">{payment.raBillNumber || "RA-01"}</strong> ({payment.invoiceNumber ? `Inv: ${payment.invoiceNumber}` : "Tax Invoice Submitted"})
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-500 font-bold block">Bank Transaction UTR Ref:</span>
              <strong className="text-[#047857] font-bold">{payment.bankTxnRef || "JKB-UTR-98127391"}</strong>
            </div>
          </div>

          {/* Ledger Breakdown Table */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">
              Statement of Claim & Statutory Deductions Ledger
            </h2>

            <table className="w-full text-xs font-mono border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-slate-700 text-left border-b border-slate-300">
                  <th className="p-2.5 border-r border-slate-300">Particulars / Head of Claim</th>
                  <th className="p-2.5 text-right w-40">Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                <tr>
                  <td className="p-2.5 border-r border-slate-300 font-semibold">
                    A. Gross Base Claim (Milestone Work Claimed)
                  </td>
                  <td className="p-2.5 text-right font-bold">₹{gross.toLocaleString("en-IN")}</td>
                </tr>
                <tr>
                  <td className="p-2.5 border-r border-slate-300 text-slate-600">
                    + Goods & Services Tax (GST @ {gstRate}%)
                  </td>
                  <td className="p-2.5 text-right font-semibold text-emerald-800">+ ₹{gstAmt.toLocaleString("en-IN")}</td>
                </tr>
                <tr className="bg-emerald-50/50 font-bold border-t border-b border-slate-300 text-emerald-950">
                  <td className="p-2.5 border-r border-slate-300 uppercase">Gross Claim Total (A + GST)</td>
                  <td className="p-2.5 text-right font-extrabold text-sm">₹{totalClaim.toLocaleString("en-IN")}</td>
                </tr>

                {/* Deductions */}
                {retentionAmt > 0 && (
                  <tr>
                    <td className="p-2.5 border-r border-slate-300 text-rose-700">
                      - Security Deposit / Retention Money Held (5%)
                    </td>
                    <td className="p-2.5 text-right text-rose-700">- ₹{retentionAmt.toLocaleString("en-IN")}</td>
                  </tr>
                )}
                {tdsAmt > 0 && (
                  <tr>
                    <td className="p-2.5 border-r border-slate-300 text-rose-700">
                      - Income Tax TDS Deducted (2%)
                    </td>
                    <td className="p-2.5 text-right text-rose-700">- ₹{tdsAmt.toLocaleString("en-IN")}</td>
                  </tr>
                )}
                {gstTdsAmt > 0 && (
                  <tr>
                    <td className="p-2.5 border-r border-slate-300 text-rose-700">
                      - GST TDS Deducted (2%)
                    </td>
                    <td className="p-2.5 text-right text-rose-700">- ₹{gstTdsAmt.toLocaleString("en-IN")}</td>
                  </tr>
                )}
                {labourCessAmt > 0 && (
                  <tr>
                    <td className="p-2.5 border-r border-slate-300 text-rose-700">
                      - Labour Welfare Cess (1%)
                    </td>
                    <td className="p-2.5 text-right text-rose-700">- ₹{labourCessAmt.toLocaleString("en-IN")}</td>
                  </tr>
                )}
                {ldAmt > 0 && (
                  <tr className="bg-rose-50 font-semibold text-rose-800">
                    <td className="p-2.5 border-r border-slate-300 flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" /> - Liquidated Damages (LD) Delay Penalty Recovery
                    </td>
                    <td className="p-2.5 text-right font-bold">- ₹{ldAmt.toLocaleString("en-IN")}</td>
                  </tr>
                )}
                {advAmt > 0 && (
                  <tr>
                    <td className="p-2.5 border-r border-slate-300 text-rose-700">
                      - Mobilization Advance Amortization Recovery
                    </td>
                    <td className="p-2.5 text-right text-rose-700">- ₹{advAmt.toLocaleString("en-IN")}</td>
                  </tr>
                )}

                <tr className="bg-emerald-50 text-emerald-900 font-extrabold text-sm border-t-2 border-slate-800">
                  <td className="p-3 border-r border-slate-300 uppercase">
                    Net Disbursed Payable Amount
                  </td>
                  <td className="p-3 text-right font-extrabold text-base text-emerald-700">
                    ₹{netPaid.toLocaleString("en-IN")}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Certification & Audit Remarks */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1 font-mono">
            <span className="font-bold text-slate-800 uppercase block text-[10px]">Finance Officer Audit Clearance Certificate:</span>
            <p className="text-slate-600">
              {payment.pendingReason || "Certified that the work milestone was verified by Site Engineer & approved by Nodal Officer. All statutory tax deductions (TDS, GST TDS, Labour Cess) and Retention Money have been properly accounted for."}
            </p>
          </div>

          {/* Signature Block */}
          <div className="grid grid-cols-3 gap-4 pt-12 text-center text-xs font-mono border-t border-slate-300">
            <div className="space-y-1">
              <div className="h-8 font-serif italic text-slate-400">Signed Electronically</div>
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">Site Inspection Engineer</div>
              <div className="text-[10px] text-slate-500">Physical Verification</div>
            </div>

            <div className="space-y-1">
              <div className="h-8 font-serif italic text-slate-400">Signed Electronically</div>
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">Nodal Officer (JKSPDC)</div>
              <div className="text-[10px] text-slate-500">Milestone Sanction Gate</div>
            </div>

            <div className="space-y-1">
              <div className="h-8 font-serif italic text-slate-[#047857] font-bold">{payment.financeAuditedBy || "Finance Officer"}</div>
              <div className="border-t border-slate-800 pt-1 font-bold text-[#0d253d]">Senior Finance Officer</div>
              <div className="text-[10px] text-slate-500">JKSPDC Accounts Wing</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
