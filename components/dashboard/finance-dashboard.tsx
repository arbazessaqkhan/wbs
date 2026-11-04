"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import {
  IndianRupee,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
  Building2,
  FileSpreadsheet,
  Lock,
  Wallet,
  Calculator,
  ShieldCheck,
  Plus,
} from "lucide-react";

interface FinanceDashboardProps {
  projects: ProjectDTO[];
}

export function FinanceDashboard({ projects }: FinanceDashboardProps) {
  const totalPortfolioValue = projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);

  // Milestone payment calculations
  const allMilestones = projects.flatMap((p) =>
    (p.phases || []).flatMap((ph: any) =>
      (ph.milestones || []).map((m: any) => ({
        ...m,
        projectTitle: p.title,
        projectId: p.id,
        projectCode: p.code,
        phaseTitle: ph.title,
      }))
    )
  );

  const eligibleMilestones = allMilestones.filter((m) => m.verifiedBySiteEng && (m.status === "COMPLETED" || m.status === "APPROVED"));
  const gateBlockedMilestones = allMilestones.filter((m) => !m.verifiedBySiteEng && (m.status === "COMPLETED" || m.status === "IN_PROGRESS"));

  const eligibleAmount = eligibleMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);
  const heldAmount = gateBlockedMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);

  // Total LD recoverable deductions
  const totalLdRecoverable = projects.reduce((total, proj) => {
    const projDelayAnalytics = proj.delayAnalytics || [];
    const phaseDelayAnalytics = (proj.phases || []).flatMap((ph: any) => ph.delayAnalytics || []);
    const allRecords = [...projDelayAnalytics, ...phaseDelayAnalytics];

    const projLdSum = allRecords
      .filter((r: any) => r.ldApplied && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED")
      .reduce((sum: number, r: any) => sum + (r.ldAmount || 0), 0);

    return total + projLdSum;
  }, 0);

  const netDisbursableAmount = Math.max(0, eligibleAmount - totalLdRecoverable);

  return (
    <div className="space-y-8 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#e3e8ee] p-6 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-50 text-emerald-800 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border border-emerald-200">
              Finance & Billing
            </span>
            <span className="text-xs text-[#64748d]">Disbursement & Billing Compliance Engine</span>
          </div>
          <h1 className="text-xl font-light text-[#0d253d] mt-1.5">
            JKSPDC Finance & Accounts <span className="font-semibold text-emerald-700">Disbursement & Recovery Engine</span>
          </h1>
          <p className="text-xs text-[#64748d] mt-1 max-w-2xl">
            Running Account (RA) Billing Scrutiny, TDS / Retention / LD Recovery Matrix, and Bank Guarantee Security Cover
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/payments"
            className="bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-emerald-800 transition-all flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Calculator className="w-4 h-4" /> Open Financial Release Portal <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Financial Control KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-emerald-600 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Total Contract Portfolio</span>
            <Building2 className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">
            ₹{totalPortfolioValue.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-[#64748d] block mt-1">Total Contract Value</span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-emerald-600 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Eligible Unlocked Payments</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">
            ₹{eligibleAmount.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-emerald-700 font-medium block mt-1">
            Site-Verified Milestones Ready
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-amber-500 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Payments Held (Gate Blocked)</span>
            <Lock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">
            ₹{heldAmount.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-amber-700 font-medium block mt-1">
            Pending Site Verification
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-rose-500 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Total LD Recoverable</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold font-tabular text-rose-700 mt-1">
            ₹{totalLdRecoverable.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-rose-700 font-medium block mt-1">
            Deductions from Disbursements
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-emerald-600 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Net Disbursable Amount</span>
            <Wallet className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">
            ₹{netDisbursableAmount.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-emerald-700 font-medium block mt-1">
            Eligible Billing Net of LD
          </span>
        </div>
      </div>

      {/* Milestone-Linked Payment Release Queue */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-emerald-600" />
              Milestone-Linked Billing Release Queue
            </h2>
            <p className="text-xs text-[#64748d]">
              Review site engineer verified milestones and release eligible contractor payments
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            {eligibleMilestones.length} Verified Milestones Eligible
          </span>
        </div>

        {eligibleMilestones.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-xl border border-dashed border-[#a8c3de]">
            No verified milestones currently pending payment disbursement.
          </div>
        ) : (
          <div className="divide-y divide-[#e3e8ee] overflow-x-auto">
            {eligibleMilestones.map((m: any, mIdx: number) => (
              <div key={`fin-m-${m.id}-${mIdx}`} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 p-2 rounded-xl transition-all">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded font-mono">
                      Verified on Site
                    </span>
                    <h3 className="text-xs font-bold text-[#0d253d]">{m.title}</h3>
                  </div>
                  <p className="text-[11px] text-[#64748d] font-mono">
                    Project: <strong className="text-slate-800">{m.projectTitle}</strong> · Phase: <strong className="text-slate-800">{m.phaseTitle}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0 font-mono text-xs">
                  <div className="text-right">
                    <span className="text-[9px] uppercase text-[#64748d] block font-bold">Milestone Value</span>
                    <span className="font-extrabold text-emerald-700">₹{(m.amount || 0).toLocaleString("en-IN")}</span>
                  </div>

                  <Link
                    href="/payments"
                    className="bg-[#047857] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#065f46] transition-all flex items-center gap-1.5 shadow-2xs shrink-0"
                  >
                    Inspect & Audit Claim <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Project Financial Health & LD Recovery Matrix */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#047857]" />
              Project Financial Health & LD Recovery Ledger
            </h2>
            <p className="text-xs text-[#64748d]">
              Contract value breakdown, site-verified billing eligibility, and recoverable LD penalties per project
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#e3e8ee]">
          {projects.map((proj, projIdx) => {
            const milestones = (proj.phases || []).flatMap((ph: any) => ph.milestones || []);
            const projEligible = milestones
              .filter((m: any) => m.verifiedBySiteEng && (m.status === "COMPLETED" || m.status === "APPROVED"))
              .reduce((sum: number, m: any) => sum + (m.amount || 0), 0);

            const projDelayAnalytics = proj.delayAnalytics || [];
            const phaseDelayAnalytics = (proj.phases || []).flatMap((ph: any) => ph.delayAnalytics || []);
            const allRecords = [...projDelayAnalytics, ...phaseDelayAnalytics];

            const projLdDeductions = allRecords
              .filter((r: any) => r.ldApplied && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED")
              .reduce((sum: number, r: any) => sum + (r.ldAmount || 0), 0);

            return (
              <div key={`fin-proj-${proj.id}-${projIdx}`} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 p-2 rounded-xl transition-all">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold text-[#0d253d]">{proj.title}</h3>
                    <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {proj.code}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748d] font-mono">
                    Contractor: <strong>{proj.contractorName || "N/A"}</strong> · Value: <strong>₹{(proj.contractValue || 0).toLocaleString("en-IN")}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-6 shrink-0 font-mono text-xs flex-wrap">
                  <div className="text-right">
                    <span className="text-[9px] uppercase text-[#64748d] block font-bold">Eligible Billing</span>
                    <span className="font-bold text-emerald-600">₹{projEligible.toLocaleString("en-IN")}</span>
                  </div>

                  <div className="text-right">
                    <span className="text-[9px] uppercase text-[#64748d] block font-bold">LD Recovery</span>
                    <span className="font-bold text-rose-600">₹{projLdDeductions.toLocaleString("en-IN")}</span>
                  </div>

                  <Link
                    href="/payments"
                    className="text-xs font-semibold text-[#047857] hover:underline flex items-center gap-1"
                  >
                    View Billing Audit <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
