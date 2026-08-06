"use client";

import { useState, useEffect } from "react";
import { useProjects } from "@/hooks/use-projects";
import { useSession } from "@/lib/auth-client";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";
import { DelayAnalyticsPanel } from "@/components/delay/delay-analytics-panel";
import { GanttChart } from "@/components/projects/gantt-chart";
import {
  ShieldCheck,
  Loader2,
  Calendar,
  Clock,
  CheckCircle2,
  Flag,
  Sparkles,
  AlertCircle,
  Layers,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import { format, differenceInCalendarDays } from "date-fns";

export default function MilestonesPage() {
  const { data: projects = [], isLoading, refetch } = useProjects();
  const { data: session } = useSession();
  const userRole = (session?.user as any)?.role || "NODAL_OFFICER";

  const [activeTab, setActiveTab] = useState<"registry" | "delay">("registry");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects]);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#533afd] animate-spin" />
      </div>
    );
  }

  // Computed Lifecycle & Extension Metrics across projects
  const allTimestamps: number[] = [];
  projects.forEach((proj) => {
    (proj.phases || []).forEach((p) => {
      if (p.plannedStart) allTimestamps.push(new Date(p.plannedStart).getTime());
      if (p.plannedEnd) allTimestamps.push(new Date(p.plannedEnd).getTime());
      (p.milestones || []).forEach((m) => {
        if (m.plannedDate) allTimestamps.push(new Date(m.plannedDate).getTime());
      });
    });
  });

  const nowMs = new Date().getTime();
  const minStart = allTimestamps.length > 0 ? Math.min(...allTimestamps) : nowMs;
  const maxEnd = allTimestamps.length > 0 ? Math.max(...allTimestamps) : minStart + 30 * 24 * 60 * 60 * 1000;
  const startStr = allTimestamps.length > 0 ? format(new Date(minStart), "MMM dd, yyyy") : "N/A";
  const endStr = allTimestamps.length > 0 ? format(new Date(maxEnd), "MMM dd, yyyy") : "N/A";

  const totalLifecycleDays = maxEnd > minStart
    ? Math.max(0, differenceInCalendarDays(new Date(maxEnd), new Date(minStart)))
    : 0;

  const completedDays = projects.reduce((sum, proj) => {
    return (
      sum +
      (proj.phases || []).reduce((pSum, p) => {
        if (p.status === "COMPLETED" || p.status === "APPROVED") {
          if (p.plannedStart && p.plannedEnd) {
            return pSum + Math.max(0, differenceInCalendarDays(new Date(p.plannedEnd), new Date(p.plannedStart)));
          }
        }
        return pSum;
      }, 0)
    );
  }, 0);

  const remainingDays = Math.max(0, totalLifecycleDays - completedDays);
  const completionPercentage = totalLifecycleDays > 0 ? Math.round((completedDays / totalLifecycleDays) * 100) : 0;

  const totalEotDays = projects.reduce((sum, proj) => {
    const records = [
      ...(proj.delayAnalytics || []),
      ...(proj.phases || []).flatMap((p: any) => p.delayAnalytics || []),
    ];
    return sum + records.reduce((rSum: number, r: any) => rSum + (r.extensionDaysGranted || 0), 0);
  }, 0);

  const totalLdAmount = projects.reduce((sum, proj) => {
    const records = [
      ...(proj.delayAnalytics || []),
      ...(proj.phases || []).flatMap((p: any) => p.delayAnalytics || []),
    ];
    return sum + records.reduce((rSum: number, r: any) => rSum + (r.ldAmount || 0), 0);
  }, 0);

  const totalPhasesCount = projects.reduce((sum, p) => sum + (p.phases?.length || 0), 0);
  const totalSubStagesCount = projects.reduce(
    (sum, p) => sum + (p.phases || []).reduce((sSum, ph) => sSum + (ph.milestones?.length || 0), 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Project <span className="font-semibold text-[#533afd]">Milestones & Execution Control</span>
          </h1>
          <p className="text-xs text-[#64748d]">
            Monitor phase & sub-stage execution schedules, LD penalties, and time extension orders
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#e3e8ee] gap-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab("registry")}
          className={`pb-3 text-xs font-medium flex items-center gap-2 border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === "registry"
              ? "border-[#533afd] text-[#533afd] font-semibold"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Layers className="w-4 h-4" /> Phase & Sub-Stage Milestones Registry
        </button>

        <button
          onClick={() => setActiveTab("delay")}
          className={`pb-3 text-xs font-medium flex items-center gap-2 border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === "delay"
              ? "border-[#533afd] text-[#533afd] font-semibold"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <ShieldAlert className="w-4 h-4" /> LD (Liquidated Damages) & Time Extension (EOT)
        </button>
      </div>

      {/* TAB 1: MILESTONES & PHASE REGISTRY */}
      {activeTab === "registry" && (
        <div className="space-y-8">
          {/* Project Lifecycle Summary Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white border border-[#e3e8ee] p-3.5 rounded-xl flex items-center gap-3 shadow-xs">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 text-[#533afd] flex items-center justify-center shrink-0 border border-indigo-100">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
                  Overall Schedule
                </span>
                <span className="text-xs font-bold text-[#0d253d]">
                  {startStr} → {endStr}
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#e3e8ee] p-3.5 rounded-xl flex items-center gap-3 shadow-xs">
              <div className="w-9 h-9 rounded-lg bg-purple-50 text-[#533afd] flex items-center justify-center shrink-0 border border-purple-100">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
                  Total Lifecycle
                </span>
                <span className="text-xs font-bold text-[#0d253d]">
                  {totalLifecycleDays} Days Total
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#e3e8ee] p-3.5 rounded-xl flex items-center gap-3 shadow-xs">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
                  Completed Days
                </span>
                <span className="text-xs font-bold text-[#0d253d]">
                  {completedDays} Days ({completionPercentage}%)
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#e3e8ee] p-3.5 rounded-xl flex items-center gap-3 shadow-xs">
              <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
                <Flag className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
                  Time Remaining
                </span>
                <span className="text-xs font-bold text-[#0d253d]">
                  {remainingDays} Days Remaining
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#e3e8ee] p-3.5 rounded-xl flex items-center gap-3 shadow-xs">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
                  Additional EOT Buffer
                </span>
                <span className="text-xs font-bold text-blue-700">
                  +{totalEotDays || 0} Days
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#e3e8ee] p-3.5 rounded-xl flex items-center gap-3 shadow-xs">
              <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
                  Total LD Imposed
                </span>
                <span className="text-xs font-bold text-rose-700">
                  ₹{(totalLdAmount || 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* Projects & Phases Breakdown Section */}
          <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
          <span className="text-xs font-bold text-[#0d253d] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#533afd]" />
            Monitored Phases ({totalPhasesCount}) & Sub-Stages ({totalSubStagesCount}) Across Projects
          </span>
        </div>

        {projects.map((proj) => {
          const phases = proj.phases || [];
          return (
            <div key={proj.id} className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs space-y-3 p-5">
              <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#533afd]" />
                    {proj.title}
                  </h3>
                  <span className="text-[10px] text-[#64748d] font-mono">
                    Code: {proj.code} · LOA: {proj.loaNumber} · Contractor: {proj.contractorName}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-[#533afd] bg-[#533afd]/10 px-3 py-1 rounded-full border border-[#533afd]/20">
                    {phases.length} Phases Tracked
                  </span>
                </div>
              </div>

              {/* Phase & Sub-Stage Gantt Schedule */}
              {phases.length > 0 && (
                <div className="pt-2 pb-2">
                  <GanttChart
                    phases={phases}
                    additionalEotDays={totalEotDays}
                    totalLdAmount={totalLdAmount}
                  />
                </div>
              )}

              {phases.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64748d] italic">
                  No phases registered for this project yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {phases.map((phase) => {
                    const milestones = phase.milestones || [];
                    const completedCount = milestones.filter(
                      (m) => m.status === "COMPLETED" || m.status === "APPROVED"
                    ).length;
                    const isPhaseCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";
                    const progressPercent =
                      milestones.length > 0
                        ? Math.round((completedCount / milestones.length) * 100)
                        : isPhaseCompleted
                        ? 100
                        : 0;

                    const isPhaseVerified =
                      phase.gateApproved ||
                      (milestones.length > 0
                        ? milestones.every((m) => m.verifiedBySiteEng)
                        : isPhaseCompleted);

                    const plannedStartStr = phase.plannedStart
                      ? format(new Date(phase.plannedStart), "MMM dd, yyyy")
                      : "N/A";
                    const plannedEndStr = phase.plannedEnd
                      ? format(new Date(phase.plannedEnd), "MMM dd, yyyy")
                      : "N/A";

                    return (
                      <div
                        key={phase.id}
                        className="border border-[#e3e8ee] rounded-xl bg-[#f8fafc] overflow-hidden space-y-2 shadow-2xs"
                      >
                        {/* Phase Title Row with Verification & Status Badges */}
                        <div className="p-3.5 bg-[#f1f5f9] flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#e2e8f0]">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-lg bg-[#1c1e54] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                              #{phase.sequenceOrder}
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-bold text-[#0d253d]">{phase.title}</h4>
                                {phase.isGatePhase && (
                                  <span className="text-[8px] bg-amber-100 text-amber-900 font-extrabold px-1.5 py-0.2 rounded border border-amber-200">
                                    MANDATORY GATE
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-[#64748d] font-mono">
                                Planned: {plannedStartStr} → {plannedEndStr}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <div className="text-right">
                              <span className="text-[9px] text-[#64748d] uppercase font-bold block">
                                {milestones.length > 0 ? "Sub-Stages Rollup" : "Progress"}
                              </span>
                              <span className="text-xs font-mono font-bold text-[#0d253d]">
                                {milestones.length > 0
                                  ? `${completedCount}/${milestones.length} (${progressPercent}%)`
                                  : isPhaseCompleted
                                  ? "1/1 (100%)"
                                  : "0/1 (0%)"}
                              </span>
                            </div>

                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                isPhaseVerified
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}
                            >
                              {isPhaseVerified ? "Verified on Site" : "Pending Site Check"}
                            </span>

                            <PhaseStatusBadge status={phase.status} />
                          </div>
                        </div>

                        {/* Sub-stages Nested Table */}
                        {milestones.length > 0 && (
                          <div className="p-3 bg-white">
                            <div className="text-[10px] font-bold text-[#64748d] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                              <ChevronRight className="w-3.5 h-3.5 text-[#533afd]" /> Sub-Stages / Component Steps ({milestones.length})
                            </div>
                            <div className="border border-[#e3e8ee] rounded-lg overflow-hidden">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-[#f8fafc] text-[#64748d] font-semibold border-b border-[#e3e8ee]">
                                  <tr>
                                    <th className="p-2.5">Sub-Stage Title</th>
                                    <th className="p-2.5">Planned Target Date</th>
                                    <th className="p-2.5">Site Engineer Verification</th>
                                    <th className="p-2.5">Sub-Stage Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#e3e8ee]">
                                  {milestones.map((m) => (
                                    <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                                      <td className="p-2.5 font-medium text-[#0d253d]">
                                        {m.title}
                                        {m.isGateMilestone && (
                                          <span className="ml-2 text-[8px] bg-amber-100 text-amber-900 px-1.5 py-0.2 rounded font-bold border border-amber-200">
                                            GATE STEP
                                          </span>
                                        )}
                                      </td>
                                      <td className="p-2.5 font-mono text-[#0d253d]">
                                        {m.plannedDate ? format(new Date(m.plannedDate), "MMM dd, yyyy") : "N/A"}
                                      </td>
                                      <td className="p-2.5">
                                        <span
                                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            m.verifiedBySiteEng
                                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                              : "bg-amber-50 text-amber-700 border border-amber-200"
                                          }`}
                                        >
                                          {m.verifiedBySiteEng ? "Verified on Site" : "Pending Site Check"}
                                        </span>
                                      </td>
                                      <td className="p-2.5">
                                        <PhaseStatusBadge status={m.status} />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  )}

      {/* TAB 2: LD & TIME EXTENSION MANAGEMENT */}
      {activeTab === "delay" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e3e8ee] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <ShieldAlert className="w-4.5 h-4.5 text-[#533afd]" />
                Milestone LD (Liquidated Damages) & Time Extension (EOT) Management
              </h2>
              <p className="text-xs text-[#64748d]">
                Configure phase-level LD %, request/approve EOT buffers, and review contractor dispute justifications
              </p>
            </div>

            {projects.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#64748d]">Target Project:</span>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs font-bold text-[#0d253d] shadow-2xs"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.code})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {selectedProjectId && (
            <DelayAnalyticsPanel
              projectId={selectedProjectId}
              contractValue={projects.find((p) => p.id === selectedProjectId)?.contractValue || 0}
              userRole={userRole}
              onSuccess={refetch}
            />
          )}
        </div>
      )}
    </div>
  );
}
