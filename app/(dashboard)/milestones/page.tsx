"use client";

import { useProjects } from "@/hooks/use-projects";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";
import { ShieldCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

export default function MilestonesPage() {
  const { data: projects = [], isLoading } = useProjects();

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#533afd] animate-spin" />
      </div>
    );
  }

  // Flatten milestones across projects
  const allMilestones = projects.flatMap((proj) =>
    (proj.phases || []).flatMap((phase) =>
      (phase.milestones || []).map((m) => ({
        ...m,
        projectTitle: proj.title,
        projectCode: proj.code,
        projectId: proj.id,
        phaseTitle: phase.title,
      }))
    )
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Project <span className="font-semibold text-[#533afd]">Milestones Registry</span>
          </h1>
          <p className="text-xs text-[#64748d]">All tracked milestones, target completion dates, and field verification status</p>
        </div>
      </div>

      <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
          <span className="text-xs font-semibold text-[#0d253d] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#533afd]" /> Monitored Milestones Across Projects ({allMilestones.length})
          </span>
        </div>

        {allMilestones.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#64748d]">
            No milestones registered across active projects.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
                <tr>
                  <th className="p-3">Milestone Title</th>
                  <th className="p-3">Project</th>
                  <th className="p-3">Phase</th>
                  <th className="p-3">Planned Date</th>
                  <th className="p-3">Site Eng Verified</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3e8ee]">
                {allMilestones.map((m) => (
                  <tr key={m.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                    <td className="p-3 font-semibold text-[#0d253d]">
                      {m.title}
                      {m.isGateMilestone && (
                        <span className="ml-2 text-[9px] bg-[#f5e9d4] text-[#9b6829] px-2 py-0.5 rounded-full font-bold">
                          GATE
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-[#64748d]">
                      <span className="font-medium text-[#0d253d]">{m.projectTitle}</span>
                      <span className="text-[10px] block font-mono">{m.projectCode}</span>
                    </td>
                    <td className="p-3 text-[#64748d]">{m.phaseTitle}</td>
                    <td className="p-3 font-tabular text-[#0d253d]">
                      {m.plannedDate ? format(new Date(m.plannedDate), "MMM dd, yyyy") : "N/A"}
                    </td>
                    <td className="p-3">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          m.verifiedBySiteEng ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {m.verifiedBySiteEng ? "Verified" : "Pending Site Check"}
                      </span>
                    </td>
                    <td className="p-3">
                      <PhaseStatusBadge status={m.status} />
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/projects/${m.projectId}`}
                        className="text-[#533afd] font-medium hover:underline"
                      >
                        Inspect Project
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
