"use client";

import { BarChart3, TrendingUp, AlertTriangle, ShieldCheck } from "lucide-react";

export default function AnalyticsPage() {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Historical Analytics & <span className="font-semibold text-[#533afd]">Performance Benchmarking</span>
          </h1>
          <p className="text-xs text-[#64748d]">Cross-project delay trends, PERT schedule variance analysis, and contractor performance metrics</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#e3e8ee] p-6 rounded-xl shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0d253d]">Design Phase Average Delay</span>
            <TrendingUp className="w-4 h-4 text-[#ea2261]" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d]">14.2 Days</p>
          <p className="text-[11px] text-[#64748d]">Based on past 12 months historical submission cycles</p>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-6 rounded-xl shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0d253d]">Contractor vs JKSPDC Delay Split</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#533afd]">68% / 32%</p>
          <p className="text-[11px] text-[#64748d]">68% Contractor delays (LD) vs 32% JKSPDC delays (EOT)</p>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-6 rounded-xl shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0d253d]">On-Time Milestone Rate</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold font-tabular text-emerald-600">84.5%</p>
          <p className="text-[11px] text-[#64748d]">Milestones achieved within approved PERT baseline dates</p>
        </div>
      </div>

      <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-semibold text-[#0d253d]">Cross-Project Contract Performance Index</h2>
        <div className="p-8 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-lg">
          Historical benchmarking engine actively aggregating project completion telemetry.
        </div>
      </div>
    </div>
  );
}
