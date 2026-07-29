"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import { HardHat, CheckCircle2, ShieldCheck, MapPin, ArrowRight } from "lucide-react";

interface SiteEngineerDashboardProps {
  projects: ProjectDTO[];
}

export function SiteEngineerDashboard({ projects }: SiteEngineerDashboardProps) {
  const ewsProjects = projects.filter((p) => p.isEwsProject);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Site Engineer <span className="font-semibold text-[#533afd]">Field Inspection Portal</span>
          </h1>
          <p className="text-xs text-[#64748d]">On-site physical progress verification, inspection logging, and Early Warning Systems (EWS) monitoring</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Site Projects Under Inspection</span>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">{projects.length}</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Pending Field Verifications</span>
          <p className="text-2xl font-bold font-tabular text-amber-600 mt-1">4</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">HEP / EWS Site Items Monitored</span>
          <p className="text-2xl font-bold font-tabular text-[#533afd] mt-1">{ewsProjects.length}</p>
        </div>
      </div>

      {/* Early Warning System (EWS) Field Status Section */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0d253d] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#ea2261]" />
            Hydro Electric Project (HEP) - Early Warning System (EWS) Checklist
          </h2>
        </div>

        <div className="space-y-4">
          {projects.map((proj) => (
            <div key={proj.id} className="p-4 border border-[#e3e8ee] rounded-xl bg-[#f6f9fc] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#0d253d]">{proj.title} ({proj.code})</h3>
                <span className="text-[10px] bg-[#533afd]/10 text-[#533afd] px-2.5 py-0.5 rounded-full font-bold">
                  EWS Active Tracking
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-white p-3 rounded-lg border border-[#e3e8ee]">
                <div className="flex items-center justify-between">
                  <span className="text-[#64748d]">Level Markings on Site</span>
                  <span className={`font-bold ${proj.ewsWaterMarked ? "text-emerald-600" : "text-amber-600"}`}>
                    {proj.ewsWaterMarked ? "Completed" : "Pending"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748d]">Automatic Hooter / Alarm System</span>
                  <span className={`font-bold ${proj.ewsHooterInstalled ? "text-emerald-600" : "text-amber-600"}`}>
                    {proj.ewsHooterInstalled ? "Installed" : "Pending"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748d]">Trigger Level Tested</span>
                  <span className={`font-bold ${proj.ewsTriggerTested ? "text-emerald-600" : "text-amber-600"}`}>
                    {proj.ewsTriggerTested ? "Verified Working" : "Not Tested"}
                  </span>
                </div>
              </div>

              <div className="flex justify-end">
                <Link
                  href={`/projects/${proj.id}`}
                  className="bg-[#533afd] text-white text-xs font-medium px-4 py-1.5 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-1"
                >
                  <HardHat className="w-3 h-3" /> Perform Site Inspection Verification
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
