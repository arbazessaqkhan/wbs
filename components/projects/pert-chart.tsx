"use client";

import { PertNodeDTO } from "@/types";

interface PertChartProps {
  nodes: PertNodeDTO[];
}

export function PertChart({ nodes }: PertChartProps) {
  if (!nodes || nodes.length === 0) {
    return (
      <div className="p-8 text-center bg-[#f6f9fc] border border-dashed border-[#e3e8ee] rounded-xl text-xs text-[#64748d]">
        No PERT network data available. Baseline must be locked by Nodal Officer to generate the PERT chart.
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs overflow-x-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-sm font-semibold text-[#0d253d]">PERT Network & Critical Path Method (CPM)</h3>
          <p className="text-xs text-[#64748d]">Visualizing activity sequence, slack, and critical path</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#ea2261]" />
            <span className="text-[#0d253d]">Critical Path (Slack = 0)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#533afd]" />
            <span className="text-[#0d253d]">Non-Critical Activity</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-6 min-w-[700px] py-4 overflow-x-auto">
        {nodes.map((node, index) => (
          <div key={node.id} className="flex items-center gap-4">
            <div
              className={`w-56 p-4 rounded-xl border transition-all ${
                node.isCritical
                  ? "border-[#ea2261] bg-[#ea2261]/5 shadow-sm"
                  : "border-[#e3e8ee] bg-[#f6f9fc]"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#64748d]">
                  Node #{index + 1}
                </span>
                {node.isCritical && (
                  <span className="text-[9px] bg-[#ea2261] text-white px-2 py-0.5 rounded-full font-bold">
                    CRITICAL
                  </span>
                )}
              </div>
              
              <h4 className="text-xs font-semibold text-[#0d253d] mb-2 line-clamp-1">{node.activityName}</h4>
              
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-tabular bg-white p-2 rounded-lg border border-[#e3e8ee] text-[#0d253d]">
                <div>
                  <span className="text-[#64748d] text-[9px] block">ES / EF</span>
                  {node.earliestStart}d / {node.earliestFinish}d
                </div>
                <div>
                  <span className="text-[#64748d] text-[9px] block">LS / LF</span>
                  {node.latestStart}d / {node.latestFinish}d
                </div>
                <div className="col-span-2 pt-1 border-t border-[#e3e8ee] flex justify-between">
                  <span className="text-[#64748d] text-[10px]">Slack:</span>
                  <span className={`font-bold ${node.slack === 0 ? "text-[#ea2261]" : "text-[#533afd]"}`}>
                    {node.slack} day(s)
                  </span>
                </div>
              </div>
            </div>

            {index < nodes.length - 1 && (
              <div className="flex items-center text-[#533afd]">
                <div className="w-8 h-0.5 bg-[#533afd]" />
                <div className="w-0 h-0 border-t-4 border-t-transparent border-b-4 border-b-transparent border-l-6 border-l-[#533afd]" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
