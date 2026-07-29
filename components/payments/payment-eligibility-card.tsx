"use client";

import { PaymentDTO } from "@/types";
import { CheckCircle2, AlertCircle, Clock } from "lucide-react";

interface PaymentEligibilityCardProps {
  payment: PaymentDTO;
  onRelease?: (paymentId: string) => void;
  canRelease?: boolean;
}

export function PaymentEligibilityCard({ payment, onRelease, canRelease = false }: PaymentEligibilityCardProps) {
  const isEligible = payment.milestoneApproved && payment.siteVerified && payment.docsComplete;

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Milestone Linked Payment</span>
          <h4 className="text-sm font-semibold text-[#0d253d]">{payment.title}</h4>
        </div>
        <div className="text-right">
          <span className="text-xs text-[#64748d]">Amount Due</span>
          <p className="text-base font-bold font-tabular text-[#533afd]">
            ₹{payment.amount.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      <div className="space-y-2 bg-[#f6f9fc] p-3 rounded-lg border border-[#e3e8ee] text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#64748d]">1. Trigger Milestone Approved</span>
          {payment.milestoneApproved ? (
            <span className="flex items-center gap-1 text-emerald-600 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Passed</span>
          ) : (
            <span className="flex items-center gap-1 text-amber-600 font-semibold"><Clock className="w-3.5 h-3.5" /> Pending</span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#64748d]">2. Site Engineer Verification</span>
          {payment.siteVerified ? (
            <span className="flex items-center gap-1 text-emerald-600 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Passed</span>
          ) : (
            <span className="flex items-center gap-1 text-amber-600 font-semibold"><Clock className="w-3.5 h-3.5" /> Pending</span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#64748d]">3. Document Completeness</span>
          {payment.docsComplete ? (
            <span className="flex items-center gap-1 text-emerald-600 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Passed</span>
          ) : (
            <span className="flex items-center gap-1 text-amber-600 font-semibold"><Clock className="w-3.5 h-3.5" /> Pending</span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[#e3e8ee]">
        <div className="flex items-center gap-2">
          {payment.status === "RELEASED" ? (
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              Payment Released
            </span>
          ) : isEligible ? (
            <span className="text-xs font-bold text-[#533afd] bg-[#b9b9f9]/30 px-2.5 py-1 rounded-full border border-[#533afd]/20">
              Eligible for Release
            </span>
          ) : (
            <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
              Held (Gate Check Incomplete)
            </span>
          )}
        </div>

        {canRelease && payment.status !== "RELEASED" && (
          <button
            onClick={() => onRelease && onRelease(payment.id)}
            disabled={!isEligible}
            className={`text-xs px-4 py-1.5 rounded-full font-medium transition-all ${
              isEligible
                ? "bg-[#533afd] text-white hover:bg-[#4434d4]"
                : "bg-gray-100 text-gray-400 cursor-not-allowed"
            }`}
          >
            Release Payment
          </button>
        )}
      </div>
    </div>
  );
}
