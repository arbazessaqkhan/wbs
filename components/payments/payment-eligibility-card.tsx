"use client";

import { PaymentDTO } from "@/types";
import { CheckCircle2, AlertCircle, Clock, ShieldAlert, IndianRupee, FileCheck } from "lucide-react";

interface PaymentEligibilityCardProps {
  payment: PaymentDTO & {
    projectTitle?: string;
    projectCode?: string;
    ldDeduction?: number;
  };
  onOpenReleaseModal?: (payment: any) => void;
  canRelease?: boolean;
}

export function PaymentEligibilityCard({
  payment,
  onOpenReleaseModal,
  canRelease = false,
}: PaymentEligibilityCardProps) {
  const isEligible = payment.milestoneApproved && payment.siteVerified && payment.docsComplete;
  const grossAmount = payment.amount || 0;
  const ldDeduction = payment.ldDeduction || 0;
  const netAmount = Math.max(0, grossAmount - ldDeduction);

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-2xl p-5 shadow-xs space-y-4 font-sans hover:border-[#047857]/40 transition-all">
      {/* Card Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e3e8ee] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-emerald-800 uppercase font-bold tracking-wider bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Milestone Payment
            </span>
            {payment.projectCode && (
              <span className="text-[10px] text-slate-600 font-mono font-bold bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {payment.projectCode}
              </span>
            )}
          </div>
          <h4 className="text-xs font-bold text-[#0d253d] mt-1">{payment.title}</h4>
          {payment.projectTitle && (
            <p className="text-[11px] text-[#64748d] mt-0.5">{payment.projectTitle}</p>
          )}
        </div>

        <div className="text-right font-mono">
          <span className="text-[10px] text-[#64748d] uppercase font-bold block">Gross Amount</span>
          <p className="text-base font-extrabold text-[#0d253d]">
            ₹{grossAmount.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Financial Net Breakdown Bar */}
      <div className="bg-slate-50 p-3 rounded-xl border border-[#e3e8ee] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
        <div>
          <span className="text-[10px] text-slate-500 block uppercase font-bold">Imposed LD Deduction</span>
          {ldDeduction > 0 ? (
            <span className="text-xs font-bold text-rose-700 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              - ₹{ldDeduction.toLocaleString("en-IN")}
            </span>
          ) : (
            <span className="text-xs font-semibold text-slate-500">₹0 (No Deductions)</span>
          )}
        </div>

        <div className="text-left sm:text-right">
          <span className="text-[10px] text-slate-500 block uppercase font-bold">Net Payable Disbursement</span>
          <span className="text-xs font-extrabold text-emerald-700">
            ₹{netAmount.toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      {/* Gate Verification Checks */}
      <div className="space-y-2 bg-[#f8fafc] p-3 rounded-xl border border-[#e3e8ee] text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#64748d]">1. Trigger Milestone Approved</span>
          {payment.milestoneApproved ? (
            <span className="flex items-center gap-1 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Passed
            </span>
          ) : (
            <span className="flex items-center gap-1 text-amber-600 font-semibold">
              <Clock className="w-3.5 h-3.5" /> Pending
            </span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#64748d]">2. Site Engineer Verification</span>
          {payment.siteVerified ? (
            <span className="flex items-center gap-1 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Passed
            </span>
          ) : (
            <span className="flex items-center gap-1 text-amber-600 font-semibold">
              <Clock className="w-3.5 h-3.5" /> Pending Site Check
            </span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#64748d]">3. Document Completeness</span>
          {payment.docsComplete ? (
            <span className="flex items-center gap-1 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Passed
            </span>
          ) : (
            <span className="flex items-center gap-1 text-amber-600 font-semibold">
              <Clock className="w-3.5 h-3.5" /> Pending
            </span>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-[#e3e8ee]">
        <div>
          {payment.status === "RELEASED" ? (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              ✅ Released (₹{(payment.releasedAmount || netAmount).toLocaleString("en-IN")})
            </span>
          ) : isEligible ? (
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              Eligible for Release
            </span>
          ) : (
            <span className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              Held (Gate Check Incomplete)
            </span>
          )}
        </div>

        {canRelease && payment.status !== "RELEASED" && (
          <button
            onClick={() => onOpenReleaseModal && onOpenReleaseModal(payment)}
            disabled={!isEligible}
            className={`text-xs px-4 py-2 rounded-xl font-bold transition-all shadow-2xs ${
              isEligible
                ? "bg-[#047857] text-white hover:bg-[#065f46]"
                : "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
            }`}
          >
            Release Net Payment
          </button>
        )}
      </div>
    </div>
  );
}
