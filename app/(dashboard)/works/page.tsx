"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWorks, useUnlinkedProjects } from "@/hooks/use-works";
import { WorkStatusBadge } from "@/components/works/work-status-badge";
import { useSession } from "@/lib/auth-client";
import {
  Briefcase,
  Plus,
  ArrowRight,
  Loader2,
  Search,
  Filter,
  Building2,
  Users,
  Layers,
  MapPin,
  FileText,
  AlertCircle,
  ExternalLink,
  Link as LinkIcon,
  CheckCircle2,
  FolderKanban,
  IndianRupee,
  Clock,
  TrendingUp,
  LayoutGrid,
  List as ListIcon,
} from "lucide-react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";

export default function WorksRegisterPage() {
  const { data: session } = useSession();
  const [userRole, setUserRole] = useState("NODAL_OFFICER");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedWorkType, setSelectedWorkType] = useState("ALL");
  const [selectedUnit, setSelectedUnit] = useState("ALL");
  const [myAssignedOnly, setMyAssignedOnly] = useState(false);
  const [showUnlinkedModal, setShowUnlinkedModal] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [orgUnits, setOrgUnits] = useState<any[]>([]);

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
  }, [session]);

  useEffect(() => {
    fetch("/api/organization-units")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setOrgUnits(data);
      })
      .catch((err) => console.error("Failed to load org units", err));
  }, []);

  const {
    data: works = [],
    isLoading,
    refetch,
  } = useWorks({
    search: searchTerm,
    status: selectedStatus,
    workType: selectedWorkType,
    owningUnitId: selectedUnit,
    myAssigned: myAssignedOnly,
  });

  const { data: unlinkedProjects = [], refetch: refetchUnlinked } = useUnlinkedProjects();

  const canCreateWork = userRole === "ADMIN" || userRole === "NODAL_OFFICER";
  const isInternal = userRole !== "CONTRACTOR";

  const statusOptions = [
    { value: "ALL", label: "All Statuses" },
    { value: "DRAFT", label: "Draft" },
    { value: "PROPOSED", label: "Proposed" },
    { value: "UNDER_REVIEW", label: "Under Review" },
    { value: "APPROVED", label: "Approved" },
    { value: "ACTIVE", label: "Active" },
    { value: "ON_HOLD", label: "On Hold" },
    { value: "COMPLETED", label: "Completed" },
    { value: "CLOSED", label: "Closed" },
    { value: "CANCELLED", label: "Cancelled" },
  ];

  const workTypeLabels: Record<string, string> = {
    CAPITAL_WORKS: "Capital Works",
    OPERATIONS_MAINTENANCE: "O&M / Maintenance",
    INFRASTRUCTURE: "Civil Infrastructure",
    ELECTRICAL_SITC: "Electrical & SITC",
    IT_TELECOM: "IT & Telecom",
    HYDRO_EWS: "Hydro / EWS",
    DEPARTMENTAL: "Departmental / Internal",
  };

  // Aggregate KPI stats
  const totalWorksCount = works.length;
  const activeWorksCount = works.filter((w) => w.status === "ACTIVE" || w.status === "APPROVED").length;
  const completedWorksCount = works.filter((w) => w.status === "COMPLETED" || w.status === "CLOSED").length;
  const underReviewCount = works.filter((w) => w.status === "UNDER_REVIEW" || w.status === "PROPOSED").length;
  const draftCount = works.filter((w) => w.status === "DRAFT").length;
  const totalSanctionedEstimate = works.reduce((sum, w) => sum + (w.approvedEstimate || 0), 0);
  const totalPackagesAcrossWorks = works.reduce((sum, w) => sum + (w.projects?.length || w.packageCount || 0), 0);

  return (
    <div className="space-y-6 font-sans pb-32">
      {/* Feature Header matching Image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Central Works Register</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Authoritative master register of all business undertakings, sanctions, tenders, and awarded packages
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isInternal && (
            <button
              onClick={() => setShowUnlinkedModal(true)}
              className="border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <LinkIcon className="w-3.5 h-3.5 text-[#0077b6]" />
              <span>Unlinked Projects ({unlinkedProjects.length})</span>
            </button>
          )}

          {canCreateWork && (
            <Link
              href="/works/new"
              className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-sm shadow-blue-500/20 flex items-center gap-2 cursor-pointer active:translate-y-px"
            >
              <Plus className="w-4 h-4" /> Register New Work
            </Link>
          )}
        </div>
      </div>

      {/* 4 Stat KPI Cards matching Image 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Works */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">Total Works</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight">{totalWorksCount}</div>
          <div className="text-[11px] text-slate-500 mt-3 flex items-center justify-between">
            <span>Active: <strong className="text-slate-800">{activeWorksCount}</strong></span>
            <span>Completed: <strong className="text-slate-800">{completedWorksCount}</strong></span>
          </div>
        </div>

        {/* Card 2: Total Sanctioned Estimate */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">Total Sanctioned Budget</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight">
            ₹{(totalSanctionedEstimate / 10000000).toFixed(2)} <span className="text-base font-normal text-slate-500">Cr</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 flex items-center justify-between">
            <span>Raw: ₹{totalSanctionedEstimate.toLocaleString("en-IN")}</span>
          </div>
        </div>

        {/* Card 3: Execution Packages */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">Awarded Packages</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight">{totalPackagesAcrossWorks}</div>
          <div className="text-[11px] text-slate-500 mt-3 flex items-center justify-between">
            <span>Under Works: <strong className="text-slate-800">{works.filter(w => (w.projects?.length || 0) > 0).length}</strong></span>
            <span>Unlinked: <strong className="text-amber-600">{unlinkedProjects.length}</strong></span>
          </div>
        </div>

        {/* Card 4: Governance Pipeline */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">Review Pipeline</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight">
            {underReviewCount + draftCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-3 flex items-center justify-between">
            <span>Under Review: <strong className="text-amber-600">{underReviewCount}</strong></span>
            <span>Draft: <strong className="text-slate-600">{draftCount}</strong></span>
          </div>
        </div>
      </div>

      {/* Filter and View Toolbar matching Image 1 */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {/* Status Filter */}
            <div className="w-44">
              <Select
                value={selectedStatus}
                onValueChange={(val) => setSelectedStatus(val)}
                options={statusOptions}
                triggerClassName="py-2 text-xs font-semibold rounded-xl"
              />
            </div>

            {/* Work Type Filter */}
            <div className="w-44">
              <Select
                value={selectedWorkType}
                onValueChange={(val) => setSelectedWorkType(val)}
                options={[
                  { value: "ALL", label: "All Categories" },
                  { value: "CAPITAL_WORKS", label: "Capital Works" },
                  { value: "OPERATIONS_MAINTENANCE", label: "O&M / Maintenance" },
                  { value: "INFRASTRUCTURE", label: "Civil Infrastructure" },
                  { value: "ELECTRICAL_SITC", label: "Electrical & SITC" },
                  { value: "DEPARTMENTAL", label: "Departmental / Internal" },
                  { value: "HYDRO_EWS", label: "Hydro / EWS" },
                  { value: "IT_TELECOM", label: "IT & Telecom" },
                ]}
                triggerClassName="py-2 text-xs font-semibold rounded-xl"
              />
            </div>

            {/* Owning Unit Filter */}
            <div className="w-48">
              <Select
                value={selectedUnit}
                onValueChange={(val) => setSelectedUnit(val)}
                options={[
                  { value: "ALL", label: "All Owning Units" },
                  ...orgUnits.map((u) => ({
                    value: u.id,
                    label: `${u.name} (${u.code})`,
                  })),
                ]}
                triggerClassName="py-2 text-xs font-semibold rounded-xl"
              />
            </div>

            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search works, reference, tenders, packages..."
                className="w-full bg-[#f4f7fa] border border-slate-200/80 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#0077b6]"
              />
            </div>
          </div>

          {/* Grid / List Switcher */}
          <div className="flex items-center gap-1.5 self-end md:self-auto shrink-0 border border-slate-200/80 rounded-xl p-1 bg-[#f4f7fa]">
            <button
              onClick={() => setViewMode("grid")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === "grid"
                  ? "bg-white text-[#0077b6] shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Grid
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === "list"
                  ? "bg-white text-[#0077b6] shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" /> List
            </button>
          </div>
        </div>

        {/* Quick Filter Buttons & My Assigned */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mr-1">Quick Views:</span>
            {[
              { label: "All Works", status: "ALL" },
              { label: "Active Execution", status: "ACTIVE" },
              { label: "Awaiting Review", status: "UNDER_REVIEW" },
              { label: "Approved", status: "APPROVED" },
              { label: "Draft Shells", status: "DRAFT" },
              { label: "Completed", status: "COMPLETED" },
            ].map((qv) => (
              <button
                key={qv.label}
                onClick={() => setSelectedStatus(qv.status)}
                className={`text-[10px] font-semibold px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                  selectedStatus === qv.status
                    ? "bg-[#0077b6] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {qv.label}
              </button>
            ))}
          </div>

          {isInternal && (
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={myAssignedOnly}
                onChange={(e) => setMyAssignedOnly(e.target.checked)}
                className="w-3.5 h-3.5 rounded text-[#0077b6] focus:ring-[#0077b6]"
              />
              <span>My Assigned Works Only</span>
            </label>
          )}
        </div>
      </div>

      {/* Main Works Catalog Content */}
      {isLoading ? (
        <div className="min-h-[300px] flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#0077b6] animate-spin" />
        </div>
      ) : works.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-16 text-center space-y-3 shadow-xs">
          <Briefcase className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900">No Works Found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            No registered works match your current filters. Clear filters or initiate a new work record to start tracking.
          </p>
          {canCreateWork && (
            <Link
              href="/works/new"
              className="inline-flex items-center gap-1.5 bg-[#0077b6] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#00669e] transition-all shadow-sm shadow-blue-500/20"
            >
              <Plus className="w-3.5 h-3.5" /> Register First Work
            </Link>
          )}
        </div>
      ) : viewMode === "grid" ? (
        /* 3-Column Card Grid matching Image 1 */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {works.map((w) => {
            const primaryAssignment = w.assignments?.find((a) => a.isPrimary && a.isActive);
            const tenderCount = w.tenderLinks?.length || 0;
            const packageCount = w.projects?.length || 0;
            const primaryLocation = w.locations && w.locations.length > 0 ? w.locations[0].name : null;
            const otherLocationsCount = w.locations && w.locations.length > 1 ? w.locations.length - 1 : 0;

            const isSuccessStatus = w.status === "ACTIVE" || w.status === "APPROVED" || w.status === "COMPLETED";
            const isWarningStatus = w.status === "UNDER_REVIEW" || w.status === "PROPOSED" || w.status === "DRAFT";
            const topBorderColor = isSuccessStatus
              ? "border-t-4 border-t-emerald-500"
              : isWarningStatus
              ? "border-t-4 border-t-amber-400"
              : "border-t-4 border-t-rose-400";

            return (
              <div
                key={w.id}
                className={`bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden ${topBorderColor}`}
              >
                <div className="p-5 space-y-4">
                  {/* Top row: Title and Status pill */}
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/works/${w.id}`}
                      className="font-bold text-slate-900 text-sm hover:text-[#0077b6] transition-colors line-clamp-2"
                    >
                      {w.title}
                    </Link>
                    <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {workTypeLabels[w.workType] || w.workType}
                    </span>
                  </div>

                  {/* Ref & Owning Unit */}
                  <div className="text-xs text-slate-500 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                        {w.workReference}
                      </span>
                      <span className="truncate">{w.owningUnit?.name || "Corporate Unit"}</span>
                    </div>
                    {primaryLocation && (
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 pt-0.5">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {primaryLocation} {otherLocationsCount > 0 && `(+${otherLocationsCount})`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Budget & Approved Estimate */}
                  <div className="pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Sanctioned Estimate</span>
                      <span className="font-bold text-slate-900 font-tabular">
                        {w.approvedEstimate ? `₹${w.approvedEstimate.toLocaleString("en-IN")}` : "Under Estimate"}
                      </span>
                    </div>
                  </div>

                  {/* Tenders and Packages Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold bg-sky-50 text-[#0077b6] border border-sky-200/80 px-2 py-0.5 rounded-lg">
                      {tenderCount} {tenderCount === 1 ? "Tender" : "Tenders"}
                    </span>
                    <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2 py-0.5 rounded-lg">
                      {packageCount} {packageCount === 1 ? "Package" : "Packages"}
                    </span>
                    <WorkStatusBadge status={w.status} />
                  </div>
                </div>

                {/* Footer with Officer Avatar and Action Link */}
                <div className="p-4 bg-[#f8fafc] border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2 truncate">
                    <div className="w-7 h-7 rounded-full bg-[#0077b6] text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                      {primaryAssignment?.user?.name ? primaryAssignment.user.name.charAt(0).toUpperCase() : "U"}
                    </div>
                    <div className="truncate">
                      <span className="text-xs font-semibold text-slate-800 block truncate">
                        {primaryAssignment?.user?.name || "Unassigned"}
                      </span>
                      <span className="text-[10px] text-slate-400 block truncate">
                        {primaryAssignment?.assignmentRole || "Nodal Incharge"}
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/works/${w.id}`}
                    className="text-xs font-semibold text-[#0077b6] hover:text-[#00669e] flex items-center gap-1 shrink-0 ml-2"
                  >
                    <span>View Work</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List Table View */
        <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200/80 bg-[#f8fafc] flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              Registered Works Catalog ({works.length})
            </span>
            <span className="text-[10px] text-slate-500">Showing authorized records for {userRole.replace("_", " ")}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-slate-500 font-medium border-b border-slate-200/80">
                <tr>
                  <th className="p-4">Work Title & Reference</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Owning Unit</th>
                  <th className="p-4">Responsible Officer</th>
                  <th className="p-4">Tenders & Packages</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {works.map((w) => {
                  const primaryAssignment = w.assignments?.find((a) => a.isPrimary && a.isActive);
                  const tenderCount = w.tenderLinks?.length || 0;
                  const packageCount = w.projects?.length || 0;
                  const primaryLocation = w.locations && w.locations.length > 0 ? w.locations[0].name : null;
                  const otherLocationsCount = w.locations && w.locations.length > 1 ? w.locations.length - 1 : 0;

                  return (
                    <tr key={w.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                      {/* Work Title & Reference */}
                      <td className="p-4 max-w-xs">
                        <Link
                          href={`/works/${w.id}`}
                          className="font-bold text-[#0d253d] hover:text-emerald-700 hover:underline block leading-snug"
                        >
                          {w.title}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded font-mono font-semibold">
                            {w.workReference}
                          </span>
                          {primaryLocation && (
                            <span className="text-[10px] text-slate-500 flex items-center gap-0.5 truncate">
                              <MapPin className="w-2.5 h-2.5 shrink-0 text-slate-400" />
                              {primaryLocation}
                              {otherLocationsCount > 0 && ` (+${otherLocationsCount})`}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="p-4">
                        <span className="text-xs text-[#0d253d] font-semibold block">
                          {workTypeLabels[w.workType] || w.workType}
                        </span>
                        {w.priority && (
                          <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">
                            Priority: {w.priority}
                          </span>
                        )}
                      </td>

                      {/* Owning Unit */}
                      <td className="p-4">
                        <p className="font-semibold text-[#0d253d] text-xs">
                          {w.owningUnit?.name || "Unassigned Unit"}
                        </p>
                        <span className="text-[10px] text-[#64748d] font-mono">
                          {w.owningUnit?.code} · {w.owningUnit?.type}
                        </span>
                      </td>

                      {/* Responsible Officer */}
                      <td className="p-4">
                        {primaryAssignment ? (
                          <div>
                            <p className="font-semibold text-[#0d253d] text-xs">
                              {primaryAssignment.user?.name}
                            </p>
                            <span className="text-[10px] text-[#64748d]">
                              {primaryAssignment.assignmentRole}
                            </span>
                            {primaryAssignment.user?.postings && primaryAssignment.user.postings.length > 0 && (
                              <span className="text-[9px] text-emerald-700 block font-mono">
                                Posted: {primaryAssignment.user.postings[0].orgUnit?.name}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No primary officer</span>
                        )}
                      </td>

                      {/* Tenders & Packages */}
                      <td className="p-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200 px-2 py-0.5 rounded-full">
                              {tenderCount} {tenderCount === 1 ? "Tender" : "Tenders"}
                            </span>
                            <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                              {packageCount} {packageCount === 1 ? "Package" : "Packages"}
                            </span>
                          </div>

                          {packageCount > 0 && (
                            <div className="pt-1">
                              {w.projects?.slice(0, 2).map((pkg) => (
                                <span key={pkg.id} className="text-[10px] text-[#64748d] block truncate max-w-[180px]">
                                  • {pkg.code} ({pkg.contractorName})
                                </span>
                              ))}
                              {packageCount > 2 && (
                                <span className="text-[9px] text-slate-400 font-semibold">
                                  +{packageCount - 2} more packages
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="p-4">
                        <WorkStatusBadge status={w.status} size="sm" />
                      </td>

                      {/* Action */}
                      <td className="p-4 text-right">
                        <Link
                          href={`/works/${w.id}`}
                          className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline text-xs"
                        >
                          Workspace <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Unlinked Projects Modal */}
      {showUnlinkedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                  <LinkIcon className="w-5 h-5 text-amber-600" />
                  Unlinked Existing Projects Queue ({unlinkedProjects.length})
                </h3>
                <p className="text-xs text-[#64748d]">
                  Legacy awarded contracts that do not have a parent Work record assigned yet.
                </p>
              </div>
              <button
                onClick={() => setShowUnlinkedModal(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3">
              {unlinkedProjects.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748d]">
                  All existing Projects have been linked to parent Works! No unlinked projects remain.
                </div>
              ) : (
                unlinkedProjects.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 border border-[#e3e8ee] rounded-xl hover:bg-[#f6f9fc] flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded">
                          {p.code}
                        </span>
                        <h4 className="font-semibold text-xs text-[#0d253d]">{p.title}</h4>
                      </div>
                      <p className="text-[11px] text-[#64748d] mt-0.5">
                        Contractor: <strong>{p.contractorName}</strong> · LOA: {p.loaNumber} · Value: ₹
                        {p.contractValue.toLocaleString("en-IN")}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/projects/${p.id}`}
                        target="_blank"
                        className="text-slate-600 hover:text-[#0d253d] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Inspect
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setShowUnlinkedModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close Queue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

