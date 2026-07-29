"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import { ShieldCheck, AlertCircle, FileCheck, ArrowRight, Clock } from "lucide-react";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";

interface NodalOfficerDashboardProps {
  projects: ProjectDTO[];
}

export function NodalOfficerDashboard({ projects }: NodalOfficerDashboardProps) {
  const pendingBaselineProjects = projects.filter((p) => !p.baselineLocked);
  const activeProjects = projects.filter((p) => p.baselineLocked && p.status === "IN_PROGRESS");

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Nodal Officer <span className="font-semibold text-[#533afd]">Approval & Control Portal</span>
          </h1>
          <p className="text-xs text-[#64748d]">Project-wide oversight, baseline gatekeeping, and delay attribution</p>
        </div>
        <Link
          href="/projects/new"
          className="bg-[#533afd] text-white text-xs font-medium px-4 py-2 rounded-full hover:bg-[#4434d4] transition-all shadow-sm flex items-center gap-2"
        >
          + Initiate New Project
        </Link>
      </div>

      {/* Quick Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Total Monitored Projects</span>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">{projects.length}</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Pending Baseline Locks</span>
          <p className="text-2xl font-bold font-tabular text-[#533afd] mt-1">{pendingBaselineProjects.length}</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Active Execution Works</span>
          <p className="text-2xl font-bold font-tabular text-emerald-600 mt-1">{activeProjects.length}</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Gate Approval Queue</span>
          <p className="text-2xl font-bold font-tabular text-amber-600 mt-1">3</p>
        </div>
      </div>

      {/* Baseline Approval Queue */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0d253d] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#533afd]" />
            WBS Baseline Verification & Locking Queue
          </h2>
        </div>

        {pendingBaselineProjects.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-lg">
            No projects pending baseline locking.
          </div>
        ) : (
          <div className="divide-y divide-[#e3e8ee]">
            {pendingBaselineProjects.map((proj) => (
              <div key={proj.id} className="py-4 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold text-[#0d253d]">{proj.title} ({proj.code})</h3>
                  <p className="text-[11px] text-[#64748d]">Contractor: {proj.contractorName} · LOA: {proj.loaNumber}</p>
                </div>
                <Link
                  href={`/projects/${proj.id}`}
                  className="bg-[#533afd] text-white text-xs font-medium px-4 py-1.5 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-1"
                >
                  Review WBS & Lock Baseline <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Monitored Projects */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-semibold text-[#0d253d]">Active Project Execution Heatmap</h2>
        <div className="divide-y divide-[#e3e8ee]">
          {projects.map((proj) => (
            <div key={proj.id} className="py-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold text-[#0d253d]">{proj.title}</h3>
                  <PhaseStatusBadge status={proj.status} />
                </div>
                <p className="text-[11px] font-tabular text-[#64748d] mt-0.5">
                  Contract Value: ₹{proj.contractValue.toLocaleString("en-IN")} · Code: {proj.code}
                </p>
              </div>
              <Link
                href={`/projects/${proj.id}`}
                className="text-xs text-[#533afd] hover:underline font-medium flex items-center gap-1"
              >
                View Detail & PERT <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
