"use client";

import { PhaseDTO } from "@/types";
import { format, differenceInDays } from "date-fns";
import { Calendar, CheckCircle2, Clock, AlertCircle } from "lucide-react";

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

  // Calculate project overall timeline range
  const startDates = phases.map((p) =>
    p.plannedStart ? new Date(p.plannedStart).getTime() : new Date().getTime()
  );
  const endDates = phases.map((p) =>
    p.plannedEnd ? new Date(p.plannedEnd).getTime() : new Date().getTime() + 30 * 24 * 60 * 60 * 1000
  );
  const minStart = Math.min(...startDates);
  const maxEnd = Math.max(...endDates);
  const totalDays = Math.max(1, Math.ceil((maxEnd - minStart) / (1000 * 60 * 60 * 24)));

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-6 overflow-x-auto">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#0d253d]">Interactive Gantt Schedule Chart</h3>
          <p className="text-xs text-[#64748d]">
            Phase-wise and task-wise timeline visualization spanning {totalDays} total planned days
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#533afd]" />
            <span className="text-[#0d253d]">Planned Timeline</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-500" />
            <span className="text-[#0d253d]">Completed</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#ea2261]" />
            <span className="text-[#0d253d]">Delayed / Critical</span>
          </div>
        </div>
      </div>

      <div className="min-w-[750px] space-y-4">
        {/* Date Axis Header */}
        <div className="flex items-center justify-between text-[10px] font-mono text-[#64748d] border-b border-[#e3e8ee] pb-2 px-2">
          <span>Start: {format(new Date(minStart), "MMM dd, yyyy")}</span>
          <span>End: {format(new Date(maxEnd), "MMM dd, yyyy")}</span>
        </div>

        {/* Phase Rows */}
        <div className="space-y-3">
          {phases.map((phase, idx) => {
            const pStart = new Date(phase.plannedStart).getTime();
            const pEnd = new Date(phase.plannedEnd).getTime();

            const offsetDays = Math.max(0, Math.ceil((pStart - minStart) / (1000 * 60 * 60 * 24)));
            const durationDays = Math.max(1, Math.ceil((pEnd - pStart) / (1000 * 60 * 60 * 24)));

            const leftPct = (offsetDays / totalDays) * 100;
            const widthPct = Math.min(100 - leftPct, (durationDays / totalDays) * 100);

            const isCompleted = phase.status === "COMPLETED";
            const isDelayed = phase.status === "DELAYED" || phase.status === "LD_APPLICABLE";

            return (
              <div key={phase.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-medium text-[#0d253d] px-1">
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#1c1e54] text-white text-[9px] font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    {phase.title}
                  </span>
                  <span className="text-[11px] font-mono text-[#64748d]">
                    {durationDays} Days ({format(new Date(phase.plannedStart), "MMM dd")} - {format(new Date(phase.plannedEnd), "MMM dd")})
                  </span>
                </div>

                {/* Bar track container */}
                <div className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg h-7 relative overflow-hidden">
                  <div
                    style={{ left: `${leftPct}%`, width: `${Math.max(3, widthPct)}%` }}
                    className={`absolute top-1 bottom-1 rounded-md transition-all flex items-center px-2 text-[10px] font-bold text-white shadow-xs ${
                      isCompleted
                        ? "bg-emerald-500"
                        : isDelayed
                        ? "bg-[#ea2261]"
                        : "bg-[#533afd]"
                    }`}
                  >
                    <span className="truncate">{phase.title}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
