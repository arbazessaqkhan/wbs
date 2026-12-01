"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import {
  ShieldCheck,
  AlertCircle,
  FileCheck,
  ArrowRight,
  Clock,
  Plus,
  Building2,
  Lock,
  Unlock,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";

interface NodalOfficerDashboardProps {
  projects: ProjectDTO[];
}

export function NodalOfficerDashboard({ projects }: NodalOfficerDashboardProps) {
  const pendingBaselineProjects = projects.filter((p) => !p.baselineLocked);
  const activeProjects = projects.filter((p) => p.baselineLocked && p.status === "IN_PROGRESS");

  // Collect gate phases requiring review
  const gatePhasesPending = projects.flatMap((p) =>
    (p.phases || [])
      .filter((ph) => ph.isGatePhase && ph.status !== "APPROVED" && ph.status !== "COMPLETED")
      .map((ph) => ({ ...ph, projectTitle: p.title, projectId: p.id, projectCode: p.code }))
  );

  // Collect delay analytics needing review
  const delayReviewsPending = projects.flatMap((p) => {
    const projDelay = (p.delayAnalytics || []).filter((r: any) => r.requestStatus === "SUBMITTED" || r.requestStatus === "UNDER_REVIEW");
    const phaseDelay = (p.phases || []).flatMap((ph: any) =>
      (ph.delayAnalytics || []).filter((r: any) => r.requestStatus === "SUBMITTED" || r.requestStatus === "UNDER_REVIEW")
    );
    return [...projDelay, ...phaseDelay].map((r) => ({ ...r, projectTitle: p.title, projectId: p.id }));
  });

  return (
    <div className="space-y-6 font-sans pb-28">
      {/* Header Banner matching Image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Nodal Officer Governance Portal</h1>
              <span className="bg-sky-50 text-[#0077b6] text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border border-sky-200/80">
                Authority Portal
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
              Project baseline gatekeeping, WBS approval, gatekeeper sign-offs, and formal EOT/LD imposition orders
            </p>
          </div>
        </div>
        <Link
          href="/projects/new"
          className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-sm shadow-blue-500/20 flex items-center gap-2 shrink-0 cursor-pointer active:translate-y-px"
        >
          <Plus className="w-4 h-4" />
          <span>Initiate New Project</span>
        </Link>
      </div>

      {/* Control KPIs matching Image 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:border-[#0077b6] transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Total Monitored Projects</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-slate-900 mt-2">{projects.length}</p>
          <span className="text-[11px] text-slate-500 block mt-1">Active Monitored Contracts</span>
        </div>

        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:border-amber-500 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Pending Baseline Locks</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-amber-600 mt-2">{pendingBaselineProjects.length}</p>
          <span className="text-[11px] text-amber-700 font-medium block mt-1">Awaiting Nodal WBS Review</span>
        </div>

        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:border-emerald-500 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Active Execution Works</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-slate-900 mt-2">{activeProjects.length}</p>
          <span className="text-[11px] text-emerald-700 font-medium block mt-1">Locked Baseline Schedule</span>
        </div>

        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:border-rose-500 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Gate & EOT Review Queue</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-rose-600 mt-2">
            {gatePhasesPending.length + delayReviewsPending.length}
          </p>
          <span className="text-[11px] text-rose-600 font-medium block mt-1">Pending Gatekeeper Orders</span>
        </div>
      </div>

      {/* Baseline Verification & Locking Queue */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#047857]" />
              WBS Baseline Verification & Locking Queue
            </h2>
            <p className="text-xs text-[#64748d]">
              Review contractor-submitted work breakdown structures and lock schedule baselines
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
            {pendingBaselineProjects.length} Projects Pending
          </span>
        </div>

        {pendingBaselineProjects.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-xl border border-dashed border-[#a8c3de]">
            🎉 All registered project schedule baselines have been locked!
          </div>
        ) : (
          <div className="divide-y divide-[#e3e8ee]">
            {pendingBaselineProjects.map((proj, projIdx) => (
              <div key={`pending-base-${proj.id}-${projIdx}`} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50 p-2 rounded-xl transition-all">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold text-[#0d253d]">{proj.title}</h3>
                    <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {proj.code}
                    </span>
                    <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                      Pending Baseline Lock
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748d] font-mono mt-0.5">
                    Contractor: <strong className="text-slate-800">{proj.contractorName || "N/A"}</strong> · LOA: <strong className="text-slate-800">{proj.loaNumber || "N/A"}</strong> · Value: <strong className="text-slate-800">₹{(proj.contractValue || 0).toLocaleString("en-IN")}</strong>
                  </p>
                </div>
                <Link
                  href={`/projects/${proj.id}`}
                  className="bg-[#047857] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#065f46] transition-all flex items-center gap-1.5 shadow-2xs shrink-0 self-start md:self-auto"
                >
                  Review WBS & Lock Baseline <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mandatory Gate Approval Queue */}
      {gatePhasesPending.length > 0 && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-amber-600" />
                Mandatory Gate Approval Queue
              </h2>
              <p className="text-xs text-[#64748d]">
                Phases requiring Nodal Officer / Admin verification before downstream work can proceed
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              {gatePhasesPending.length} Mandatory Gates
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {gatePhasesPending.map((gate, gateIdx) => (
              <div key={`gate-phase-${gate.id}-${gateIdx}`} className="p-3.5 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-mono">
                    Phase #{gate.sequenceOrder} Mandatory Gate
                  </span>
                  <span className="text-[10px] text-amber-800 font-mono font-semibold">
                    {gate.projectCode}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-[#0d253d]">{gate.title}</h4>
                <p className="text-[10px] text-[#64748d]">Project: {gate.projectTitle}</p>
                <div className="pt-2 border-t border-amber-200/80 flex justify-end">
                  <Link
                    href={`/milestones`}
                    className="text-xs font-bold text-[#047857] hover:underline flex items-center gap-1"
                  >
                    Inspect Gate Sign-Off <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Project Execution Heatmap */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#047857]" />
              Active Project Execution Heatmap
            </h2>
            <p className="text-xs text-[#64748d]">
              Live status monitoring, sequence order tracking, and baseline alignment
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#e3e8ee]">
          {projects.map((proj, projIdx) => {
            const phases = proj.phases || [];
            const completedPhases = phases.filter((ph) => ph.status === "COMPLETED" || ph.status === "APPROVED").length;
            const progressPercent = phases.length > 0 ? Math.round((completedPhases / phases.length) * 100) : 0;

            return (
              <div key={`nodal-proj-${proj.id}-${projIdx}`} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 p-2 rounded-xl transition-all">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs font-bold text-[#0d253d]">{proj.title}</h3>
                    <PhaseStatusBadge status={proj.status} />
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                        proj.baselineLocked
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {proj.baselineLocked ? "Baseline Locked" : "Pending Lock"}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748d] font-mono">
                    Contract Value: <strong>₹{(proj.contractValue || 0).toLocaleString("en-IN")}</strong> · LOA: <strong>{proj.loaNumber || "N/A"}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-5 shrink-0 flex-wrap">
                  <div className="w-32 space-y-1">
                    <div className="flex justify-between text-[10px] text-[#64748d] font-mono font-semibold">
                      <span>Phases</span>
                      <span>{completedPhases}/{phases.length}</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#047857] transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <Link
                    href={`/projects/${proj.id}`}
                    className="text-xs font-semibold text-[#047857] hover:underline flex items-center gap-1"
                  >
                    View Details & PERT <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
