"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import { Upload, ArrowRight, Clock, AlertTriangle } from "lucide-react";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";

interface ContractorDashboardProps {
  projects: ProjectDTO[];
}

export function ContractorDashboard({ projects }: ContractorDashboardProps) {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Contractor <span className="font-semibold text-[#533afd]">Execution & Submission Workspace</span>
          </h1>
          <p className="text-xs text-[#64748d]">WBS schedule proposals, document submissions, and actual progress entry</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Awarded Works</span>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">{projects.length}</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Pending Document Submissions</span>
          <p className="text-2xl font-bold font-tabular text-amber-600 mt-1">2</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Eligible Payments</span>
          <p className="text-2xl font-bold font-tabular text-emerald-600 mt-1">₹4,500,000</p>
        </div>
      </div>

      <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-semibold text-[#0d253d]">Active Work Execution Packages</h2>
        <div className="divide-y divide-[#e3e8ee]">
          {projects.map((proj) => (
            <div key={proj.id} className="py-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold text-[#0d253d]">{proj.title}</h3>
                  <PhaseStatusBadge status={proj.status} />
                </div>
                <p className="text-[11px] text-[#64748d] mt-0.5">
                  LOA Ref: {proj.loaNumber} · Baseline Locked: {proj.baselineLocked ? "Yes" : "Pending Approval"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href={`/projects/${proj.id}`}
                  className="bg-[#533afd] text-white text-xs font-medium px-4 py-1.5 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" /> Submit Progress / Docs
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
