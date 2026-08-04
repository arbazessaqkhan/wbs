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
} from "lucide-react";

interface GanttChartProps {
  phases: PhaseDTO[];
}

export function GanttChart({ phases }: GanttChartProps) {
  const [hoveredPhaseId, setHoveredPhaseId] = useState<string | null>(null);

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

    return {
      phase,
      startDate,
      endDate,
      durationDays,
      hasStart,
      hasEnd,
      isCompleted,
      isCritical: isCritical && !isNonCritical,
    };
  });

  // Calculate project overall lifecycle metrics
  const totalLifecycleDays = phaseMetrics.reduce(
    (sum, p) => sum + p.durationDays,
    0
  );
  const completedDays = phaseMetrics.reduce(
    (sum, p) => (p.isCompleted ? sum + p.durationDays : sum),
    0
  );
  const remainingDays = Math.max(0, totalLifecycleDays - completedDays);
  const completionPercentage =
    totalLifecycleDays > 0
      ? Math.round((completedDays / totalLifecycleDays) * 100)
      : 0;

  // Extract min and max dates across all phases for timeline axis
  const validStartTimes = phaseMetrics
    .filter((p) => p.startDate)
    .map((p) => p.startDate!.getTime());
  const validEndTimes = phaseMetrics
    .filter((p) => p.endDate)
    .map((p) => p.endDate!.getTime());

  const nowMs = new Date().getTime();
  let minStart =
    validStartTimes.length > 0 ? Math.min(...validStartTimes) : nowMs;
  let maxEnd =
    validEndTimes.length > 0
      ? Math.max(...validEndTimes)
      : minStart + 30 * 24 * 60 * 60 * 1000;

  // Add 1-day padding to edges for nice visual spacing
  if (minStart === maxEnd) {
    maxEnd = minStart + 7 * 24 * 60 * 60 * 1000;
  }
  const rangeMs = maxEnd - minStart;

  const startStr =
    validStartTimes.length > 0
      ? format(new Date(minStart), "MMM dd, yyyy")
      : "N/A";
  const endStr =
    validEndTimes.length > 0
      ? format(new Date(maxEnd), "MMM dd, yyyy")
      : "N/A";

  // Generate 6 evenly spaced date column markers for timeline header
  const colCount = 5;
  const dateColumns = Array.from({ length: colCount + 1 }, (_, i) => {
    const time = minStart + (rangeMs * i) / colCount;
    return new Date(time);
  });

  // Check if today falls in range
  const isTodayInRange = nowMs >= minStart && nowMs <= maxEnd;
  const todayLeftPercent = isTodayInRange
    ? ((nowMs - minStart) / rangeMs) * 100
    : null;

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
      {/* Header & Legend */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e3e8ee] pb-4">
        <div>
          <h3 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#533afd]" />
            Phase Schedule Gantt Chart
          </h3>
          <p className="text-xs text-[#64748d]">
            Stacked phase schedule timeline with date column grid, critical path & gate milestones
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold shrink-0 flex-wrap bg-[#f8fafc] px-3.5 py-2 rounded-xl border border-[#e2e8f0]">
          <div className="flex items-center gap-1.5" title="Critical Path Phase Bar">
            <span className="w-3 h-3 rounded-md bg-[#ea2261] shadow-2xs" />
            <span className="text-[#0d253d] text-[11px]">Critical Path</span>
          </div>
          <div className="flex items-center gap-1.5" title="Non-Critical Phase Bar">
            <span className="w-3 h-3 rounded-md bg-[#533afd] shadow-2xs" />
            <span className="text-[#0d253d] text-[11px]">Non-Critical</span>
          </div>
          <div className="flex items-center gap-1.5" title="Completed Phase Bar">
            <span className="w-3 h-3 rounded-md bg-emerald-500 shadow-2xs" />
            <span className="text-[#0d253d] text-[11px]">Completed</span>
          </div>
          <div className="flex items-center gap-1.5" title="0-Day Milestone / Gate Phase">
            <span className="w-2.5 h-2.5 rotate-45 bg-amber-500 shadow-2xs" />
            <span className="text-[#0d253d] text-[11px]">Gate Milestone</span>
          </div>
        </div>
      </div>

      {/* Project Lifecycle Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#f6f9fc] border border-[#e3e8ee] p-3 rounded-xl flex items-center gap-3">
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

        <div className="bg-[#f6f9fc] border border-[#e3e8ee] p-3 rounded-xl flex items-center gap-3">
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

        <div className="bg-[#f6f9fc] border border-[#e3e8ee] p-3 rounded-xl flex items-center gap-3">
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

        <div className="bg-[#f6f9fc] border border-[#e3e8ee] p-3 rounded-xl flex items-center gap-3">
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
      </div>

      {/* STACKED GANTT CHART TABLE & TIMELINE GRID */}
      <div className="border border-[#e3e8ee] rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <div className="min-w-[850px] flex flex-col">
            {/* Table Header: Phase Info Left + Timeline Date Columns Right */}
            <div className="flex border-b border-[#e3e8ee] bg-[#f8fafc] text-xs font-bold text-[#0d253d] select-none">
              {/* Left Column Headers */}
              <div className="w-[360px] shrink-0 p-3.5 flex items-center gap-3 border-r border-[#e3e8ee]">
                <span className="w-7 text-center text-[#64748d] font-mono text-[11px]">#</span>
                <span className="flex-1">Phase Title & Details</span>
                <span className="w-14 text-center">Duration</span>
              </div>

              {/* Right Timeline Date Columns Header */}
              <div className="flex-1 grid grid-cols-5 relative py-3 px-2 text-center text-[11px] font-mono text-[#64748d]">
                {dateColumns.slice(0, 5).map((colDate, idx) => (
                  <div key={idx} className="border-r border-slate-200/60 last:border-r-0 px-1 truncate">
                    {format(colDate, "MMM dd")}
                  </div>
                ))}
              </div>
            </div>

            {/* Stacked Rows for Each Phase */}
            <div className="divide-y divide-[#e3e8ee] relative bg-white">
              {phaseMetrics.map((item) => {
                const {
                  phase,
                  startDate,
                  endDate,
                  durationDays,
                  isCompleted,
                  isCritical,
                } = item;

                const isHovered = hoveredPhaseId === phase.id;

                // Calculate horizontal bar left % and width %
                let leftPercent = 0;
                let widthPercent = 0;

                if (startDate && endDate && rangeMs > 0) {
                  const startMs = startDate.getTime();
                  const endMs = endDate.getTime();
                  leftPercent = Math.max(
                    0,
                    Math.min(100, ((startMs - minStart) / rangeMs) * 100)
                  );
                  const rightPercent = Math.max(
                    0,
                    Math.min(100, ((endMs - minStart) / rangeMs) * 100)
                  );
                  widthPercent = Math.max(0.8, rightPercent - leftPercent);
                }

                const isZeroDuration = durationDays === 0;

                // Bar color determination
                let barBg = "bg-[#533afd]";
                let badgeStyle = "bg-purple-50 text-[#533afd] border-purple-200";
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

                return (
                  <div
                    key={phase.id}
                    onMouseEnter={() => setHoveredPhaseId(phase.id)}
                    onMouseLeave={() => setHoveredPhaseId(null)}
                    className={`flex items-center text-xs transition-colors ${
                      isHovered ? "bg-indigo-50/40" : "hover:bg-slate-50/70"
                    }`}
                  >
                    {/* Left Phase Info Column */}
                    <div className="w-[360px] shrink-0 p-3 flex items-center gap-3 border-r border-[#e3e8ee]">
                      <span className="w-7 text-center font-bold text-[#64748d] font-mono text-[11px]">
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
                        </div>

                        <div className="flex items-center gap-2 text-[10px] text-[#64748d]">
                          <span className="font-mono">
                            {startDate ? format(startDate, "MMM dd") : "N/A"} →{" "}
                            {endDate ? format(endDate, "MMM dd") : "N/A"}
                          </span>
                        </div>
                      </div>

                      {/* Duration & Badge */}
                      <div className="w-14 text-center shrink-0">
                        <span className="font-bold font-mono text-[#0d253d] block text-xs">
                          {durationDays}d
                        </span>
                        <span className={`inline-block px-1.5 py-0.2 rounded text-[8px] font-extrabold border ${badgeStyle} mt-0.5`}>
                          {badgeLabel}
                        </span>
                      </div>
                    </div>

                    {/* Right Timeline Bar Column Area */}
                    <div className="flex-1 h-12 relative px-2 flex items-center overflow-hidden">
                      {/* Grid background lines */}
                      <div className="absolute inset-0 grid grid-cols-5 pointer-events-none">
                        <div className="border-r border-slate-100 h-full" />
                        <div className="border-r border-slate-100 h-full" />
                        <div className="border-r border-slate-100 h-full" />
                        <div className="border-r border-slate-100 h-full" />
                        <div className="h-full" />
                      </div>

                      {/* Vertical Today line inside right panel */}
                      {todayLeftPercent !== null && (
                        <div
                          className="absolute top-0 bottom-0 z-20 pointer-events-none border-l-2 border-dashed border-rose-500/80"
                          style={{ left: `${todayLeftPercent}%` }}
                        />
                      )}

                      {/* Stacked Gantt Bar */}
                      {startDate && endDate ? (
                        isZeroDuration ? (
                          /* 0-day milestone diamond indicator */
                          <div
                            className="absolute z-10 -translate-x-1/2 flex items-center gap-1.5 cursor-pointer group"
                            style={{ left: `${leftPercent}%` }}
                            title={`Gate Milestone: ${phase.title}\nDate: ${pStartStr}`}
                          >
                            <div className="w-3.5 h-3.5 rotate-45 bg-amber-500 border-2 border-white rounded-xs shadow-xs group-hover:scale-125 transition-transform" />
                            <span className="text-[9px] font-bold text-amber-900 bg-amber-50/90 px-1.5 py-0.5 rounded border border-amber-200 whitespace-nowrap shadow-2xs">
                              {phase.title} (0d)
                            </span>
                          </div>
                        ) : (
                          /* Standard Stacked Phase Gantt Bar */
                          <div
                            className={`absolute h-7 ${barBg} rounded-lg text-white font-bold text-[11px] flex items-center px-2.5 shadow-xs transition-all cursor-pointer z-10 hover:brightness-105 hover:shadow-sm overflow-hidden`}
                            style={{
                              left: `${leftPercent}%`,
                              width: `${widthPercent}%`,
                              minWidth: "54px",
                            }}
                            title={`Phase #${phase.sequenceOrder}: ${phase.title}\nPlanned: ${pStartStr} → ${pEndStr}\nDuration: ${durationDays} Days\nStatus: ${badgeLabel}`}
                          >
                            <span className="truncate flex items-center gap-1.5">
                              <span className="w-3.5 h-3.5 rounded-full bg-white/20 text-white text-[9px] flex items-center justify-center shrink-0 font-black">
                                {phase.sequenceOrder}
                              </span>
                              <span className="truncate text-[10px] font-semibold">
                                {phase.title}
                              </span>
                            </span>
                            {phase.isGatePhase && (
                              <span className="text-[8px] bg-amber-400 text-amber-950 font-black px-1 rounded ml-1 shrink-0">
                                GATE
                              </span>
                            )}
                            <span className="font-mono text-[9px] bg-white/25 px-1.5 py-0.2 rounded-full shrink-0 ml-auto font-bold">
                              {durationDays}d
                            </span>
                          </div>
                        )
                      ) : (
                        <div className="text-[10px] text-slate-400 italic px-4 font-mono">
                          Schedule dates pending
                        </div>
                      )}
                    </div>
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

