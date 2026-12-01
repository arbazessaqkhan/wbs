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

// Helper to detect synthetic test/demo payment records and prevent metric inflation
function isTestPaymentRecord(p: any): boolean {
  if (!p) return false;
  const inv = (p.invoiceNumber || "").toUpperCase();
  const title = (p.title || "").toUpperCase();
  const vch = (p.voucherNumber || "").toUpperCase();
  const projId = (p.projectId || "").toLowerCase();
  return (
    projId.includes("demo") ||
    inv.includes("TEST") ||
    inv.includes("SAFEGUARD") ||
    inv.includes("HARDENED") ||
    inv.includes("CONCUR") ||
    inv.includes("RACE") ||
    title.includes("TEST") ||
    title.includes("SAFEGUARD") ||
    title.includes("HARDENED") ||
    title.includes("CONCUR") ||
    title.includes("RACE") ||
    vch.includes("TEST") ||
    vch.includes("B42") ||
    vch.includes("OVER") ||
    vch.includes("DUP")
  );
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

  // Total payments released (reconciling RELEASED, PAID, and PARTIALLY_PAID records, excluding identified test/demo records)
  const disbursedBills = projects.flatMap((proj) =>
    (proj.payments || []).filter(
      (p) =>
        (p.status === "RELEASED" || p.status === "PAID" || p.status === "PARTIALLY_PAID") &&
        !isTestPaymentRecord(p)
    )
  );

  const totalReleasedAmount = disbursedBills.reduce(
    (sum, p) => sum + (p.releasedAmount || 0),
    0
  );
  const totalDisbursedCount = disbursedBills.length;

  const netEligibleDisbursement = Math.max(0, eligibleAmount - totalLdDeductions);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 font-sans">
      {/* 1: Total Portfolio */}
      <div className="bg-white border border-slate-200/80 p-4.5 rounded-2xl shadow-xs hover:border-[#0077b6] transition-all flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-[10px] uppercase font-bold tracking-wider">Portfolio Budget</span>
          <div className="w-7 h-7 rounded-lg bg-sky-50 text-[#0077b6] flex items-center justify-center">
            <Building2 className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg font-bold font-tabular text-slate-900 mt-2">
          ₹{totalPortfolioValue.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-slate-400 block mt-1">{projects.length} Contracts Active</span>
      </div>

      {/* 2: Allocated */}
      <div className="bg-white border border-slate-200/80 p-4.5 rounded-2xl shadow-xs hover:border-[#0077b6] transition-all flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-[10px] uppercase font-bold tracking-wider">Milestones Allocated</span>
          <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
            <PieChart className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg font-bold font-tabular text-slate-900 mt-2">
          ₹{totalMilestoneAllocated.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-purple-700 font-medium block mt-1">{allMilestones.length} Milestones</span>
      </div>

      {/* 3: Eligible */}
      <div className="bg-white border border-slate-200/80 p-4.5 rounded-2xl shadow-xs hover:border-emerald-500 transition-all flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-[10px] uppercase font-bold tracking-wider">Eligible Verified</span>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg font-bold font-tabular text-emerald-600 mt-2">
          ₹{eligibleAmount.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-emerald-700 font-medium block mt-1">
          {eligibleMilestones.length} Site-Verified
        </span>
      </div>

      {/* 4: Held */}
      <div className="bg-white border border-slate-200/80 p-4.5 rounded-2xl shadow-xs hover:border-amber-500 transition-all flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-[10px] uppercase font-bold tracking-wider">Held Gate Blocked</span>
          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <Lock className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg font-bold font-tabular text-amber-600 mt-2">
          ₹{heldAmount.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-amber-700 font-medium block mt-1">
          Awaiting Verification
        </span>
      </div>

      {/* 5: Recoverable LD */}
      <div className="bg-white border border-slate-200/80 p-4.5 rounded-2xl shadow-xs hover:border-rose-500 transition-all flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-[10px] uppercase font-bold tracking-wider">Recoverable LD</span>
          <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg font-bold font-tabular text-rose-600 mt-2">
          ₹{totalLdDeductions.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-rose-700 font-medium block mt-1">
          LD Applicable
        </span>
      </div>

      {/* 6: Disbursed */}
      <div className="bg-white border border-slate-200/80 p-4.5 rounded-2xl shadow-xs hover:border-[#0077b6] transition-all flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-[10px] uppercase font-bold tracking-wider">Disbursed To Date</span>
          <div className="w-7 h-7 rounded-lg bg-sky-50 text-[#0077b6] flex items-center justify-center">
            <Wallet className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg font-bold font-tabular text-[#0077b6] mt-2">
          ₹{totalReleasedAmount.toLocaleString("en-IN")}
        </p>
        <span className="text-[10px] text-[#0077b6] font-medium block mt-1">
          {totalDisbursedCount} Disbursed Bill{totalDisbursedCount === 1 ? "" : "s"}
        </span>
      </div>
    </div>
  );
}
