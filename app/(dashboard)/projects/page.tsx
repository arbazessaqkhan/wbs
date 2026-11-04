"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useProjects } from "@/hooks/use-projects";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";
import { FolderKanban, Plus, ArrowRight, Loader2, Archive } from "lucide-react";
import { format } from "date-fns";
import { can } from "@/lib/rbac";

import { useSession } from "@/lib/auth-client";

export default function ProjectsListPage() {
  const { data: projects = [], isLoading } = useProjects();
  const [userRole, setUserRole] = useState("NODAL_OFFICER");
  const { data: session } = useSession();

  useEffect(() => {
    const cookies = document.cookie.split(";").reduce((acc: any, cookie) => {
      const [key, val] = cookie.trim().split("=");
      if (key && val) acc[key] = decodeURIComponent(val);
      return acc;
    }, {});
    
    const activeRole = cookies.demo_role || (session?.user as any)?.role || "NODAL_OFFICER";
    setUserRole(activeRole);
  }, [session]);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
      </div>
    );
  }

  const canCreate = can(userRole, "createProject");

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            JKSPDC <span className="font-semibold text-emerald-700">Projects Registry</span>
          </h1>
          <p className="text-xs text-[#64748d]">All awarded works, LOA references, and lifecycle execution status</p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin?tab=archive&type=PROJECT"
            className="bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold px-3.5 py-2 rounded-full hover:bg-amber-100 transition-all shadow-xs flex items-center gap-1.5"
          >
            <Archive className="w-3.5 h-3.5 text-amber-700" />
            <span>Archived Projects Vault</span>
          </Link>

          {canCreate && (
            <Link
              href="/projects/new"
              className="bg-emerald-700 text-white text-xs font-medium px-4 py-2 rounded-full hover:bg-emerald-800 transition-all shadow-sm flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Initiate New Project
            </Link>
          )}
        </div>
      </div>

      <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
          <span className="text-xs font-semibold text-[#0d253d]">Awarded Works Catalog ({projects.length})</span>
        </div>

        {projects.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#64748d]">
            No projects registered yet.{canCreate ? ' Click "Initiate New Project" to create the first project shell.' : ""}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
                <tr>
                  <th className="p-4">Project Title & Code</th>
                  <th className="p-4">LOA Reference</th>
                  <th className="p-4">Contractor</th>
                  <th className="p-4">Contract Value</th>
                  <th className="p-4">Baseline Locked</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3e8ee]">
                {projects.map((proj) => (
                  <tr key={proj.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                    <td className="p-4">
                      <p className="font-semibold text-[#0d253d]">{proj.title}</p>
                      <span className="text-[10px] text-[#64748d] font-mono">{proj.code}</span>
                    </td>
                    <td className="p-4 text-[#64748d]">
                      <p className="font-medium text-[#0d253d]">{proj.loaNumber}</p>
                      <span className="text-[10px] font-tabular">
                        {proj.loaDate ? format(new Date(proj.loaDate), "MMM dd, yyyy") : "N/A"}
                      </span>
                    </td>
                    <td className="p-4 text-[#0d253d] font-medium">{proj.contractorName}</td>
                    <td className="p-4 font-tabular font-semibold text-[#0d253d]">
                      ₹{proj.contractValue.toLocaleString("en-IN")}
                    </td>
                    <td className="p-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          proj.baselineLocked
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {proj.baselineLocked ? "Locked" : "Pending Approval"}
                      </span>
                    </td>
                    <td className="p-4">
                      <PhaseStatusBadge status={proj.status} />
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/projects/${proj.id}`}
                        className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                      >
                        Inspect <ArrowRight className="w-3 h-3" />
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
