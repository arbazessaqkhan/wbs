"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import {
  BarChart3,
  TrendingUp,
  AlertTriangle,
  IndianRupee,
  ArrowRight,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Building2,
  FileSpreadsheet,
  Activity,
} from "lucide-react";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";

interface ManagementDashboardProps {
  projects: ProjectDTO[];
}

export function ManagementDashboard({ projects }: ManagementDashboardProps) {
  // Aggregate strategic portfolio metrics
  const totalPortfolioValue = projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);
  const activeProjectsCount = projects.length;
  
  const onTrackCount = projects.filter(
    (p) => p.status === "IN_PROGRESS" || p.status === "BASELINE_LOCKED" || p.status === "COMPLETED"
  ).length;

  const delayedProjects = projects.filter(
    (p) => p.status === "DELAYED" || p.status === "BEHIND_SCHEDULE" || p.status === "LD_APPLICABLE"
  );

  // Compute total portfolio LD exposure
  const totalLdExposure = projects.reduce((total, proj) => {
    const projDelayAnalytics = proj.delayAnalytics || [];
    const phaseDelayAnalytics = (proj.phases || []).flatMap((ph: any) => ph.delayAnalytics || []);
    const allRecords = [...projDelayAnalytics, ...phaseDelayAnalytics];
    
    const projLdSum = allRecords
      .filter((r: any) => r.ldApplied && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED")
      .reduce((sum: number, r: any) => sum + (r.ldAmount || 0), 0);
      
    return total + projLdSum;
  }, 0);

  // Compute total EOT days granted
  const totalEotDaysGranted = projects.reduce((total, proj) => {
    const projDelayAnalytics = proj.delayAnalytics || [];
    const phaseDelayAnalytics = (proj.phases || []).flatMap((ph: any) => ph.delayAnalytics || []);
    const allRecords = [...projDelayAnalytics, ...phaseDelayAnalytics];
    
    const projEotSum = allRecords
      .filter((r: any) => r.requestStatus !== "REJECTED" && r.requestStatus !== "WAIVED")
      .reduce((sum: number, r: any) => sum + (r.extensionDaysGranted || 0), 0);
      
    return total + projEotSum;
  }, 0);

  return (
    <div className="space-y-8 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#e3e8ee] p-6 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-50 text-emerald-800 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border border-emerald-200">
              Executive Suite
            </span>
            <span className="text-xs text-[#64748d]">Live Telemetry & Strategic PERT Deviations</span>
          </div>
          <h1 className="text-xl font-light text-[#0d253d] mt-1.5">
            JKSPDC Managing Director <span className="font-semibold text-emerald-700">Strategic Oversight Portal</span>
          </h1>
          <p className="text-xs text-[#64748d] mt-1 max-w-2xl">
            State-wide project portfolio health, critical path schedule deviations, contractual LD exposure, and executive performance analytics across all hydro-electric & capital works.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-semibold bg-emerald-50 text-emerald-800 px-3.5 py-2 rounded-xl border border-emerald-200 flex items-center gap-2 shadow-2xs">
            <Activity className="w-4 h-4 text-emerald-700 animate-pulse" />
            {projects.length} Monitored Contracts
          </span>
        </div>
      </div>

      {/* Strategic KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-emerald-600 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Total Portfolio Value</span>
            <Building2 className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">
            ₹{totalPortfolioValue.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-[#64748d] block mt-1">
            Across {activeProjectsCount} Monitored Projects
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-emerald-600 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">On-Track Contracts</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">
            {onTrackCount} <span className="text-sm font-normal text-[#64748d]">/ {activeProjectsCount}</span>
          </p>
          <span className="text-[11px] text-emerald-700 font-medium block mt-1">
            {activeProjectsCount > 0 ? Math.round((onTrackCount / activeProjectsCount) * 100) : 0}% Baseline Compliance
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-amber-500 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Delayed Contracts</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">
            {delayedProjects.length} <span className="text-sm font-normal text-[#64748d]">Projects</span>
          </p>
          <span className="text-[11px] text-amber-700 font-medium block mt-1">
            Requiring Nodal / MD Review
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-rose-500 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Imposed LD Exposure</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold font-tabular text-rose-700 mt-1">
            ₹{totalLdExposure.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-rose-700 font-medium block mt-1">
            Liquidated Damages Recoverable
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-emerald-600 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Total EOT Granted</span>
            <Clock className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">
            +{totalEotDaysGranted} <span className="text-sm font-normal text-[#64748d]">Days</span>
          </p>
          <span className="text-[11px] text-emerald-700 font-medium block mt-1">
            Approved Extension Buffers
          </span>
        </div>
      </div>

      {/* State-Wide Project Health & PERT Deviations Matrix */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-700" />
              State-Wide Project Execution & Health Matrix
            </h2>
            <p className="text-xs text-[#64748d]">
              Live breakdown of active projects, contract values, phase completion, and LD status
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
            {projects.length} Total Registered Contracts
          </span>
        </div>

        <div className="divide-y divide-[#e3e8ee] overflow-x-auto">
          {projects.map((proj, projIdx) => {
            const phases = proj.phases || [];
            const completedPhases = phases.filter((ph) => ph.status === "COMPLETED" || ph.status === "APPROVED").length;
            const progressPercent = phases.length > 0 ? Math.round((completedPhases / phases.length) * 100) : 0;

            const projDelayAnalytics = proj.delayAnalytics || [];
            const phaseDelayAnalytics = phases.flatMap((ph: any) => ph.delayAnalytics || []);
            const allRecords = [...projDelayAnalytics, ...phaseDelayAnalytics];

            const projLdAmount = allRecords
              .filter((r: any) => r.ldApplied && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED")
              .reduce((sum: number, r: any) => sum + (r.ldAmount || 0), 0);

            const projEotDays = allRecords
              .filter((r: any) => r.requestStatus !== "REJECTED" && r.requestStatus !== "WAIVED")
              .reduce((sum: number, r: any) => sum + (r.extensionDaysGranted || 0), 0);

            return (
              <div key={`mgmt-proj-${proj.id}-${projIdx}`} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 p-3 rounded-xl transition-all">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs font-bold text-[#0d253d] hover:text-emerald-700">
                      {proj.title}
                    </h3>
                    <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {proj.code}
                    </span>
                    <PhaseStatusBadge status={proj.status} />
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                        proj.baselineLocked
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {proj.baselineLocked ? "🔒 Baseline Locked" : "⚠️ Baseline Pending"}
                    </span>
                  </div>

                  <p className="text-[11px] text-[#64748d] font-mono">
                    LOA: <strong className="text-slate-800">{proj.loaNumber || "N/A"}</strong> · Contractor: <strong className="text-slate-800">{proj.contractorName || "N/A"}</strong> · Value: <strong className="text-slate-800">₹{(proj.contractValue || 0).toLocaleString("en-IN")}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-5 shrink-0 flex-wrap">
                  {/* Phase Progress Bar */}
                  <div className="w-36 space-y-1">
                    <div className="flex justify-between text-[10px] text-[#64748d] font-mono font-semibold">
                      <span>Phases</span>
                      <span>{completedPhases}/{phases.length} ({progressPercent}%)</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-700 transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Financial & EOT Metrics */}
                  <div className="text-right font-mono text-xs">
                    {projEotDays !== 0 && (
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full block mb-0.5">
                        {projEotDays > 0 ? `+${projEotDays}` : projEotDays}d EOT
                      </span>
                    )}
                    {projLdAmount > 0 ? (
                      <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full block">
                        LD: ₹{projLdAmount.toLocaleString("en-IN")}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 block">No Imposed LD</span>
                    )}
                  </div>

                  <Link
                    href={`/projects/${proj.id}`}
                    className="bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-emerald-800 transition-all flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
                  >
                    Inspect PERT & Schedule <ArrowRight className="w-3.5 h-3.5" />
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
