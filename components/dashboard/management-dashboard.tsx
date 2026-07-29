"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import { BarChart3, TrendingUp, AlertTriangle, IndianRupee, ArrowRight } from "lucide-react";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";

interface ManagementDashboardProps {
  projects: ProjectDTO[];
}

export function ManagementDashboard({ projects }: ManagementDashboardProps) {
  const totalValue = projects.reduce((sum, p) => sum + p.contractValue, 0);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Managing Director <span className="font-semibold text-[#533afd]">Strategic Oversight Dashboard</span>
          </h1>
          <p className="text-xs text-[#64748d]">High-level project health, PERT schedule deviations, LD exposure, and contractual performance trends</p>
        </div>
        <span className="text-xs font-semibold bg-[#b9b9f9] text-[#4434d4] px-3 py-1 rounded-full border border-[#533afd]/20">
          MD / Executive Review Mode (Read-Only)
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#1c1e54] text-white p-5 rounded-xl shadow-md">
          <span className="text-[10px] uppercase font-bold text-[#a8c3de]">Total Project Portfolio</span>
          <p className="text-2xl font-bold font-tabular text-white mt-1">₹{totalValue.toLocaleString("en-IN")}</p>
          <span className="text-[10px] text-[#a8c3de] block mt-1">{projects.length} Active Monitored Contracts</span>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">On-Track Projects</span>
          <p className="text-2xl font-bold font-tabular text-emerald-600 mt-1">
            {projects.filter((p) => p.status === "IN_PROGRESS" || p.status === "BASELINE_LOCKED").length}
          </p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Contractual Delay Exposure</span>
          <p className="text-2xl font-bold font-tabular text-rose-600 mt-1">1 Project</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Total LD Exposure</span>
          <p className="text-2xl font-bold font-tabular text-[#533afd] mt-1">₹1,250,000</p>
        </div>
      </div>

      <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0d253d]">State-Wide Project Health & PERT Deviations</h2>
        </div>

        <div className="divide-y divide-[#e3e8ee]">
          {projects.map((proj) => (
            <div key={proj.id} className="py-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold text-[#0d253d]">{proj.title}</h3>
                  <PhaseStatusBadge status={proj.status} />
                </div>
                <p className="text-[11px] font-tabular text-[#64748d] mt-0.5">
                  LOA Ref: {proj.loaNumber} · Contractor: {proj.contractorName} · Value: ₹{proj.contractValue.toLocaleString("en-IN")}
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right text-xs">
                  <span className="text-[#64748d] text-[10px] block">Baseline Status</span>
                  <span className={`font-semibold ${proj.baselineLocked ? "text-emerald-600" : "text-amber-600"}`}>
                    {proj.baselineLocked ? "Baseline Locked" : "Pending Lock"}
                  </span>
                </div>
                <Link
                  href={`/projects/${proj.id}`}
                  className="bg-[#533afd] text-white text-xs font-medium px-4 py-1.5 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-1"
                >
                  Inspect PERT Chart <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
