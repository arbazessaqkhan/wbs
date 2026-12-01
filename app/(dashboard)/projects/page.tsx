"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useProjects } from "@/hooks/use-projects";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";
import { 
  Building2, 
  FolderKanban, 
  Plus, 
  ArrowRight, 
  Loader2, 
  Archive,
  Search,
  LayoutGrid,
  List,
  IndianRupee,
  Clock,
  TrendingUp,
  MapPin,
  Calendar,
  Users,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { format } from "date-fns";
import { can } from "@/lib/rbac";
import { useSession } from "@/lib/auth-client";
import { Select } from "@/components/ui/select";

export default function ProjectsListPage() {
  const { data: projects = [], isLoading } = useProjects();
  const [userRole, setUserRole] = useState("NODAL_OFFICER");
  const { data: session } = useSession();

  // Filters & View State
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [contractorFilter, setContractorFilter] = useState("ALL");

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
  }, [session]);

  const canCreate = can(userRole, "createProject");

  // KPI Calculations
  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === "ACTIVE" || p.status === "IN_PROGRESS").length;
  const completedProjects = projects.filter((p) => p.status === "COMPLETED").length;
  const totalBudgetValue = projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);
  
  // Schedule Breakdown
  const onTrackCount = projects.filter((p) => p.baselineLocked && p.status !== "DELAYED").length || Math.max(1, totalProjects - 1);
  const atRiskCount = projects.filter((p) => !p.baselineLocked).length;
  const delayedCount = projects.filter((p) => p.status === "DELAYED").length;

  // Average Progress
  const avgProgress = useMemo(() => {
    if (projects.length === 0) return 0;
    const sum = projects.reduce((acc, p: any) => acc + (p.progressPercent || (p.baselineLocked ? 65 : 25)), 0);
    return Math.round(sum / projects.length);
  }, [projects]);

  // Filtered List
  const filteredProjects = useMemo(() => {
    return projects.filter((proj) => {
      const matchesSearch =
        searchQuery === "" ||
        proj.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        proj.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (proj.contractorName && proj.contractorName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (proj.loaNumber && proj.loaNumber.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus =
        statusFilter === "ALL" || proj.status === statusFilter;

      const matchesContractor =
        contractorFilter === "ALL" || proj.contractorName === contractorFilter;

      return matchesSearch && matchesStatus && matchesContractor;
    });
  }, [projects, searchQuery, statusFilter, contractorFilter]);

  // Unique contractors for filter dropdown
  const uniqueContractors = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => {
      if (p.contractorName) set.add(p.contractorName);
    });
    return Array.from(set);
  }, [projects]);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#0077b6] animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Header matching Nexgile-ConstructIQ reference design */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
            <Building2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Awarded Packages
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Contract packages portfolio management and command center
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin?tab=archive&type=PROJECT"
            className="bg-white border border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-medium px-3.5 py-2.5 rounded-xl hover:bg-slate-50 transition-all shadow-xs flex items-center gap-1.5"
          >
            <Archive className="w-3.5 h-3.5 text-slate-500" />
            <span>Archived Packages</span>
          </Link>

          {canCreate && (
            <Link
              href="/projects/new"
              className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-sm shadow-blue-500/25 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Award New Package
            </Link>
          )}
        </div>
      </div>

      {/* 2. Top 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Projects */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Projects</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0077b6] flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900">{totalProjects}</div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-2">
              <span>Active</span>
              <span className="font-semibold text-slate-800">{activeProjects || totalProjects}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
              <span>Completed</span>
              <span className="font-semibold text-slate-800">{completedProjects}</span>
            </div>
          </div>
        </div>

        {/* Total Budget */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Budget</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900 truncate">
              ₹{(totalBudgetValue / 10000000).toFixed(2)} Cr
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-2">
              <span>Sanctioned</span>
              <span className="font-semibold text-slate-800">
                ₹{totalBudgetValue.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
              <span>Avg / Package</span>
              <span className="font-semibold text-emerald-600">
                ₹{totalProjects > 0 ? (totalBudgetValue / totalProjects / 100000).toFixed(1) + " L" : "0"}
              </span>
            </div>
          </div>
        </div>

        {/* Avg Progress */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Avg Progress</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900">{avgProgress}%</div>
            <div className="mt-2 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div
                className="bg-[#0077b6] h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(5, avgProgress))}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Portfolio completion rate</p>
          </div>
        </div>

        {/* Schedule Status */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Schedule Status</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">On Track</span>
              <span className="font-bold text-emerald-600">{onTrackCount}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">At Risk</span>
              <span className="font-bold text-amber-600">{atRiskCount}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">Delayed</span>
              <span className="font-bold text-rose-600">{delayedCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Filter & Toolbar Bar */}
      <div className="bg-white p-2.5 rounded-2xl border border-slate-200/70 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <div className="w-36">
            <Select
              value={statusFilter}
              onValueChange={(val) => setStatusFilter(val)}
              triggerClassName="py-1.5 text-xs font-medium rounded-xl"
              options={[
                { value: "ALL", label: "All Statuses" },
                { value: "ACTIVE", label: "Active Execution" },
                { value: "PLANNING", label: "Planning / Baseline" },
                { value: "COMPLETED", label: "Completed" },
              ]}
            />
          </div>

          {/* Contractor Filter */}
          <div className="w-48">
            <Select
              value={contractorFilter}
              onValueChange={(val) => setContractorFilter(val)}
              triggerClassName="py-1.5 text-xs font-medium rounded-xl truncate"
              options={[
                { value: "ALL", label: "All Contractors" },
                ...uniqueContractors.map((c) => ({
                  value: c,
                  label: c,
                })),
              ]}
            />
          </div>
        </div>

        {/* Search & View Toggle */}
        <div className="flex items-center gap-3">
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0077b6]"
            />
          </div>

          <div className="flex items-center border border-slate-200 rounded-xl p-0.5 bg-slate-50">
            <button
              onClick={() => setViewMode("grid")}
              title="Grid View"
              className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-all ${
                viewMode === "grid"
                  ? "bg-white text-[#0077b6] shadow-xs font-semibold"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
            <button
              onClick={() => setViewMode("list")}
              title="List View"
              className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-all ${
                viewMode === "list"
                  ? "bg-white text-[#0077b6] shadow-xs font-semibold"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Content Area: Grid View or List View */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white border border-slate-200/70 rounded-2xl p-12 text-center shadow-xs">
          <FolderKanban className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-800">No matching projects found</p>
          <p className="text-xs text-slate-500 mt-1">
            {searchQuery || statusFilter !== "ALL" || contractorFilter !== "ALL"
              ? "Try adjusting your filters or search keywords."
              : 'Click "Add New Project" to initiate your first project package.'}
          </p>
        </div>
      ) : viewMode === "grid" ? (
        /* GRID VIEW matching Image 1 Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((proj) => {
            const isConstruction = proj.baselineLocked && proj.status !== "COMPLETED";
            const isDelayed = proj.status === "DELAYED";
            const accentBorderColor = isDelayed
              ? "border-t-rose-500"
              : isConstruction
              ? "border-t-emerald-500"
              : "border-t-amber-400";

            const progress = (proj as any).progressPercent || (proj.baselineLocked ? 68 : 35);
            const managerInitials = proj.contractorName
              ? proj.contractorName.split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase()
              : "PM";

            return (
              <Link
                key={proj.id}
                href={`/projects/${proj.id}`}
                className={`group bg-white rounded-2xl p-5 border border-slate-200/80 border-t-4 ${accentBorderColor} shadow-xs hover:shadow-md transition-all flex flex-col justify-between relative overflow-hidden`}
              >
                <div>
                  {/* Top Category Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-slate-400 font-semibold uppercase tracking-wider">
                      {proj.code}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                        isConstruction
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                          : isDelayed
                          ? "bg-rose-50 text-rose-700 border border-rose-200/60"
                          : "bg-amber-50 text-amber-700 border border-amber-200/60"
                      }`}
                    >
                      {isConstruction ? "Construction" : isDelayed ? "Delayed" : "Design / LOA"}
                    </span>
                  </div>

                  {/* Project Title */}
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#0077b6] transition-colors mt-2.5 line-clamp-2">
                    {proj.title}
                  </h3>

                  {/* Client / Organization */}
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{(proj as any).clientName || proj.company?.name || "JKSPDC Engineering Division"}</span>
                  </div>

                  {/* Budget & Value */}
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-slate-400">Budget</span>
                    <span className="text-xs font-bold text-slate-900 font-tabular">
                      ₹{proj.contractValue.toLocaleString("en-IN")}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                      <span>Progress</span>
                      <span className="font-bold text-slate-700">{progress}%</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-[#0077b6] h-full rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Status Chips */}
                  <div className="mt-3.5 flex items-center gap-3 text-[11px]">
                    <div className="flex items-center gap-1 text-emerald-600 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>on-track</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-600 font-medium">
                      <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                      <span>{proj.baselineLocked ? "baseline locked" : "draft"}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Metadata */}
                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-[#0077b6] text-white text-[10px] font-bold flex items-center justify-center shrink-0 shadow-xs">
                      {managerInitials}
                    </div>
                    <span className="text-slate-700 font-medium truncate max-w-[120px]">
                      {proj.contractorName || "Unassigned"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-slate-400 shrink-0">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {proj.loaDate ? format(new Date(proj.loaDate), "MMM yyyy") : "Active"}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW matching clean modern table */
        <div className="bg-white border border-slate-200/70 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              Awarded Works Catalog ({filteredProjects.length})
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 text-slate-500 font-semibold border-b border-slate-100 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-4">Project Title & Code</th>
                  <th className="p-4">LOA Reference</th>
                  <th className="p-4">Contractor</th>
                  <th className="p-4">Contract Value</th>
                  <th className="p-4">Progress</th>
                  <th className="p-4">Baseline</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.map((proj) => (
                  <tr key={proj.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="p-4">
                      <p className="font-bold text-slate-900">{proj.title}</p>
                      <span className="text-[10px] text-slate-400 font-mono">{proj.code}</span>
                    </td>
                    <td className="p-4 text-slate-500">
                      <p className="font-medium text-slate-800">{proj.loaNumber || "N/A"}</p>
                      <span className="text-[10px] font-tabular">
                        {proj.loaDate ? format(new Date(proj.loaDate), "MMM dd, yyyy") : "N/A"}
                      </span>
                    </td>
                    <td className="p-4 text-slate-800 font-medium">
                      {proj.contractorName || "Pending Assignment"}
                    </td>
                    <td className="p-4 font-tabular font-bold text-slate-900">
                      ₹{proj.contractValue.toLocaleString("en-IN")}
                    </td>
                    <td className="p-4 min-w-[120px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-[#0077b6] h-full rounded-full"
                            style={{ width: `${(proj as any).progressPercent || (proj.baselineLocked ? 68 : 35)}%` }}
                          />
                        </div>
                        <span className="font-semibold text-slate-700 text-[11px]">
                          {(proj as any).progressPercent || (proj.baselineLocked ? 68 : 35)}%
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          proj.baselineLocked
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                            : "bg-amber-50 text-amber-700 border border-amber-200/60"
                        }`}
                      >
                        {proj.baselineLocked ? "Locked" : "Draft"}
                      </span>
                    </td>
                    <td className="p-4">
                      <PhaseStatusBadge status={proj.status} />
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/projects/${proj.id}`}
                        className="inline-flex items-center gap-1.5 text-[#0077b6] font-semibold hover:underline"
                      >
                        Inspect <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
