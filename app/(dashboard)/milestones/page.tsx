"use client";

import { useState, useEffect } from "react";
import { useProjects } from "@/hooks/use-projects";
import { useSession } from "@/lib/auth-client";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";
import { DelayAnalyticsPanel } from "@/components/delay/delay-analytics-panel";
import { NodalAdminApprovalPanel } from "@/components/phases/nodal-admin-approval-panel";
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
  ChevronDown,
  ShieldAlert,
  Building2,
} from "lucide-react";
import { format, differenceInCalendarDays } from "date-fns";
import { Select } from "@/components/ui/select";

export default function MilestonesPage() {
  const { data: projects = [], isLoading, refetch } = useProjects();
  const { data: session } = useSession();
  const userRole = (session?.user as any)?.role || "NODAL_OFFICER";

  const [activeTab, setActiveTab] = useState<"registry" | "delay">("registry");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [openLdAccordions, setOpenLdAccordions] = useState<Record<string, boolean>>({});

  const toggleLdAccordion = (phaseId: string) => {
    setOpenLdAccordions((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects]);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#0077b6] animate-spin" />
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

  const projectWideEotDays = allUniqueDelayRecords.reduce(
    (sum, r) => (r.scope === "ENTIRE_PROJECT" || !r.phaseId ? sum + (r.extensionDaysGranted || 0) : sum),
    0
  );

  const phaseWiseEotDays = allUniqueDelayRecords.reduce(
    (sum, r) => (r.scope === "SPECIFIC_PHASE" || Boolean(r.phaseId) ? sum + (r.extensionDaysGranted || 0) : sum),
    0
  );

  const totalEotDays = projectWideEotDays + phaseWiseEotDays;

  // Helper to calculate total LD for a single phase (combines manual and dynamic overdue LD)
  const calculatePhaseLd = (
    phase: any,
    proj: any,
    phaseDelayRecords: any[],
    phaseEotDays: number
  ): number => {
    const isPhaseCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";
    const manualLdRecords = phaseDelayRecords.filter(
      (r: any) =>
        (r.ldApplied || r.requestStatus === "APPROVED_WITH_LD") &&
        r.requestStatus !== "WAIVED" &&
        r.requestStatus !== "REJECTED" &&
        ((r.ldAmount || 0) > 0 || (r.ldPercentage || 0) > 0)
    );
    const manualLdTotal = manualLdRecords.reduce((sum: number, r: any) => sum + (r.ldAmount || 0), 0);

    const activePhaseLdRecord = manualLdRecords[0];
    const isLdExplicitlyDisabled = phase.customLdPercentage === 0;

    const ldRatePct = isLdExplicitlyDisabled
      ? 0
      : typeof phase.customLdPercentage === "number" && phase.customLdPercentage > 0
      ? phase.customLdPercentage
      : activePhaseLdRecord?.ldPercentage ?? 0.5;

    const basisKey = phase.ldCalculationBasis || activePhaseLdRecord?.ldCalculationBasis || "TOTAL_CONTRACT_VALUE";
    const isPhaseBasis = basisKey === "PHASE_VALUE" || basisKey === "MILESTONE_VALUE";

    const projContractVal = proj.contractValue || 0;
    const calculatedPhaseVal =
      phase.phaseValue ||
      activePhaseLdRecord?.phaseValue ||
      (phase.milestones ? phase.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0) : 0);
    const baseAmount = isPhaseBasis && calculatedPhaseVal > 0 ? calculatedPhaseVal : projContractVal;
    const perDayRate = baseAmount > 0 && ldRatePct > 0 ? (baseAmount * (ldRatePct / 100)) / 7 : 0;

    const today = new Date();
    const adjustedPlannedEnd = phase.plannedEnd
      ? new Date(new Date(phase.plannedEnd).getTime() + phaseEotDays * 86400000)
      : null;
    const isOverdue = !isPhaseCompleted && adjustedPlannedEnd && today.getTime() > adjustedPlannedEnd.getTime();
    const autoOverdueDays =
      isOverdue && adjustedPlannedEnd
        ? Math.ceil((today.getTime() - adjustedPlannedEnd.getTime()) / (1000 * 60 * 60 * 24))
        : 0;

    const autoOverdueLdAmount = isOverdue && ldRatePct > 0 ? Math.round(autoOverdueDays * perDayRate) : 0;
    return manualLdTotal > 0 ? manualLdTotal : autoOverdueLdAmount;
  };

  // Compute total LD across all projects (both phase-level LDs including auto-overdue and project-wide manual LDs)
  const totalLdAmount = (() => {
    let sum = 0;
    projects.forEach((proj) => {
      (proj.phases || []).forEach((phase: any) => {
        const thisPhaseDelayRecords = allUniqueDelayRecords.filter(
          (r: any) => r.phaseId === phase.id || r.phase?.id === phase.id
        );
        const thisPhaseEotDays = thisPhaseDelayRecords.reduce(
          (s: number, r: any) => s + (r.extensionDaysGranted || 0),
          0
        );
        sum += calculatePhaseLd(phase, proj, thisPhaseDelayRecords, thisPhaseEotDays);
      });

      // Project-wide manual LDs (records without a specific phaseId)
      const projDelayRecords = allUniqueDelayRecords.filter(
        (r: any) =>
          (r.projectId === proj.id || !r.phaseId) &&
          !r.phaseId &&
          r.ldApplied &&
          r.requestStatus !== "WAIVED" &&
          r.requestStatus !== "REJECTED"
      );
      projDelayRecords.forEach((r: any) => {
        sum += r.ldAmount || 0;
      });
    });
    return sum;
  })();

  const hasTimestamps = allTimestamps.length > 0;
  const minStart = hasTimestamps ? Math.min(...allTimestamps) : null;
  const rawMaxEnd = hasTimestamps ? Math.max(...allTimestamps) : null;

  // Apply project-wide extension days to project end date for card metrics (without changing phase dates in DB)
  const adjustedMaxEnd = rawMaxEnd !== null ? rawMaxEnd + projectWideEotDays * 24 * 60 * 60 * 1000 : null;
  const startStr = minStart !== null ? format(new Date(minStart), "MMM dd, yyyy") : "N/A";
  const endStr = adjustedMaxEnd !== null ? format(new Date(adjustedMaxEnd), "MMM dd, yyyy") : "N/A";

  const totalLifecycleDays =
    adjustedMaxEnd !== null && minStart !== null && adjustedMaxEnd > minStart
      ? Math.max(0, differenceInCalendarDays(new Date(adjustedMaxEnd), new Date(minStart)))
      : 0;

  const today = new Date();
  const remainingDays =
    adjustedMaxEnd !== null && adjustedMaxEnd > today.getTime()
      ? Math.max(0, differenceInCalendarDays(new Date(adjustedMaxEnd), today))
      : 0;

  const totalPhasesCount = projects.reduce((sum, p) => sum + (p.phases?.length || 0), 0);
  const totalSubStagesCount = projects.reduce(
    (sum, p) => sum + (p.phases || []).reduce((sSum, ph) => sSum + (ph.milestones?.length || 0), 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-xs shrink-0">
            <Flag className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              WBS Execution & Milestone Monitoring
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Monitor phase lifecycle progress, granular sub-stage steps, site verification statuses, and liquidated damages
            </p>
          </div>
        </div>

        {/* Top Navigation Tabs */}
        <div className="flex items-center gap-1.5 bg-white border border-slate-200/80 p-1.5 rounded-xl shadow-xs">
          <button
            onClick={() => setActiveTab("registry")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "registry"
                ? "bg-[#0077b6] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
          >
            Phase Progress ({totalPhasesCount})
          </button>
          <button
            onClick={() => setActiveTab("delay")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "delay"
                ? "bg-[#0077b6] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
          >
            LD & Time Extension (EOT)
          </button>
        </div>
      </div>

      {/* TAB 1: MILESTONES & PHASE REGISTRY */}
      {activeTab === "registry" && (
        <div className="space-y-8">
          {/* Project Lifecycle Summary Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div className="bg-white border border-slate-200/80 p-4 rounded-2xl flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center shrink-0 border border-sky-100">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                  Overall Schedule
                </span>
                <span className="text-xs font-bold text-slate-900">
                  {hasTimestamps ? `${startStr} → ${endStr}` : "N/A"}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/80 p-4 rounded-2xl flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                  Total Lifecycle
                </span>
                <span className="text-xs font-bold text-slate-900">
                  {hasTimestamps ? `${totalLifecycleDays} Days Total` : "N/A"}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/80 p-4 rounded-2xl flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                  Time Remaining
                </span>
                <span className="text-xs font-bold text-slate-900">
                  {hasTimestamps ? `${remainingDays} Days Remaining` : "N/A"}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/80 p-4 rounded-2xl flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                  Additional EOT Buffer
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-purple-700 font-mono">
                    +{totalEotDays || 0} Days Total
                  </span>
                  <span className="text-[9px] text-slate-400 font-mono">
                    Proj: +{projectWideEotDays}d · Phase: +{phaseWiseEotDays}d
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200/80 p-4 rounded-2xl flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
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
        <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
          <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0077b6]" />
            Monitored Phases ({totalPhasesCount}) & Sub-Stages ({totalSubStagesCount}) Across Projects
          </span>
        </div>

        {projects.map((proj) => {
          const phases = proj.phases || [];
          return (
            <div key={proj.id} className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs space-y-4 p-5">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#0077b6]" />
                    {proj.title}
                  </h3>
                  <span className="text-[10px] text-slate-500 font-mono">
                    Code: {proj.code} · LOA: {proj.loaNumber} · Contractor: {proj.contractorName}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-[#0077b6] bg-sky-50 px-3 py-1 rounded-full border border-sky-200">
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

              {/* ============================================================ */}
              {/* PROJECT-LEVEL LD BREAKDOWN (scope = ENTIRE_PROJECT records)   */}
              {/* ============================================================ */}
              {(() => {
                const projLdRecords = allUniqueDelayRecords.filter(
                  (r: any) =>
                    r.projectId === proj.id &&
                    r.scope === "ENTIRE_PROJECT" &&
                    (r.ldApplied || r.requestStatus === "APPROVED_WITH_LD") &&
                    r.requestStatus !== "WAIVED" &&
                    r.requestStatus !== "REJECTED" &&
                    (r.ldAmount || 0) > 0
                );
                if (projLdRecords.length === 0) return null;

                const totalProjLd = projLdRecords.reduce((s: number, r: any) => s + (r.ldAmount || 0), 0);
                const isExpanded = Boolean(openLdAccordions[`proj-${proj.id}`]);

                return (
                  <div className="mx-1 mb-1 border border-violet-200 bg-violet-50/40 rounded-xl overflow-hidden shadow-2xs font-sans">
                    {/* Header */}
                    <div
                      onClick={() => toggleLdAccordion(`proj-${proj.id}`)}
                      className="p-2.5 bg-violet-100/60 hover:bg-violet-100 flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-violet-700 shrink-0" />
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-violet-950">
                            🌐 Entire Project — Liquidated Damages Breakdown
                          </span>
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-violet-200 text-violet-900 border border-violet-300">
                            {projLdRecords.length} Order(s)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="text-[9px] uppercase font-bold text-violet-700 block">Total Project LD</span>
                          <span className="text-xs font-mono font-extrabold text-violet-900 bg-violet-200/80 px-2 py-0.5 rounded border border-violet-300">
                            ₹{totalProjLd.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <button type="button" className="p-1 rounded-lg text-violet-700 hover:bg-violet-200/60 transition-colors">
                          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Body */}
                    {isExpanded && (
                      <div className="p-3 bg-white border-t border-violet-200 space-y-2.5">
                        <div className="flex items-center justify-between text-[10px] font-bold text-violet-900 uppercase tracking-wider pb-1 border-b border-violet-100">
                          <span>All Project-Level Imposed LD Orders ({projLdRecords.length})</span>
                          <span>Cumulative Project LD: ₹{totalProjLd.toLocaleString("en-IN")}</span>
                        </div>
                        <div className="space-y-2">
                          {projLdRecords.map((rec: any, index: number) => {
                            const isInstant = rec.classification === "INSTANT_FLAT_LD_PENALTY";
                            const isPending = !isInstant && rec.ldApplied;
                            return (
                              <div
                                key={`proj-ld-${rec.id || index}`}
                                className={`p-2.5 border rounded-lg text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                  isInstant
                                    ? "bg-green-50/70 border-green-300"
                                    : "bg-amber-50/70 border-amber-300"
                                }`}
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[10px] font-bold bg-violet-600 text-white px-1.5 py-0.5 rounded font-mono">
                                      Order #{index + 1}
                                    </span>
                                    {isInstant ? (
                                      <span className="text-[10px] font-extrabold bg-green-600 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                                        ⚡ ACTIVE — IMPOSED NOW
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-extrabold bg-amber-500 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                                        ⏳ PENDING — Awaits Project Deadline
                                      </span>
                                    )}
                                    <span className="font-bold text-[#0d253d]">
                                      {rec.createdAt ? format(new Date(rec.createdAt), "MMM dd, yyyy") : "Official Order"}
                                    </span>
                                    <span className="text-[10px] text-slate-500 font-mono">(Entire Project)</span>
                                  </div>
                                  <p className="text-[11px] text-slate-600 italic">
                                    &ldquo;{rec.reason || "Formal LD Imposition Order"}&rdquo;
                                  </p>
                                  <div className="text-[10px] text-slate-500 font-mono">
                                    Basis: Total Contract Value (₹{(proj.contractValue || 0).toLocaleString("en-IN")}) @ {rec.ldPercentage || 0}%/wk
                                  </div>
                                  <div className={`text-[10px] font-semibold px-2 py-1 rounded mt-0.5 ${
                                    isInstant ? "text-green-800 bg-green-100" : "text-amber-800 bg-amber-100"
                                  }`}>
                                    {isInstant
                                      ? "✅ This penalty was imposed immediately upon issuance — recovered from next payment disbursement."
                                      : "📅 This penalty will activate & be deducted only after the overall project completion deadline lapses."}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="text-[9px] text-slate-500 uppercase font-bold block">Imposed Penalty</span>
                                  <span className={`text-xs font-mono font-extrabold px-2 py-0.5 rounded border ${
                                    isInstant
                                      ? "text-green-800 bg-green-100 border-green-400"
                                      : "text-rose-700 bg-rose-100 border-rose-300"
                                  }`}>
                                    ₹{(rec.ldAmount || 0).toLocaleString("en-IN")}
                                  </span>
                                  {isPending && (
                                    <span className="text-[9px] text-amber-700 font-bold block mt-0.5">Pending Recovery</span>
                                  )}
                                  {isInstant && (
                                    <span className="text-[9px] text-green-700 font-bold block mt-0.5">Recovered</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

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
                      milestones.length > 0
                        ? milestones.every((m) => m.verifiedBySiteEng)
                        : Boolean(phase.remarks?.includes("PASSED"));

                    const plannedStartStr = phase.plannedStart
                      ? format(new Date(phase.plannedStart), "MMM dd, yyyy")
                      : "N/A";
                    const plannedEndStr = phase.plannedEnd
                      ? format(new Date(phase.plannedEnd), "MMM dd, yyyy")
                      : "N/A";

                    const thisPhaseDelayRecords = allUniqueDelayRecords.filter(
                      (r: any) => r.phaseId === phase.id || r.phase?.id === phase.id
                    );

                    const thisPhaseEotDays = thisPhaseDelayRecords.reduce(
                      (sum: number, r: any) => sum + (r.extensionDaysGranted || 0),
                      0
                    );

                    // Manual Imposed LD records for this specific phase
                    const manualLdRecords = thisPhaseDelayRecords.filter(
                      (r: any) =>
                        (r.ldApplied || r.requestStatus === "APPROVED_WITH_LD") &&
                        r.requestStatus !== "WAIVED" &&
                        r.requestStatus !== "REJECTED" &&
                        ((r.ldAmount || 0) > 0 || (r.ldPercentage || 0) > 0)
                    );
                    const manualLdTotal = manualLdRecords.reduce((sum: number, r: any) => sum + (r.ldAmount || 0), 0);

                    // Automatic Overdue Contractor Delay LD calculation
                    const activePhaseLdRecord = manualLdRecords[0];
                    const isLdExplicitlyDisabled = phase.customLdPercentage === 0;

                    const ldRatePct = isLdExplicitlyDisabled
                      ? 0
                      : typeof phase.customLdPercentage === "number" && phase.customLdPercentage > 0
                      ? phase.customLdPercentage
                      : activePhaseLdRecord?.ldPercentage ?? 0.5;

                    const basisKey = phase.ldCalculationBasis || activePhaseLdRecord?.ldCalculationBasis || "TOTAL_CONTRACT_VALUE";
                    const isPhaseBasis = basisKey === "PHASE_VALUE" || basisKey === "MILESTONE_VALUE";
                    const basisStr = isPhaseBasis ? "Phase Milestone Allocation" : "Total Contract Value";

                    const projContractVal = proj.contractValue || 0;
                    const calculatedPhaseVal = phase.phaseValue || activePhaseLdRecord?.phaseValue || (phase.milestones ? phase.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0) : 0);
                    const baseAmount = isPhaseBasis && calculatedPhaseVal > 0 ? calculatedPhaseVal : projContractVal;
                    const perDayRate = baseAmount > 0 && ldRatePct > 0 ? (baseAmount * (ldRatePct / 100)) / 7 : 0;

                    // Calculate overdue days if phase is uncompleted and past plannedEnd + EOT
                    const today = new Date();
                    const adjustedPlannedEnd = phase.plannedEnd
                      ? new Date(new Date(phase.plannedEnd).getTime() + thisPhaseEotDays * 86400000)
                      : null;
                    const isOverdue = !isPhaseCompleted && adjustedPlannedEnd && today.getTime() > adjustedPlannedEnd.getTime();
                    const autoOverdueDays = isOverdue && adjustedPlannedEnd
                      ? Math.ceil((today.getTime() - adjustedPlannedEnd.getTime()) / (1000 * 60 * 60 * 24))
                      : 0;

                    const autoOverdueLdAmount = isOverdue && ldRatePct > 0 ? Math.round(autoOverdueDays * perDayRate) : 0;
                    const totalPhaseLdAmount = calculatePhaseLd(phase, proj, thisPhaseDelayRecords, thisPhaseEotDays);

                    return (
                      <div
                        key={phase.id}
                        className="border border-[#e3e8ee] rounded-xl bg-[#f8fafc] overflow-hidden space-y-2 shadow-2xs"
                      >
                        {/* Phase Title Row with Verification & Status Badges */}
                        <div className="p-3.5 bg-[#f1f5f9] flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#e2e8f0]">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-lg bg-[#06281e] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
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
                                {calculatedPhaseVal > 0 && (
                                  <span className="ml-2 text-[10px] font-bold text-slate-700 bg-slate-200/70 border border-slate-300 px-1.5 py-0.2 rounded font-mono">
                                    Cost: ₹{calculatedPhaseVal.toLocaleString("en-IN")}
                                  </span>
                                )}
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

                            {thisPhaseEotDays !== 0 && (
                              <span
                                className={`text-[10px] font-bold font-mono px-2.5 py-0.5 rounded-full border ${
                                  thisPhaseEotDays > 0
                                    ? "bg-blue-100 text-blue-800 border-blue-200"
                                    : "bg-emerald-100 text-emerald-800 border-emerald-200"
                                }`}
                              >
                                {thisPhaseEotDays > 0 ? `+${thisPhaseEotDays}` : `${thisPhaseEotDays}`} Days EOT
                              </span>
                            )}

                            {totalPhaseLdAmount > 0 && (
                              <span className="text-[10px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1 shadow-2xs">
                                <ShieldAlert className="w-3 h-3 text-rose-600 shrink-0" />
                                Imposed LD: ₹{totalPhaseLdAmount.toLocaleString("en-IN")}
                              </span>
                            )}

                            <PhaseStatusBadge status={phase.status} />
                          </div>
                        </div>

                        {/* Phase Liquidated Damages (LD) Expandable Accordion */}
                        {(() => {
                          const isExpanded = Boolean(openLdAccordions[phase.id]);
                          const hasLdActivity = manualLdRecords.length > 0 || autoOverdueLdAmount > 0;

                          if (ldRatePct === 0 && !hasLdActivity) return null;

                          return (
                            <div className="mx-3.5 my-2 border border-rose-200 bg-rose-50/40 rounded-xl overflow-hidden shadow-2xs font-sans">
                              {/* Accordion Header Bar */}
                              <div
                                onClick={() => toggleLdAccordion(phase.id)}
                                className="p-2.5 bg-rose-100/60 hover:bg-rose-100 flex items-center justify-between cursor-pointer transition-colors"
                              >
                                <div className="flex items-center gap-2">
                                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-bold text-rose-950">
                                        Phase #{phase.sequenceOrder} Liquidated Damages (LD) Breakdown
                                      </span>
                                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-rose-200 text-rose-900 border border-rose-300">
                                        {manualLdRecords.length > 0
                                          ? `${manualLdRecords.length} Imposed Order(s)`
                                          : autoOverdueLdAmount > 0
                                          ? `Overdue (${autoOverdueDays}d)`
                                          : "Policy Active"}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3">
                                  <div className="text-right">
                                    <span className="text-[9px] uppercase font-bold text-rose-700 block">Total Phase LD</span>
                                    <span className="text-xs font-mono font-extrabold text-rose-900 bg-rose-200/80 px-2 py-0.5 rounded border border-rose-300">
                                      ₹{totalPhaseLdAmount.toLocaleString("en-IN")}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    className="p-1 rounded-lg text-rose-700 hover:bg-rose-200/60 transition-colors"
                                  >
                                    {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                  </button>
                                </div>
                              </div>

                              {/* Accordion Body (Expanded - Imposed Orders List) */}
                              {isExpanded && (
                                <div className="p-3 bg-white border-t border-rose-200 space-y-2.5">
                                  <div className="flex items-center justify-between text-[10px] font-bold text-rose-900 uppercase tracking-wider pb-1 border-b border-rose-100">
                                    <span>All Imposed LD Orders ({manualLdRecords.length})</span>
                                    <span>Cumulative Phase LD: ₹{totalPhaseLdAmount.toLocaleString("en-IN")}</span>
                                  </div>

                                  {manualLdRecords.length > 0 ? (
                                    <div className="space-y-2">
                                      {manualLdRecords.map((rec: any, index: number) => {
                                        const isInstant = rec.classification === "INSTANT_FLAT_LD_PENALTY";
                                        const isPending = !isInstant && rec.ldApplied && (rec.classification === "JKSPDC_EXTENSION_WITH_LD" || rec.classification === "CONTRACTOR_DELAY_LD_IMPOSED");
                                        return (
                                        <div
                                          key={`phase-ld-rec-${rec.id || "no-id"}-${index}`}
                                          className={`p-2.5 border rounded-lg text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                            isInstant
                                              ? "bg-green-50/70 border-green-300"
                                              : isPending
                                              ? "bg-amber-50/70 border-amber-300"
                                              : "bg-rose-50/60 border-rose-200"
                                          }`}
                                        >
                                          <div className="space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <span className="text-[10px] font-bold bg-rose-600 text-white px-1.5 py-0.5 rounded font-mono">
                                                Order #{index + 1}
                                              </span>
                                              {/* STATUS BADGE — most important visual signal */}
                                              {isInstant ? (
                                                <span className="text-[10px] font-extrabold bg-green-600 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                                                  ⚡ ACTIVE — IMPOSED NOW
                                                </span>
                                              ) : isPending ? (
                                                <span className="text-[10px] font-extrabold bg-amber-500 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                                                  ⏳ PENDING — Awaits Deadline
                                                </span>
                                              ) : null}
                                              <span className="font-bold text-[#0d253d]">
                                                {rec.createdAt ? format(new Date(rec.createdAt), "MMM dd, yyyy") : "Official Order"}
                                              </span>
                                              <span className="text-[10px] text-slate-500 font-mono">
                                                ({rec.scope === "ENTIRE_PROJECT" ? "Project Scope" : `Phase #${phase.sequenceOrder}`})
                                              </span>
                                            </div>
                                            <p className="text-[11px] text-slate-600 italic">
                                              &ldquo;{rec.reason || "Formal LD Imposition Order"}&rdquo;
                                            </p>
                                            <div className="text-[10px] text-slate-500 font-mono">
                                              Basis: {rec.ldCalculationBasis === "PHASE_VALUE" ? `Phase Value (₹${(rec.phaseValue || baseAmount).toLocaleString("en-IN")})` : `Contract Value (₹${(proj.contractValue || baseAmount).toLocaleString("en-IN")})`} @ {rec.ldPercentage || ldRatePct}%/wk
                                            </div>
                                            {/* TRIGGER CONDITION EXPLAINER */}
                                            <div className={`text-[10px] font-semibold px-2 py-1 rounded mt-0.5 ${
                                              isInstant
                                                ? "text-green-800 bg-green-100"
                                                : "text-amber-800 bg-amber-100"
                                            }`}>
                                              {isInstant
                                                ? "✅ This penalty was imposed immediately upon issuance — no deadline wait required."
                                                : rec.scope === "ENTIRE_PROJECT"
                                                ? "📅 This penalty will activate & be deducted only after the overall project completion deadline lapses."
                                                : `📌 This penalty will activate & be deducted only after Phase #${phase.sequenceOrder} deadline lapses.`}
                                            </div>
                                          </div>

                                          <div className="text-right shrink-0">
                                            <span className="text-[9px] text-slate-500 uppercase font-bold block">Imposed Penalty</span>
                                            <span className={`text-xs font-mono font-extrabold px-2 py-0.5 rounded border ${
                                              isInstant
                                                ? "text-green-800 bg-green-100 border-green-400"
                                                : "text-rose-700 bg-rose-100 border-rose-300"
                                            }`}>
                                              ₹{(rec.ldAmount || 0).toLocaleString("en-IN")}
                                            </span>
                                            {isPending && (
                                              <span className="text-[9px] text-amber-700 font-bold block mt-0.5">Pending Recovery</span>
                                            )}
                                            {isInstant && (
                                              <span className="text-[9px] text-green-700 font-bold block mt-0.5">Recovered</span>
                                            )}
                                          </div>
                                        </div>
                                        );
                                      })}
                                    </div>
                                  ) : autoOverdueLdAmount > 0 ? (
                                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs flex items-center justify-between gap-2">
                                      <div>
                                        <span className="text-[10px] font-bold bg-amber-600 text-white px-1.5 py-0.2 rounded font-mono">
                                          AUTOMATIC SYSTEM CALCULATION
                                        </span>
                                        <p className="text-[11px] text-amber-900 font-semibold mt-1">
                                          Contractor Delay Overdue: {autoOverdueDays} day(s) past completion date
                                        </p>
                                        <p className="text-[10px] text-amber-800 font-mono">
                                          Calculated @ {ldRatePct}%/wk (₹{Math.round(perDayRate)}/day) on {basisStr}
                                        </p>
                                      </div>
                                      <span className="text-xs font-mono font-extrabold text-rose-700 bg-rose-100 px-2.5 py-1 rounded border border-rose-300 shrink-0">
                                        ₹{autoOverdueLdAmount.toLocaleString("en-IN")}
                                      </span>
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-slate-500 italic">
                                      No individual LD orders imposed yet. Rate configured at {ldRatePct}%/week.
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Sub-stages Nested Table */}
                        {milestones.length > 0 && (
                          <div className="p-3 bg-white">
                            <div className="text-[10px] font-bold text-[#64748d] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                              <ChevronRight className="w-3.5 h-3.5 text-emerald-700" /> Sub-Stages / Component Steps ({milestones.length})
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
                                        {(() => {
                                          const isVerified = m.verifiedBySiteEng || m.status === "APPROVED";
                                          return (
                                            <span
                                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                isVerified
                                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                                              }`}
                                            >
                                              {isVerified ? "Verified on Site" : "Pending Site Check"}
                                            </span>
                                          );
                                        })()}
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

      {/* Nodal Officer & System Admin Execution Sign-Off & Approval Panel */}
      {(userRole === "NODAL_OFFICER" || userRole === "ADMIN") && selectedProjectId && (
        <div className="pt-4">
          <NodalAdminApprovalPanel
            projectId={selectedProjectId}
            phases={projects.find((p) => p.id === selectedProjectId)?.phases || []}
            userRole={userRole}
            onSuccess={refetch}
          />
        </div>
      )}
    </div>
  )}

      {/* TAB 2: LD & TIME EXTENSION MANAGEMENT */}
      {activeTab === "delay" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e3e8ee] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <ShieldAlert className="w-4.5 h-4.5 text-emerald-700" />
                Milestone LD (Liquidated Damages) & Time Extension (EOT) Management
              </h2>
              <p className="text-xs text-[#64748d]">
                Configure phase-level LD %, request/approve EOT buffers, and review contractor dispute justifications
              </p>
            </div>

            {projects.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#64748d] shrink-0">Target Project:</span>
                <Select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-auto min-w-[220px]"
                  triggerClassName="bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs font-bold text-[#0d253d] shadow-2xs"
                  dropdownClassName="min-w-[240px]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.code})
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          {selectedProjectId && (
            <DelayAnalyticsPanel
              projectId={selectedProjectId}
              initialPhases={projects.find((p) => p.id === selectedProjectId)?.phases}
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
