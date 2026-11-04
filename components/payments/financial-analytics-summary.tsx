"use client";

import { ProjectDTO } from "@/types";
import {
  Building2,
  CheckCircle2,
  Lock,
  ShieldAlert,
  Wallet,
  IndianRupee,
  PieChart,
} from "lucide-react";

interface FinancialAnalyticsSummaryProps {
  projects: ProjectDTO[];
}

export function FinancialAnalyticsSummary({ projects }: FinancialAnalyticsSummaryProps) {
  const totalPortfolioValue = projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);

  // Collect all milestones across projects
  const allMilestones = projects.flatMap((p) =>
    (p.phases || []).flatMap((ph: any) =>
      (ph.milestones || []).map((m: any) => ({
        ...m,
        projectValue: p.contractValue || 0,
      }))
    )
  );

  const totalMilestoneAllocated = allMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);

  const eligibleMilestones = allMilestones.filter(
    (m) => m.verifiedBySiteEng && (m.status === "COMPLETED" || m.status === "APPROVED")
  );

  const gateBlockedMilestones = allMilestones.filter(
    (m) => !m.verifiedBySiteEng && (m.status === "COMPLETED" || m.status === "IN_PROGRESS")
  );

  const eligibleAmount = eligibleMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);
  const heldAmount = gateBlockedMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);

  // Total LD recoverable deductions
  const totalLdDeductions = projects.reduce((total, proj) => {
    const projDelayAnalytics = proj.delayAnalytics || [];
    const phaseDelayAnalytics = (proj.phases || []).flatMap((ph: any) => ph.delayAnalytics || []);
    const allRecords = [...projDelayAnalytics, ...phaseDelayAnalytics];

    const projLdSum = allRecords
      .filter((r: any) => r.ldApplied && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED")
      .reduce((sum: number, r: any) => sum + (r.ldAmount || 0), 0);

    return total + projLdSum;
  }, 0);

  // Total payments released
  const totalReleasedAmount = projects.reduce((total, proj) => {
    return (
      total +
      (proj.payments || [])
        .filter((p) => p.status === "RELEASED")
        .reduce((sum, p) => sum + (p.releasedAmount || p.amount || 0), 0)
    );
  }, 0);

  const netEligibleDisbursement = Math.max(0, eligibleAmount - totalLdDeductions);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 font-sans">
      <div className="bg-white border border-[#e3e8ee] p-4.5 rounded-2xl shadow-xs hover:border-[#047857] transition-all">
        <div className="flex items-center justify-between text-[#64748d]">
          <span className="text-[10px] uppercase font-bold tracking-wider">Total Portfolio Value</span>
          <Building2 className="w-4 h-4 text-[#047857]" />
        </div>
        <p className="text-lg font-extrabold font-mono text-[#0d253d] mt-1.5">
          ₹{totalPortfolioValue.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-[#64748d] block mt-0.5">Across {projects.length} Contracts</span>
      </div>

      <div className="bg-white border border-[#e3e8ee] p-4.5 rounded-2xl shadow-xs hover:border-emerald-600 transition-all">
        <div className="flex items-center justify-between text-[#64748d]">
          <span className="text-[10px] uppercase font-bold tracking-wider">Milestones Allocated</span>
          <PieChart className="w-4 h-4 text-emerald-700" />
        </div>
        <p className="text-lg font-extrabold font-mono text-[#0d253d] mt-1.5">
          ₹{totalMilestoneAllocated.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-emerald-700 font-medium block mt-0.5">{allMilestones.length} Active Milestones</span>
      </div>

      <div className="bg-white border border-[#e3e8ee] p-4.5 rounded-2xl shadow-xs hover:border-emerald-500 transition-all">
        <div className="flex items-center justify-between text-[#64748d]">
          <span className="text-[10px] uppercase font-bold tracking-wider">Eligible Unlocked</span>
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
        </div>
        <p className="text-lg font-extrabold font-mono text-emerald-600 mt-1.5">
          ₹{eligibleAmount.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-emerald-700 font-semibold block mt-0.5">
          {eligibleMilestones.length} Site-Verified Items
        </span>
      </div>

      <div className="bg-white border border-[#e3e8ee] p-4.5 rounded-2xl shadow-xs hover:border-amber-500 transition-all">
        <div className="flex items-center justify-between text-[#64748d]">
          <span className="text-[10px] uppercase font-bold tracking-wider">Held (Gate Blocked)</span>
          <Lock className="w-4 h-4 text-amber-600" />
        </div>
        <p className="text-lg font-extrabold font-mono text-amber-600 mt-1.5">
          ₹{heldAmount.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-amber-700 font-semibold block mt-0.5">
          Awaiting Verification
        </span>
      </div>

      <div className="bg-white border border-[#e3e8ee] p-4.5 rounded-2xl shadow-xs hover:border-rose-500 transition-all">
        <div className="flex items-center justify-between text-[#64748d]">
          <span className="text-[10px] uppercase font-bold tracking-wider">Recoverable LD</span>
          <ShieldAlert className="w-4 h-4 text-rose-600" />
        </div>
        <p className="text-lg font-extrabold font-mono text-rose-600 mt-1.5">
          ₹{totalLdDeductions.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-rose-700 font-semibold block mt-0.5">
          LD Deductions Applicable
        </span>
      </div>

      <div className="bg-white border border-[#e3e8ee] p-4.5 rounded-2xl shadow-xs hover:border-blue-500 transition-all">
        <div className="flex items-center justify-between text-[#64748d]">
          <span className="text-[10px] uppercase font-bold tracking-wider">Disbursed To Date</span>
          <Wallet className="w-4 h-4 text-blue-600" />
        </div>
        <p className="text-lg font-extrabold font-mono text-blue-700 mt-1.5">
          ₹{totalReleasedAmount.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-blue-700 font-semibold block mt-0.5">
          Released Payments
        </span>
      </div>
    </div>
  );
}
