"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import {
  HardHat,
  CheckCircle2,
  ShieldCheck,
  MapPin,
  ArrowRight,
  Clock,
  AlertCircle,
  FileCheck,
  Check,
  X,
} from "lucide-react";

interface SiteEngineerDashboardProps {
  projects: ProjectDTO[];
}

export function SiteEngineerDashboard({ projects }: SiteEngineerDashboardProps) {
  const ewsProjects = projects.filter((p) => p.isEwsProject || p.ewsWaterMarked !== undefined);

  // Collect sub-stage steps awaiting site engineer verification
  const pendingVerifications = projects.flatMap((p) =>
    (p.phases || []).flatMap((ph: any) =>
      (ph.milestones || [])
        .filter((m: any) => !m.verifiedBySiteEng)
        .map((m: any) => ({
          ...m,
          projectTitle: p.title,
          projectId: p.id,
          projectCode: p.code,
          phaseTitle: ph.title,
          phaseSequence: ph.sequenceOrder,
        }))
    )
  );

  const totalMilestonesCount = projects.reduce((total, p) => {
    return total + (p.phases || []).flatMap((ph: any) => ph.milestones || []).length;
  }, 0);

  const verifiedMilestonesCount = projects.reduce((total, p) => {
    return (
      total +
      (p.phases || [])
        .flatMap((ph: any) => ph.milestones || [])
        .filter((m: any) => m.verifiedBySiteEng).length
    );
  }, 0);

  return (
    <div className="space-y-8 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#e3e8ee] p-6 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-[#533afd]/10 text-[#533afd] text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border border-[#533afd]/20">
              Field Operations Portal
            </span>
            <span className="text-xs text-[#64748d]">Site Engineer & Quality Inspector Workspace</span>
          </div>
          <h1 className="text-xl font-bold text-[#0d253d] mt-1">
            Site Engineer Field Inspection & Verification Portal
          </h1>
          <p className="text-xs text-[#64748d] mt-0.5">
            Physical on-site sub-stage verification, quality inspection logging, and Hydro-Electric Early Warning System (EWS) safety compliance
          </p>
        </div>
      </div>

      {/* Field Operations KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-[#533afd] transition-all">
          <div className="flex items-center justify-between text-[#64748d]">
            <span className="text-[10px] uppercase font-bold tracking-wider">Site Projects Monitored</span>
            <HardHat className="w-4 h-4 text-[#533afd]" />
          </div>
          <p className="text-2xl font-extrabold font-mono text-[#0d253d] mt-2">{projects.length}</p>
          <span className="text-[10px] text-[#64748d] block mt-1">Active Site Locations</span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-amber-500 transition-all">
          <div className="flex items-center justify-between text-[#64748d]">
            <span className="text-[10px] uppercase font-bold tracking-wider">Pending Field Verifications</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold font-mono text-amber-600 mt-2">{pendingVerifications.length}</p>
          <span className="text-[10px] text-amber-700 font-semibold block mt-1">
            Sub-stages Awaiting On-Site Check
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-emerald-500 transition-all">
          <div className="flex items-center justify-between text-[#64748d]">
            <span className="text-[10px] uppercase font-bold tracking-wider">Verified Sub-Stages</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold font-mono text-emerald-600 mt-2">
            {verifiedMilestonesCount} / {totalMilestonesCount}
          </p>
          <span className="text-[10px] text-emerald-700 font-semibold block mt-1">
            {totalMilestonesCount > 0 ? Math.round((verifiedMilestonesCount / totalMilestonesCount) * 100) : 0}% Field Verification Rate
          </span>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs hover:border-blue-500 transition-all">
          <div className="flex items-center justify-between text-[#64748d]">
            <span className="text-[10px] uppercase font-bold tracking-wider">HEP EWS Active Sites</span>
            <MapPin className="w-4 h-4 text-[#ea2261]" />
          </div>
          <p className="text-2xl font-extrabold font-mono text-blue-700 mt-2">{ewsProjects.length}</p>
          <span className="text-[10px] text-blue-700 font-semibold block mt-1">
            Safety & Warning Checklists Tracked
          </span>
        </div>
      </div>

      {/* Pending Field Inspection Queue */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <HardHat className="w-5 h-5 text-amber-600" />
              Pending Sub-Stage Field Verification Queue
            </h2>
            <p className="text-xs text-[#64748d]">
              Sub-stage execution steps requiring physical site engineer inspection & sign-off
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
            {pendingVerifications.length} Sub-stages Pending Check
          </span>
        </div>

        {pendingVerifications.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-xl border border-dashed border-[#a8c3de]">
            🎉 All sub-stage execution steps have been physically verified on site!
          </div>
        ) : (
          <div className="divide-y divide-[#e3e8ee]">
            {pendingVerifications.slice(0, 10).map((item: any, itemIdx: number) => (
              <div key={`site-verify-${item.id}-${itemIdx}`} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50 p-2 rounded-xl transition-all">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold bg-[#1c1e54] text-white px-2 py-0.5 rounded font-mono">
                      Phase #{item.phaseSequence}
                    </span>
                    <h3 className="text-xs font-bold text-[#0d253d]">{item.title}</h3>
                    <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded border border-amber-200">
                      Pending Site Check
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748d] font-mono">
                    Project: <strong className="text-slate-800">{item.projectTitle}</strong> · Phase: <strong className="text-slate-800">{item.phaseTitle}</strong>
                  </p>
                </div>

                <Link
                  href={`/projects/${item.projectId}`}
                  className="bg-[#533afd] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#4434d4] transition-all flex items-center gap-1.5 shadow-2xs shrink-0 self-start md:self-auto"
                >
                  <HardHat className="w-3.5 h-3.5" /> Inspect & Sign-off on Site <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Early Warning System (EWS) Field Checklist */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#ea2261]" />
              Hydro Electric Project (HEP) - Early Warning System (EWS) Safety Checklist
            </h2>
            <p className="text-xs text-[#64748d]">
              Monitor site-level safety markings, alarm hooters, and flood trigger testing
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {projects.map((proj, projIdx) => (
            <div key={`site-proj-${proj.id}-${projIdx}`} className="p-4 border border-[#e3e8ee] rounded-xl bg-[#f8fafc] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-[#0d253d]">{proj.title}</h3>
                  <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-200/70 px-2 py-0.5 rounded border border-slate-300">
                    {proj.code}
                  </span>
                </div>
                <span className="text-[10px] bg-indigo-50 text-[#533afd] px-2.5 py-0.5 rounded-full font-bold border border-indigo-200">
                  EWS Field Monitoring Active
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-white p-3.5 rounded-xl border border-[#e3e8ee]">
                <div className="flex items-center justify-between">
                  <span className="text-[#64748d] font-semibold">Level Markings on Site</span>
                  <span className={`font-mono font-bold px-2 py-0.5 rounded text-[10px] border flex items-center gap-1 ${
                    proj.ewsWaterMarked ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    {proj.ewsWaterMarked ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-amber-600" />}
                    {proj.ewsWaterMarked ? "Completed" : "Pending"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[#64748d] font-semibold">Automatic Hooter / Alarm</span>
                  <span className={`font-mono font-bold px-2 py-0.5 rounded text-[10px] border flex items-center gap-1 ${
                    proj.ewsHooterInstalled ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    {proj.ewsHooterInstalled ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-amber-600" />}
                    {proj.ewsHooterInstalled ? "Installed" : "Pending"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[#64748d] font-semibold">Trigger Level Tested</span>
                  <span className={`font-mono font-bold px-2 py-0.5 rounded text-[10px] border flex items-center gap-1 ${
                    proj.ewsTriggerTested ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    {proj.ewsTriggerTested ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-amber-600" />}
                    {proj.ewsTriggerTested ? "Verified Working" : "Not Tested"}
                  </span>
                </div>
              </div>

              <div className="flex justify-end">
                <Link
                  href={`/projects/${proj.id}`}
                  className="bg-[#533afd] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#4434d4] transition-all flex items-center gap-1.5 shadow-2xs"
                >
                  <HardHat className="w-3.5 h-3.5" /> Perform Site Inspection & Verification
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
