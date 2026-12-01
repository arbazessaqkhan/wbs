"use client";

import { useProjects } from "@/hooks/use-projects";
import {
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  Loader2,
  FolderKanban,
  Building2,
  Calendar,
  AlertCircle,
  Clock,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { differenceInCalendarDays } from "date-fns";

export default function AnalyticsPage() {
  const { data: projects = [], isLoading } = useProjects();

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
          <p className="text-xs text-[#64748d]">Aggregating live project telemetry...</p>
        </div>
      </div>
    );
  }

  // 1. Calculate Design Phase Average Delay
  let totalDesignDelayDays = 0;
  let designPhasesWithDelayCount = 0;
  let totalDesignPhasesCount = 0;

  projects.forEach((proj) => {
    (proj.phases || []).forEach((p: any) => {
      const isDesign =
        p.type === "DESIGN" ||
        (p.title && p.title.toLowerCase().includes("design"));
      if (isDesign) {
        totalDesignPhasesCount++;
        let phaseDelay = 0;
        if (p.actualEnd && p.plannedEnd) {
          phaseDelay = Math.max(
            0,
            differenceInCalendarDays(new Date(p.actualEnd), new Date(p.plannedEnd))
          );
        } else if (
          p.status !== "COMPLETED" &&
          p.plannedEnd &&
          new Date().getTime() > new Date(p.plannedEnd).getTime()
        ) {
          phaseDelay = Math.max(
            0,
            differenceInCalendarDays(new Date(), new Date(p.plannedEnd))
          );
        }
        if (phaseDelay > 0) {
          totalDesignDelayDays += phaseDelay;
          designPhasesWithDelayCount++;
        }
      }
    });
  });

  const avgDesignDelay =
    designPhasesWithDelayCount > 0
      ? (totalDesignDelayDays / designPhasesWithDelayCount).toFixed(1)
      : null;

  // 2. Contractor vs JKSPDC Delay Split
  const allUniqueDelayRecords = (() => {
    const map = new Map<string, any>();
    projects.forEach((proj) => {
      (proj.delayAnalytics || []).forEach((r: any) => {
        if (r.id) map.set(r.id, r);
      });
      (proj.phases || []).forEach((p: any) => {
        (p.delayAnalytics || []).forEach((r: any) => {
          if (r.id) map.set(r.id, r);
        });
      });
    });
    return Array.from(map.values());
  })();

  let contractorDelayDays = 0;
  let jkspdcDelayDays = 0;

  allUniqueDelayRecords.forEach((r) => {
    const isContractor =
      r.classification === "CONTRACTOR_DEFAULT" ||
      r.classification === "DELAY_BY_CONTRACTOR" ||
      r.ldApplied;
    const isClient =
      r.classification === "CLIENT_DELAY" ||
      r.classification === "DELAY_BY_JKSPDC" ||
      (r.extensionDaysGranted || 0) > 0;

    const delayDays = r.delayDays || r.overdueDays || 0;
    const extensionDays = r.extensionDaysGranted || 0;

    if (isContractor) {
      contractorDelayDays += delayDays > 0 ? delayDays : extensionDays;
    }
    if (isClient) {
      jkspdcDelayDays += extensionDays > 0 ? extensionDays : delayDays;
    }
  });

  const totalDelays = contractorDelayDays + jkspdcDelayDays;
  const contractorSplitPct =
    totalDelays > 0
      ? Math.round((contractorDelayDays / totalDelays) * 100)
      : null;
  const jkspdcSplitPct =
    totalDelays > 0 && contractorSplitPct !== null
      ? 100 - contractorSplitPct
      : null;

  // 3. On-Time Milestone Rate
  let totalMilestonesCount = 0;
  let completedMilestonesCount = 0;
  let onTimeMilestonesCount = 0;

  projects.forEach((proj) => {
    (proj.phases || []).forEach((p: any) => {
      (p.milestones || []).forEach((m: any) => {
        totalMilestonesCount++;
        const isCompleted =
          m.status === "COMPLETED" || m.completed === true || p.status === "COMPLETED";
        if (isCompleted) {
          completedMilestonesCount++;
          const actualDate = m.actualDate || m.updatedAt || p.actualEnd;
          if (
            actualDate &&
            m.plannedDate &&
            new Date(actualDate).getTime() <= new Date(m.plannedDate).getTime()
          ) {
            onTimeMilestonesCount++;
          } else if (!m.plannedDate) {
            onTimeMilestonesCount++;
          }
        }
      });
    });
  });

  const onTimeRate =
    completedMilestonesCount > 0
      ? Math.round((onTimeMilestonesCount / completedMilestonesCount) * 100)
      : null;

  return (
    <div className="space-y-6 font-sans pb-28">
      {/* Header Banner matching Image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Analytics & Benchmarking</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Cross-project delay trends, schedule variance analysis, and contractor performance telemetry
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Metric 1: Design Phase Average Delay */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">
              Design Phase Average Delay
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-3xl font-bold font-tabular text-slate-900">
              {avgDesignDelay !== null ? `${avgDesignDelay} Days` : "0.0 Days"}
            </p>
            <p className="text-[11px] text-slate-500 mt-2">
              {totalDesignPhasesCount > 0
                ? designPhasesWithDelayCount > 0
                  ? `Calculated from ${designPhasesWithDelayCount} delayed of ${totalDesignPhasesCount} tracked design phases`
                  : `All ${totalDesignPhasesCount} design phases are currently on schedule`
                : "No design phases recorded in active projects"}
            </p>
          </div>
        </div>

        {/* Metric 2: Contractor vs JKSPDC Delay Split */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">
              Contractor vs JKSPDC Delay Split
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-3xl font-bold font-tabular text-[#0077b6]">
              {contractorSplitPct !== null && jkspdcSplitPct !== null
                ? `${contractorSplitPct}% / ${jkspdcSplitPct}%`
                : "0% / 0%"}
            </p>
            <p className="text-[11px] text-slate-500 mt-2">
              {totalDelays > 0
                ? `${contractorSplitPct}% Contractor delays (${contractorDelayDays}d) vs ${jkspdcSplitPct}% JKSPDC delays (${jkspdcDelayDays}d)`
                : "No contractor (LD) or JKSPDC (EOT) delay records logged"}
            </p>
          </div>
        </div>

        {/* Metric 3: On-Time Milestone Rate */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">
              On-Time Milestone Rate
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-3xl font-bold font-tabular text-emerald-600">
              {onTimeRate !== null
                ? `${onTimeRate}%`
                : totalMilestonesCount > 0
                ? "0%"
                : "N/A"}
            </p>
            <p className="text-[11px] text-[#64748d]">
              {completedMilestonesCount > 0
                ? `${onTimeMilestonesCount} of ${completedMilestonesCount} completed milestones achieved on schedule`
                : totalMilestonesCount > 0
                ? `0 of ${totalMilestonesCount} milestones completed yet`
                : "No milestones registered in the system"}
            </p>
          </div>
        </div>
      </div>

      {/* Metric 4: Cross-Project Contract Performance Index */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl shadow-xs overflow-hidden space-y-0">
        <div className="p-6 border-b border-[#e3e8ee] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#0d253d]">
              Cross-Project Contract Performance Index
            </h2>
            <p className="text-xs text-[#64748d] mt-0.5">
              Comparative benchmark across registered projects, phase completion velocity, EOT buffers, and LD imposition.
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
            {projects.length} {projects.length === 1 ? "Project" : "Projects"} Monitored
          </span>
        </div>

        {projects.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#64748d] bg-[#f8fafc]">
            <FolderKanban className="w-8 h-8 text-[#64748d]/50 mx-auto mb-2" />
            <p className="font-medium text-[#0d253d]">No Projects Found</p>
            <p className="text-[11px] mt-1 text-[#64748d]">
              Create projects in Project Management to view live contract performance telemetry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#f8fafc] text-[#64748d] font-semibold border-b border-[#e3e8ee]">
                  <th className="p-4">Project & Code</th>
                  <th className="p-4">Contractor</th>
                  <th className="p-4">Contract Value</th>
                  <th className="p-4">Phases Completed</th>
                  <th className="p-4">EOT Granted</th>
                  <th className="p-4">LD Imposed</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3e8ee]">
                {projects.map((proj) => {
                  const phases = proj.phases || [];
                  const totalPhases = phases.length;
                  const completedPhases = phases.filter(
                    (p: any) => p.status === "COMPLETED"
                  ).length;
                  const progressPct =
                    totalPhases > 0
                      ? Math.round((completedPhases / totalPhases) * 100)
                      : 0;

                  // EOT & LD for this project
                  const projDelayRecords = [
                    ...(proj.delayAnalytics || []),
                    ...phases.flatMap((p: any) => p.delayAnalytics || []),
                  ];
                  const projEotDays = projDelayRecords.reduce(
                    (sum: number, r: any) => sum + (r.extensionDaysGranted || 0),
                    0
                  );
                  const projLdAmount = projDelayRecords.reduce(
                    (sum: number, r: any) =>
                      r.ldApplied ? sum + (r.ldAmount || 0) : sum,
                    0
                  );

                  return (
                    <tr
                      key={proj.id}
                      className="hover:bg-[#f6f9fc] transition-colors"
                    >
                      <td className="p-4">
                        <div className="font-bold text-[#0d253d]">
                          {proj.title}
                        </div>
                        <div className="text-[11px] font-mono text-[#64748d]">
                          {proj.code}
                        </div>
                      </td>
                      <td className="p-4 font-medium text-[#0d253d]">
                        {proj.contractorName || "—"}
                      </td>
                      <td className="p-4 font-semibold text-[#0d253d] font-tabular">
                        ₹{(proj.contractValue || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="p-4">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-[#0d253d]">
                              {completedPhases}/{totalPhases}
                            </span>
                            <span className="text-[#64748d] font-mono">
                              {progressPct}%
                            </span>
                          </div>
                          <div className="w-28 bg-[#e3e8ee] h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-emerald-600 h-full rounded-full transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            projEotDays > 0 ? "text-blue-700" : "text-[#64748d]"
                          }`}
                        >
                          {projEotDays > 0 ? `+${projEotDays} Days` : "0 Days"}
                        </span>
                      </td>
                      <td className="p-4">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            projLdAmount > 0 ? "text-rose-600" : "text-[#64748d]"
                          }`}
                        >
                          ₹{(projLdAmount || 0).toLocaleString("en-IN")}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                          {proj.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <Link
                          href={`/projects/${proj.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
                        >
                          View
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
