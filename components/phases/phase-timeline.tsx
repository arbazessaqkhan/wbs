"use client";

import { PhaseDTO } from "@/types";
import { PhaseStatusBadge } from "./phase-status-badge";
import { format } from "date-fns";

interface PhaseTimelineProps {
  phases: PhaseDTO[];
}

export function PhaseTimeline({ phases }: PhaseTimelineProps) {
  if (!phases || phases.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-[#64748d] bg-white rounded-xl border border-[#e3e8ee]">
        No project phases defined.
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs">
      <h3 className="text-sm font-semibold text-[#0d253d] mb-4">Phase Progress Baseline vs Actual</h3>
      
      <div className="space-y-4">
        {phases.map((phase) => {
          const plannedStartStr = phase.plannedStart ? format(new Date(phase.plannedStart), "MMM dd, yyyy") : "N/A";
          const plannedEndStr = phase.plannedEnd ? format(new Date(phase.plannedEnd), "MMM dd, yyyy") : "N/A";
          const actualStartStr = phase.actualStart ? format(new Date(phase.actualStart), "MMM dd, yyyy") : "Not Started";

          return (
            <div key={phase.id} className="p-4 border border-[#e3e8ee] rounded-xl bg-[#f6f9fc]/50 hover:bg-[#f6f9fc] transition-colors">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#533afd] text-white text-xs flex items-center justify-center font-bold">
                    {phase.sequenceOrder}
                  </span>
                  <h4 className="text-xs font-semibold text-[#0d253d]">{phase.title}</h4>
                  {phase.isGatePhase && (
                    <span className="text-[9px] bg-[#f5e9d4] text-[#9b6829] px-2 py-0.5 rounded-full font-bold border border-[#9b6829]/20">
                      MANDATORY GATE
                    </span>
                  )}
                </div>
                <PhaseStatusBadge status={phase.status} />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-tabular mt-3 bg-white p-3 rounded-lg border border-[#e3e8ee]">
                <div>
                  <span className="text-[#64748d] text-[10px] block">Planned Start</span>
                  <span className="font-medium text-[#0d253d]">{plannedStartStr}</span>
                </div>
                <div>
                  <span className="text-[#64748d] text-[10px] block">Planned Completion</span>
                  <span className="font-medium text-[#0d253d]">{plannedEndStr}</span>
                </div>
                <div>
                  <span className="text-[#64748d] text-[10px] block">Actual Start</span>
                  <span className="font-medium text-[#0d253d]">{actualStartStr}</span>
                </div>
                <div>
                  <span className="text-[#64748d] text-[10px] block">Gate Approval</span>
                  <span className={`font-semibold ${phase.gateApproved ? "text-emerald-600" : "text-amber-600"}`}>
                    {phase.gateApproved ? "Approved" : "Pending Approval"}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
