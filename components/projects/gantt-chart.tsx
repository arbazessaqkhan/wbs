"use client";

import { PhaseDTO } from "@/types";
import { format } from "date-fns";
import { BarChart3, CheckCircle2, Clock, Calendar } from "lucide-react";

interface GanttChartProps {
  phases: PhaseDTO[];
}

export function GanttChart({ phases }: GanttChartProps) {
  if (!phases || phases.length === 0) {
    return (
      <div className="p-8 text-center bg-[#f6f9fc] border border-dashed border-[#e3e8ee] rounded-xl text-xs text-[#64748d]">
        No phase schedule data available for Gantt chart generation.
      </div>
    );
  }

  // Calculate duration for each phase
  const phaseMetrics = phases.map((phase) => {
    const hasDates = Boolean(phase.plannedStart && phase.plannedEnd);
    const durationDays = hasDates
      ? Math.max(0, Math.ceil((new Date(phase.plannedEnd!).getTime() - new Date(phase.plannedStart!).getTime()) / (1000 * 60 * 60 * 24)))
      : 0;
    return {
      phase,
      durationDays,
      hasDates,
    };
  });

  // Total Project Lifecycle (Sum of all phase durations)
  const totalLifecycleDays = phaseMetrics.reduce((sum, item) => sum + item.durationDays, 0);

  // Completed Days (Sum of durations for phases with status COMPLETED or APPROVED)
  const completedDays = phaseMetrics.reduce((sum, item) => {
    const isDone = item.phase.status === "COMPLETED" || item.phase.status === "APPROVED";
    return isDone ? sum + item.durationDays : sum;
  }, 0);

  // Remaining Days
  const remainingDays = Math.max(0, totalLifecycleDays - completedDays);

  // Calculate overall start and end dates from phases with valid dates
  const validStartDates = phases.filter((p) => p.plannedStart).map((p) => new Date(p.plannedStart!).getTime());
  const validEndDates = phases.filter((p) => p.plannedEnd).map((p) => new Date(p.plannedEnd!).getTime());

  const minStart = validStartDates.length > 0 ? Math.min(...validStartDates) : new Date().getTime();
  const maxEnd = validEndDates.length > 0 ? Math.max(...validEndDates) : minStart + 30 * 24 * 60 * 60 * 1000;

  const startStr = validStartDates.length > 0 ? format(new Date(minStart), "MMM dd, yyyy") : "N/A";
  const endStr = validEndDates.length > 0 ? format(new Date(maxEnd), "MMM dd, yyyy") : "N/A";

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-5 overflow-x-auto">
      {/* Header & Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#533afd]" />
            Unified Project Single-Line Gantt Schedule
          </h3>
          <p className="text-xs text-[#64748d]">
            Single continuous project timeline bar with phase strip line dividers & lifecycle math
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5" title="Critical path phase segment">
            <span className="w-3 h-3 rounded-full bg-[#ea2261]" />
            <span className="text-[#0d253d] text-[11px]">Critical Path</span>
          </div>
          <div className="flex items-center gap-1.5" title="Non-critical path phase segment">
            <span className="w-3 h-3 rounded-full bg-[#533afd]" />
            <span className="text-[#0d253d] text-[11px]">Non-Critical Path</span>
          </div>
          <div className="flex items-center gap-1.5" title="Completed phase segment">
            <span className="w-3 h-3 rounded-full bg-emerald-500" />
            <span className="text-[#0d253d] text-[11px]">Completed</span>
          </div>
          <div className="flex items-center gap-1.5" title="Strip line divider separating adjacent phases">
            <span className="w-1.5 h-3 bg-[#a8c3de] rounded-full" />
            <span className="text-[#0d253d] text-[11px]">Phase Strip Divider</span>
          </div>
        </div>
      </div>

      {/* Unified Timeline Section */}
      <div className="min-w-[700px] space-y-3">
        {/* Project Lifecycle Summary Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-[#f6f9fc] p-3 rounded-xl border border-[#e3e8ee]">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#533afd]" />
            <span className="font-semibold text-[#0d253d]">Start: {startStr}</span>
            <span className="text-[#64748d] font-mono">→</span>
            <span className="font-semibold text-[#0d253d]">Completion: {endStr}</span>
          </div>

          <div className="flex items-center gap-3 font-bold text-[11px]">
            <span className="bg-purple-100 text-[#533afd] px-3 py-1 rounded-full border border-purple-200">
              Total Lifecycle: {totalLifecycleDays} Days Total
            </span>
            <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200">
              Completed: {completedDays} Days
            </span>
            <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full border border-amber-200">
              Time Remaining: {remainingDays} Days Remaining
            </span>
          </div>
        </div>

        {/* SINGLE CONTINUOUS GANTT LINE BAR WITH STRIP DIVIDERS */}
        <div className="w-full h-14 bg-slate-100 border border-[#a8c3de] rounded-2xl p-1 flex items-center shadow-inner overflow-hidden">
          {phaseMetrics.map((item, idx) => {
            const { phase, durationDays } = item;
            const flexWeight = totalLifecycleDays > 0 && durationDays > 0 ? durationDays : 1;

            const isCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";
            const isCritical = phase.pathOverride === "CRITICAL" || (!phase.pathOverride && durationDays > 0);
            const isNonCritical = phase.pathOverride === "NON_CRITICAL";

            let bgClass = "bg-[#533afd]";
            if (isCompleted) bgClass = "bg-emerald-500";
            else if (isCritical && !isNonCritical) bgClass = "bg-[#ea2261]";

            const pStartStr = phase.plannedStart ? format(new Date(phase.plannedStart), "MMM dd") : "N/A";
            const pEndStr = phase.plannedEnd ? format(new Date(phase.plannedEnd), "MMM dd") : "N/A";

            return (
              <div key={phase.id} style={{ flex: flexWeight }} className="h-full flex items-center relative">
                {/* Single Phase Segment Box */}
                <div
                  className={`w-full h-full ${bgClass} rounded-xl text-white text-[11px] font-bold flex items-center justify-between px-3 shadow-xs transition-all hover:opacity-95 cursor-pointer overflow-hidden`}
                  title={`Phase #${phase.sequenceOrder}: ${phase.title}\nPlanned: ${pStartStr} → ${pEndStr}\nDuration: ${durationDays}d`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-white/20 text-white text-[9px] flex items-center justify-center shrink-0 font-extrabold">
                      {phase.sequenceOrder}
                    </span>
                    <span className="truncate">{phase.title}</span>
                  </span>
                  <span className="font-mono text-[10px] bg-white/25 px-1.5 py-0.5 rounded-full shrink-0 ml-1">
                    {durationDays}d
                  </span>
                </div>

                {/* STRIP LINE SEPARATING EACH PHASE */}
                {idx < phases.length - 1 && (
                  <div className="w-1.5 h-full bg-white shrink-0 mx-0.5 rounded-full shadow-2xs z-10" title="Phase Boundary Strip Line" />
                )}
              </div>
            );
          })}
        </div>

        {/* Phase Breakdown Summary Cards Grid below Single Gantt Line */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2">
          {phaseMetrics.map((item) => {
            const { phase, durationDays } = item;
            const isCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";
            const isCritical = phase.pathOverride === "CRITICAL" || (!phase.pathOverride && durationDays > 0);
            const isNonCritical = phase.pathOverride === "NON_CRITICAL";

            let dotColor = "bg-[#533afd]";
            let badgeText = "NON-CRITICAL";
            let badgeStyle = "bg-purple-50 text-[#533afd] border-purple-200";

            if (isCompleted) {
              dotColor = "bg-emerald-500";
              badgeText = "COMPLETED";
              badgeStyle = "bg-emerald-50 text-emerald-700 border-emerald-200";
            } else if (isCritical && !isNonCritical) {
              dotColor = "bg-[#ea2261]";
              badgeText = "CRITICAL PATH";
              badgeStyle = "bg-rose-50 text-[#ea2261] border-rose-200";
            }

            const pStartStr = phase.plannedStart ? format(new Date(phase.plannedStart), "MMM dd, yyyy") : "N/A";
            const pEndStr = phase.plannedEnd ? format(new Date(phase.plannedEnd), "MMM dd, yyyy") : "N/A";

            return (
              <div key={phase.id} className="p-3 bg-[#f6f9fc] border border-[#e3e8ee] rounded-xl space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 overflow-hidden">
                    <span className={`w-2.5 h-2.5 rounded-full ${dotColor} shrink-0`} />
                    <span className="text-xs font-bold text-[#0d253d] truncate">
                      #{phase.sequenceOrder}. {phase.title}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#64748d]">
                  <span>Duration: <strong className="text-[#0d253d]">{durationDays}d</strong></span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${badgeStyle}`}>
                    {badgeText}
                  </span>
                </div>
                <div className="text-[10px] text-[#64748d] font-mono border-t border-[#e3e8ee] pt-1">
                  {pStartStr} → {pEndStr}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
