"use client";

import { useState } from "react";
import { PhaseDTO } from "@/types";
import { format, differenceInCalendarDays } from "date-fns";
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Flag,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronRight,
  CheckSquare,
} from "lucide-react";

interface GanttChartProps {
  phases: PhaseDTO[];
  additionalEotDays?: number;
  totalLdAmount?: number;
}

export function GanttChart({ phases, additionalEotDays = 0, totalLdAmount = 0 }: GanttChartProps) {
  const [hoveredPhaseId, setHoveredPhaseId] = useState<string | null>(null);
  const [expandedPhaseIds, setExpandedPhaseIds] = useState<Record<string, boolean>>(() => {
    // Default expand all phases that have sub-stage steps
    const initial: Record<string, boolean> = {};
    (phases || []).forEach((p) => {
      if (p.milestones && p.milestones.length > 0) {
        initial[p.id] = true;
      }
    });
    return initial;
  });

  const toggleExpand = (phaseId: string) => {
    setExpandedPhaseIds((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  if (!phases || phases.length === 0) {
    return (
      <div className="p-8 text-center bg-[#f6f9fc] border border-dashed border-[#e3e8ee] rounded-xl text-xs text-[#64748d]">
        No phase schedule data available for Gantt chart generation.
      </div>
    );
  }

  // Sort phases by sequence order
  const sortedPhases = [...phases].sort(
    (a, b) => (a.sequenceOrder || 0) - (b.sequenceOrder || 0)
  );

  // Calculate phase durations & status metrics
  const phaseMetrics = sortedPhases.map((phase) => {
    const hasStart = Boolean(phase.plannedStart);
    const hasEnd = Boolean(phase.plannedEnd);
    const startDate = hasStart ? new Date(phase.plannedStart!) : null;
    const endDate = hasEnd ? new Date(phase.plannedEnd!) : null;

    let durationDays = 0;
    if (startDate && endDate) {
      durationDays = Math.max(
        0,
        differenceInCalendarDays(endDate, startDate)
      );
    }

    const isCompleted =
      phase.status === "COMPLETED" || phase.status === "APPROVED";
    const isCritical =
      phase.pathOverride === "CRITICAL" ||
      (!phase.pathOverride && durationDays > 0);
    const isNonCritical = phase.pathOverride === "NON_CRITICAL";

    const milestones = phase.milestones || [];
    const completedMilestonesCount = milestones.filter(
      (m) => m.status === "COMPLETED" || m.status === "APPROVED"
    ).length;

    return {
      phase,
      startDate,
      endDate,
      durationDays,
      hasStart,
      hasEnd,
      isCompleted,
      isCritical: isCritical && !isNonCritical,
      milestones,
      completedMilestonesCount,
    };
  });

  // Extract min and max dates across all phases & sub-stages for timeline axis
  const allTimestamps: number[] = [];
  const delayMap = new Map<string, any>();
  phaseMetrics.forEach((p) => {
    if (p.startDate) allTimestamps.push(p.startDate.getTime());
    if (p.endDate) allTimestamps.push(p.endDate.getTime());
    p.milestones.forEach((m) => {
      if (m.plannedDate) allTimestamps.push(new Date(m.plannedDate).getTime());
    });
    ((p as any).delayAnalytics || []).forEach((r: any) => {
      if (r.id) delayMap.set(r.id, r);
    });
  });

  const projectWideEotDays = Array.from(delayMap.values()).reduce(
    (sum, r) => (r.scope === "ENTIRE_PROJECT" || !r.phaseId ? sum + (r.extensionDaysGranted || 0) : sum),
    0
  );
  const effectiveProjectEot = projectWideEotDays;

  const hasTimestamps = allTimestamps.length > 0;
  const minStartMs = hasTimestamps ? Math.min(...allTimestamps) : Date.now();
  const rawMaxEndMs = hasTimestamps ? Math.max(...allTimestamps) : minStartMs;
  const maxEndMs = rawMaxEndMs + effectiveProjectEot * 24 * 60 * 60 * 1000;

  // Calculate project overall lifecycle metrics
  const totalLifecycleDays =
    hasTimestamps && maxEndMs > minStartMs
      ? Math.max(0, differenceInCalendarDays(new Date(maxEndMs), new Date(minStartMs)))
      : phaseMetrics.reduce((sum, p) => sum + p.durationDays, 0);

  const todayMs = Date.now();
  const remainingDays =
    hasTimestamps && maxEndMs > todayMs
      ? Math.max(0, differenceInCalendarDays(new Date(maxEndMs), new Date(todayMs)))
      : 0;
  const completedDays = phaseMetrics.reduce(
    (sum, p) => (p.isCompleted ? sum + p.durationDays : sum),
    0
  );
  const completionPercentage =
    totalLifecycleDays > 0
      ? Math.round((completedDays / totalLifecycleDays) * 100)
      : 0;

  let minStart = hasTimestamps ? minStartMs : Date.now();
  let maxEnd = maxEndMs;

  if (hasTimestamps && minStart === maxEnd) {
    maxEnd = minStart + 7 * 24 * 60 * 60 * 1000;
  }
  const rangeMs = Math.max(maxEnd - minStart, 1);

  const startStr = hasTimestamps ? format(new Date(minStart), "MMM dd, yyyy") : "N/A";
  const endStr = hasTimestamps ? format(new Date(maxEnd), "MMM dd, yyyy") : "N/A";


  return (
    <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
      {/* Header & Legend */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e3e8ee] pb-4">
        <div>
          <h3 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#047857]" />
            Phase & Sub-Stage Gantt Schedule
          </h3>
          <p className="text-xs text-[#64748d]">
            Proportional timing timeline showing relative phase durations, sequence overlaps & sub-stages
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold shrink-0 flex-wrap bg-[#f8fafc] px-3.5 py-2 rounded-xl border border-[#e2e8f0]">
          <div className="flex items-center gap-1.5" title="Critical Path Phase Bar">
            <span className="w-3 h-3 rounded-md bg-[#ea2261] shadow-2xs" />
            <span className="text-[#0d253d] text-[11px]">Critical Path</span>
          </div>
          <div className="flex items-center gap-1.5" title="Non-Critical Phase Bar">
            <span className="w-3 h-3 rounded-md bg-[#047857] shadow-2xs" />
            <span className="text-[#0d253d] text-[11px]">Non-Critical</span>
          </div>
          <div className="flex items-center gap-1.5" title="Completed Phase Bar">
            <span className="w-3 h-3 rounded-md bg-emerald-500 shadow-2xs" />
            <span className="text-[#0d253d] text-[11px]">Completed</span>
          </div>
          <div className="flex items-center gap-1.5" title="Sub-Stage Step Marker">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-2xs" />
            <span className="text-[#0d253d] text-[11px]">Sub-Stage Step</span>
          </div>
        </div>
      </div>

      {/* STACKED GANTT CHART TABLE & TIMELINE VIEW */}
      <div className="border border-[#e3e8ee] rounded-xl shadow-2xs overflow-hidden lg:overflow-visible">
        <div className="overflow-x-auto overflow-y-hidden lg:overflow-visible">
          <div className="w-full min-w-[640px] lg:min-w-0 flex flex-col">
            {/* Table Header: Phase Info Left + Timeline Header Right (No Day Columns) */}
            <div className="flex border-b border-[#e3e8ee] bg-[#f8fafc] text-xs font-bold text-[#0d253d] select-none">
              {/* Left Column Headers */}
              <div className="w-[280px] sm:w-[300px] lg:w-[320px] shrink-0 p-3.5 flex items-center gap-3 border-r border-[#e3e8ee]">
                <span className="w-7 text-center text-[#64748d] font-mono text-[11px]">#</span>
                <span className="flex-1 truncate">Phase / Sub-Stage Title</span>
                <span className="w-16 sm:w-20 text-center">Duration</span>
              </div>

              {/* Right Schedule Header (Date columns removed, clean project timeline span) */}
              <div className="flex-1 min-w-0 py-3 px-3 sm:px-4 flex items-center justify-between text-xs font-bold text-[#0d253d]">
                <span className="flex items-center gap-2">
                  <span>Visual Schedule Timeline</span>
                  <span className="text-[10px] font-normal text-slate-500 font-sans">
                    (Relative Duration & Sequence Overlap)
                  </span>
                </span>
                <span className="text-[11px] font-normal text-[#64748d] font-mono">
                  {startStr} → {endStr}
                </span>
              </div>
            </div>

            {/* Stacked Rows for Each Phase */}
            <div className="divide-y divide-[#e3e8ee] relative bg-white">
              {phaseMetrics.map((item, idx) => {
                const {
                  phase,
                  startDate,
                  endDate,
                  durationDays,
                  isCompleted,
                  isCritical,
                  milestones,
                  completedMilestonesCount,
                } = item;

                const isHovered = hoveredPhaseId === phase.id;
                const isExpanded = Boolean(expandedPhaseIds[phase.id]);
                const isTopRow = idx === 0;
                const isZeroDuration = durationDays === 0;

                // Calculate horizontal bar left % and width % based on actual phase timings
                let leftPercent = 0;
                let widthPercent = 0;

                if (startDate && endDate && rangeMs > 0) {
                  const startMs = startDate.getTime();
                  const endMs = endDate.getTime();
                  leftPercent = Math.max(
                    0,
                    Math.min(95, ((startMs - minStart) / rangeMs) * 100)
                  );
                  const rightPercent = Math.max(
                    0,
                    Math.min(100, ((endMs - minStart) / rangeMs) * 100)
                  );
                  widthPercent = Math.max(1, rightPercent - leftPercent);
                }

                // Short bar threshold (when width % is narrow, we show external pill label so name & days never clip)
                const isShortBar = widthPercent < 28;
                const isNearRightEdge = leftPercent > 62;

                // Bar color determination
                let barBg = "bg-[#047857]";
                let badgeStyle = "bg-purple-50 text-[#047857] border-purple-200";
                let badgeLabel = "NON-CRITICAL";

                if (isCompleted) {
                  barBg = "bg-emerald-500";
                  badgeStyle = "bg-emerald-50 text-emerald-700 border-emerald-200";
                  badgeLabel = "COMPLETED";
                } else if (isCritical) {
                  barBg = "bg-[#ea2261]";
                  badgeStyle = "bg-rose-50 text-[#ea2261] border-rose-200";
                  badgeLabel = "CRITICAL PATH";
                }

                const pStartStr = startDate ? format(startDate, "MMM dd, yyyy") : "N/A";
                const pEndStr = endDate ? format(endDate, "MMM dd, yyyy") : "N/A";

                const tooltipAlignClass =
                  leftPercent > 55
                    ? "right-0 translate-x-0"
                    : leftPercent < 15
                    ? "left-0 translate-x-0"
                    : "left-1/2 -translate-x-1/2";

                const arrowAlignClass =
                  leftPercent > 55
                    ? "right-6 translate-x-0"
                    : leftPercent < 15
                    ? "left-6 translate-x-0"
                    : "left-1/2 -translate-x-1/2";

                return (
                  <div key={phase.id} className="flex flex-col">
                    {/* Main Phase Row */}
                    <div
                      onMouseEnter={() => setHoveredPhaseId(phase.id)}
                      onMouseLeave={() => setHoveredPhaseId(null)}
                      className={`flex items-center text-xs transition-colors ${
                        isHovered ? "bg-emerald-50/50" : "hover:bg-slate-50/70"
                      }`}
                    >
                      {/* Left Phase Info Column */}
                      <div className="w-[280px] sm:w-[300px] lg:w-[320px] shrink-0 p-3 flex items-center gap-2 border-r border-[#e3e8ee]">
                        {milestones.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => toggleExpand(phase.id)}
                            className="p-1 text-slate-400 hover:text-[#047857] rounded hover:bg-slate-100 transition-colors"
                            title={isExpanded ? "Collapse sub-stages" : "Expand sub-stages"}
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                        ) : (
                          <span className="w-5" />
                        )}

                        <span className="w-6 text-center font-bold text-[#64748d] font-mono text-[11px]">
                          #{phase.sequenceOrder}
                        </span>

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#0d253d] truncate text-xs" title={phase.title}>
                              {phase.title}
                            </span>
                            {phase.isGatePhase && (
                              <span
                                className="text-[9px] font-extrabold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded border border-amber-200 shrink-0"
                                title="Gate Approval Required"
                              >
                                GATE
                              </span>
                            )}
                            {(() => {
                              const phaseEotDays = ((phase as any).delayAnalytics || []).reduce(
                                (sum: number, r: any) => sum + (r.extensionDaysGranted || 0),
                                0
                              );
                              if (phaseEotDays === 0) return null;
                              return (
                                <span
                                  className={`text-[9px] font-bold font-mono px-1.5 py-0.2 rounded border shrink-0 ${
                                    phaseEotDays > 0
                                      ? "bg-blue-100 text-blue-800 border-blue-200"
                                      : "bg-emerald-100 text-emerald-800 border-emerald-200"
                                  }`}
                                >
                                  {phaseEotDays > 0 ? `+${phaseEotDays}` : `${phaseEotDays}`}d EOT
                                </span>
                              );
                            })()}
                            {(() => {
                              const manualLdTotal = ((phase as any).delayAnalytics || []).reduce(
                                (sum: number, r: any) =>
                                  (r.ldApplied || r.requestStatus === "APPROVED_WITH_LD") && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED"
                                    ? sum + (r.ldAmount || 0)
                                    : sum,
                                0
                              );
                              const phaseEotDays = ((phase as any).delayAnalytics || []).reduce(
                                (sum: number, r: any) => sum + (r.extensionDaysGranted || 0),
                                0
                              );
                              const isCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";
                              const today = new Date();
                              const adjustedEnd = phase.plannedEnd ? new Date(new Date(phase.plannedEnd).getTime() + phaseEotDays * 86400000) : null;
                              const isOverdue = !isCompleted && adjustedEnd && today.getTime() > adjustedEnd.getTime();
                              const autoOverdueDays = isOverdue && adjustedEnd ? Math.ceil((today.getTime() - adjustedEnd.getTime()) / (1000 * 60 * 60 * 24)) : 0;
                              
                              const ldRatePct = typeof (phase as any).customLdPercentage === "number" ? (phase as any).customLdPercentage : 0.5;
                              const isPhaseBasis = (phase as any).ldCalculationBasis === "PHASE_VALUE" || (phase as any).ldCalculationBasis === "MILESTONE_VALUE";
                              const baseAmount = isPhaseBasis && ((phase as any).phaseValue || 0) > 0 ? (phase as any).phaseValue : 1000000;
                              const perDayRate = baseAmount > 0 && ldRatePct > 0 ? (baseAmount * (ldRatePct / 100)) / 7 : 0;
                              const autoOverdueLdAmount = isOverdue && ldRatePct > 0 ? Math.round(autoOverdueDays * perDayRate) : 0;

                              const totalPhaseLdAmount = manualLdTotal > 0 ? manualLdTotal : autoOverdueLdAmount;
                              if (totalPhaseLdAmount === 0) return null;

                              return (
                                <span className="text-[9px] font-bold font-mono px-1.5 py-0.2 rounded border shrink-0 bg-rose-100 text-rose-800 border-rose-300">
                                  LD: ₹{totalPhaseLdAmount.toLocaleString("en-IN")}
                                </span>
                              );
                            })()}
                          </div>

                          <div className="flex items-center gap-2 text-[10px] text-[#64748d]">
                            <span className="font-mono">
                              {startDate ? format(startDate, "MMM dd") : "N/A"} →{" "}
                              {endDate ? format(endDate, "MMM dd") : "N/A"}
                            </span>
                            {milestones.length > 0 && (
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${
                                  completedMilestonesCount === milestones.length
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                                }`}
                              >
                                {completedMilestonesCount}/{milestones.length} Sub-stages
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Duration & Badge */}
                        <div className="w-20 text-center shrink-0">
                          <span className="font-bold font-mono text-[#0d253d] block text-xs">
                            {durationDays}d
                          </span>
                          <span className={`inline-block px-1.5 py-0.2 rounded text-[8px] font-extrabold border ${badgeStyle} mt-0.5`}>
                            {badgeLabel}
                          </span>
                        </div>
                      </div>

                      {/* Right Relative Timing Timeline Area */}
                      <div className="flex-1 min-w-0 h-12 relative px-2 flex items-center overflow-visible">
                        {/* Subtle background guide tracks */}
                        <div className="absolute inset-0 grid grid-cols-4 pointer-events-none opacity-40">
                          <div className="border-r border-dashed border-slate-200 h-full" />
                          <div className="border-r border-dashed border-slate-200 h-full" />
                          <div className="border-r border-dashed border-slate-200 h-full" />
                          <div className="h-full" />
                        </div>

                        {startDate && endDate ? (
                          isZeroDuration ? (
                            /* 0-day milestone diamond indicator */
                            <div
                              className="absolute z-10 flex items-center gap-1.5 cursor-pointer group hover:z-40"
                              style={{ left: `${Math.max(1, Math.min(90, leftPercent))}%` }}
                            >
                              <div className="w-3.5 h-3.5 rotate-45 bg-amber-500 border-2 border-white rounded-xs shadow-xs transition-transform" />
                              <span className="text-[9px] font-bold text-amber-900 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 whitespace-nowrap shadow-2xs">
                                #{phase.sequenceOrder} {phase.title} (0d)
                              </span>
                            </div>
                          ) : (
                            /* Exact Timing-Proportional Gantt Bar (Lengths & Timings exact, details on hover) */
                            <div
                              className={`absolute h-7 ${barBg} rounded-lg text-white font-bold text-[11px] flex items-center px-1.5 shadow-xs transition-all cursor-pointer z-10 hover:z-40 hover:brightness-110 hover:ring-2 hover:ring-emerald-400 group overflow-visible`}
                              style={{
                                left: `${Math.max(0, Math.min(98.5, leftPercent))}%`,
                                width: `${Math.max(1.5, Math.min(100 - leftPercent, widthPercent))}%`,
                              }}
                            >
                              <div className="flex items-center justify-center min-w-0 w-full overflow-hidden">
                                <span className="text-[10px] font-black tracking-tight opacity-90">
                                  #{phase.sequenceOrder}
                                </span>
                                {phase.isGatePhase && widthPercent > 12 && (
                                  <span className="text-[7px] bg-amber-400 text-amber-950 font-black px-1 py-0.2 rounded shrink-0 shadow-2xs ml-1">
                                    G
                                  </span>
                                )}
                              </div>

                              {/* Floating High-Contrast Hover Tooltip Card with All Phase Details */}
                              <div
                                className={`absolute ${tooltipAlignClass} hidden group-hover:flex flex-col bg-[#0d253d] text-white p-3 rounded-xl shadow-2xl border border-slate-700 w-64 z-50 pointer-events-none whitespace-normal ${
                                  isTopRow ? "top-full mt-2" : "bottom-full mb-2"
                                }`}
                              >
                                <div className="flex items-center justify-between border-b border-slate-700 pb-1.5 mb-1.5">
                                  <span className="font-bold text-xs text-emerald-300 truncate">
                                    #{phase.sequenceOrder}: {phase.title}
                                  </span>
                                  {phase.isGatePhase && (
                                    <span className="text-[9px] bg-amber-400 text-amber-950 font-black px-1.5 py-0.5 rounded">
                                      GATE
                                    </span>
                                  )}
                                </div>
                                <div className="space-y-1 text-[10px] text-slate-300">
                                  <div className="flex justify-between">
                                    <span className="text-slate-400">Baseline Dates:</span>
                                    <span className="font-mono font-semibold text-white">
                                      {pStartStr} → {pEndStr}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-400">Duration:</span>
                                    <span className="font-mono font-semibold text-emerald-400">
                                      {durationDays} Days
                                    </span>
                                  </div>
                                  {milestones.length > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-slate-400">Sub-stages Progress:</span>
                                      <span className="font-semibold text-amber-300">
                                        {completedMilestonesCount} / {milestones.length} Completed
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex justify-between pt-1 border-t border-slate-800 text-[9px]">
                                    <span className="text-slate-400">Path Status:</span>
                                    <span className="font-bold text-emerald-300 uppercase">
                                      {badgeLabel}
                                    </span>
                                  </div>
                                </div>
                                <div
                                  className={`absolute ${arrowAlignClass} border-4 border-transparent ${
                                    isTopRow
                                      ? "bottom-full border-b-[#0d253d]"
                                      : "top-full border-t-[#0d253d]"
                                  }`}
                                />
                              </div>
                            </div>
                          )
                        ) : (
                          <div className="text-[10px] text-slate-400 italic px-4 font-mono">
                            Schedule dates pending
                          </div>
                        )}
                      </div>
                    </div>

                    {/* NESTED SUB-STAGE STEP ROWS */}
                    {isExpanded && milestones.length > 0 && (
                      <div className="bg-slate-50/70 divide-y divide-slate-100 border-t border-slate-100">
                        {milestones.map((m) => {
                          const mDone = m.status === "COMPLETED" || m.status === "APPROVED";
                          const mDate = m.plannedDate ? new Date(m.plannedDate) : null;
                          let mLeftPercent = 0;

                          if (mDate && rangeMs > 0) {
                            mLeftPercent = Math.max(
                              0,
                              Math.min(95, ((mDate.getTime() - minStart) / rangeMs) * 100)
                            );
                          }

                          return (
                            <div key={m.id} className="flex items-center text-xs py-1.5 hover:bg-slate-100/70 transition-colors">
                              {/* Left Sub-Stage Details Column */}
                              <div className="w-[280px] sm:w-[300px] lg:w-[320px] shrink-0 pl-8 sm:pl-10 pr-3 py-1 flex items-center justify-between border-r border-[#e3e8ee]">
                                <div className="flex items-center gap-2 overflow-hidden">
                                  {mDone ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  )}
                                  <span className="text-[11px] font-semibold text-[#0d253d] truncate" title={m.title}>
                                    {m.title}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2 text-[10px] font-mono shrink-0">
                                  <span className="text-[#64748d]">
                                    {mDate ? format(mDate, "MMM dd") : "N/A"}
                                  </span>
                                  <span
                                    className={`text-[8px] font-extrabold px-1.5 py-0.2 rounded border ${
                                      mDone
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-amber-50 text-amber-700 border-amber-200"
                                    }`}
                                  >
                                    {m.status}
                                  </span>
                                </div>
                              </div>

                              {/* Right Sub-stage Timing Pin & Label */}
                              <div className="flex-1 min-w-0 h-8 relative px-2 flex items-center overflow-visible">
                                <div className="absolute inset-0 grid grid-cols-4 pointer-events-none opacity-40">
                                  <div className="border-r border-dashed border-slate-200 h-full" />
                                  <div className="border-r border-dashed border-slate-200 h-full" />
                                  <div className="border-r border-dashed border-slate-200 h-full" />
                                  <div className="h-full" />
                                </div>

                                {mDate && (
                                  <div
                                    className="absolute z-10 flex items-center cursor-pointer group hover:z-40"
                                    style={{ left: `${mLeftPercent}%` }}
                                  >
                                    <div
                                      className={`h-6 px-2 rounded-md flex items-center gap-1.5 text-[10px] font-bold shadow-2xs transition-all text-white ${
                                        mDone ? "bg-emerald-600 hover:bg-emerald-700" : "bg-amber-600 hover:bg-amber-700"
                                      }`}
                                    >
                                      <div className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                                      <span className="truncate">{m.title}</span>
                                      <span className="font-mono text-[9px] bg-black/20 px-1 py-0.2 rounded font-normal">
                                        {format(mDate, "MMM dd")}
                                      </span>
                                    </div>

                                    {/* Sub-Stage Hover Tooltip */}
                                    <div
                                      className={`absolute ${
                                        mLeftPercent > 55
                                          ? "right-0 translate-x-0"
                                          : mLeftPercent < 15
                                          ? "left-0 translate-x-0"
                                          : "left-1/2 -translate-x-1/2"
                                      } hidden group-hover:flex flex-col bg-[#0d253d] text-white p-2.5 rounded-lg shadow-xl border border-slate-700 w-56 z-50 pointer-events-none whitespace-normal ${
                                        isTopRow ? "top-full mt-1.5" : "bottom-full mb-1.5"
                                      }`}
                                    >
                                      <span className="font-bold text-[11px] text-amber-300 truncate">
                                        Sub-Stage: {m.title}
                                      </span>
                                      <div className="flex justify-between text-[10px] text-slate-300 mt-1">
                                        <span>Planned Date:</span>
                                        <span className="font-mono text-white">
                                          {format(mDate, "MMM dd, yyyy")}
                                        </span>
                                      </div>
                                      <div className="flex justify-between text-[10px] text-slate-300 mt-0.5">
                                        <span>Status:</span>
                                        <span className={`font-bold ${mDone ? "text-emerald-400" : "text-amber-400"}`}>
                                          {m.status}
                                        </span>
                                      </div>
                                      <div
                                        className={`absolute ${
                                          mLeftPercent > 55
                                            ? "right-4 translate-x-0"
                                            : mLeftPercent < 15
                                            ? "left-4 translate-x-0"
                                            : "left-1/2 -translate-x-1/2"
                                        } border-4 border-transparent ${
                                          isTopRow
                                            ? "bottom-full border-b-[#0d253d]"
                                            : "top-full border-t-[#0d253d]"
                                        }`}
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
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
        </div>
      </div>
    </div>
  );
}

