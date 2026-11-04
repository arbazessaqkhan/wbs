"use client";

import { useState, useEffect } from "react";
import {
  Network,
  Building2,
  Users,
  Plus,
  Edit3,
  Trash2,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Zap,
  Hammer,
  Cog,
  IndianRupee,
  Layers,
  Calendar,
  FileText,
  Search,
  Filter,
  ArrowRight,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  History,
  FolderTree,
} from "lucide-react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";

interface OrgUnit {
  id: string;
  name: string;
  code: string;
  type: string;
  discipline: string;
  description?: string | null;
  parentId?: string | null;
  parent?: { id: string; name: string; code: string; type: string } | null;
  children?: Array<{ id: string; name: string; code: string; type: string; discipline: string }>;
  nestedChildren?: OrgUnit[];
  _count?: { postings: number };
  postings?: Array<{
    id: string;
    designation?: string | null;
    postingOrderNo?: string | null;
    startDate: string;
    isCurrent: boolean;
    user: {
      id: string;
      name: string;
      email: string;
      employeeId?: string | null;
      designation?: string | null;
      role: string;
      department?: string | null;
      phone?: string | null;
    };
  }>;
}

interface EmployeeItem {
  id: string;
  name: string;
  email: string;
  employeeId?: string | null;
  designation?: string | null;
  department?: string | null;
  role: string;
}

export function OrgStructureTab() {
  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [treeUnits, setTreeUnits] = useState<OrgUnit[]>([]);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [disciplineFilter, setDisciplineFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState<"tree" | "cards">("tree");
  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>({});

  // Unit Create / Edit Modal State
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<OrgUnit | null>(null);
  const [savingUnit, setSavingUnit] = useState(false);
  const [unitFormData, setUnitFormData] = useState({
    name: "",
    code: "",
    type: "DIVISION",
    discipline: "ELECTRICAL",
    description: "",
    parentId: "",
  });

  // Employee Posting / Transfer Modal State
  const [showPostingModal, setShowPostingModal] = useState(false);
  const [selectedUnitForPosting, setSelectedUnitForPosting] = useState<OrgUnit | null>(null);
  const [savingPosting, setSavingPosting] = useState(false);
  const [postingFormData, setPostingFormData] = useState({
    userId: "",
    orgUnitId: "",
    designation: "",
    postingOrderNo: "",
    postingOrderDate: new Date().toISOString().split("T")[0],
    startDate: new Date().toISOString().split("T")[0],
    remarks: "",
  });

  // Transfer History Modal State
  const [viewingUserPostings, setViewingUserPostings] = useState<EmployeeItem | null>(null);
  const [userPostingsHistory, setUserPostingsHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchUnits = async () => {
    try {
      const [listRes, treeRes, empRes] = await Promise.all([
        fetch("/api/organization-units"),
        fetch("/api/organization-units?tree=true"),
        fetch("/api/employees"),
      ]);

      if (listRes.ok) {
        const data = await listRes.json();
        if (Array.isArray(data)) setUnits(data);
      }
      if (treeRes.ok) {
        const treeData = await treeRes.json();
        if (Array.isArray(treeData)) {
          setTreeUnits(treeData);
          // Auto-expand all top-level complexes
          const initialExpanded: Record<string, boolean> = {};
          treeData.forEach((u) => {
            initialExpanded[u.id] = true;
          });
          setExpandedUnitIds(initialExpanded);
        }
      }
      if (empRes.ok) {
        const empData = await empRes.json();
        if (Array.isArray(empData)) setEmployees(empData);
      }
    } catch (err) {
      console.error("Failed to load organization data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnits();
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedUnitIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getDisciplineBadge = (discipline?: string | null) => {
    switch (discipline) {
      case "ELECTRICAL":
        return {
          label: "Electrical & SITC",
          icon: Zap,
          className: "bg-amber-50 text-amber-800 border-amber-200",
        };
      case "CIVIL":
        return {
          label: "Civil & Infra",
          icon: Hammer,
          className: "bg-blue-50 text-blue-800 border-blue-200",
        };
      case "MECHANICAL":
        return {
          label: "Mechanical / Hydro",
          icon: Cog,
          className: "bg-indigo-50 text-indigo-800 border-indigo-200",
        };
      case "FINANCE":
        return {
          label: "Finance & Accounts",
          icon: IndianRupee,
          className: "bg-emerald-50 text-emerald-800 border-emerald-200",
        };
      default:
        return {
          label: "Corporate / General",
          icon: Layers,
          className: "bg-slate-50 text-slate-700 border-slate-200",
        };
    }
  };

  // Handle Save Unit
  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitFormData.name.trim() || !unitFormData.code.trim()) {
      alert("Please provide both Unit Name and Unique Code");
      return;
    }
    setSavingUnit(true);
    try {
      const url = editingUnit ? `/api/organization-units/${editingUnit.id}` : "/api/organization-units";
      const method = editingUnit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(unitFormData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save unit");

      alert(`✅ Organization Unit ${editingUnit ? "updated" : "created"} successfully!`);
      setShowUnitModal(false);
      setEditingUnit(null);
      fetchUnits();
    } catch (err: any) {
      alert("❌ " + err.message);
    } finally {
      setSavingUnit(false);
    }
  };

  // Handle Delete Unit
  const handleDeleteUnit = async (unit: OrgUnit) => {
    if (!confirm(`Delete organizational unit '${unit.name}' (${unit.code})?\n\nThis will remove this unit and any postings under it.`)) return;

    try {
      const res = await fetch(`/api/organization-units/${unit.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete unit");

      alert("✅ Unit deleted successfully");
      fetchUnits();
    } catch (err: any) {
      alert("❌ " + err.message);
    }
  };

  // Open Posting Modal
  const openPostingModal = (unit?: OrgUnit) => {
    setSelectedUnitForPosting(unit || null);
    setPostingFormData({
      userId: "",
      orgUnitId: unit?.id || (units[0]?.id || ""),
      designation: "",
      postingOrderNo: "",
      postingOrderDate: new Date().toISOString().split("T")[0],
      startDate: new Date().toISOString().split("T")[0],
      remarks: "",
    });
    setShowPostingModal(true);
  };

  // Handle Save Posting
  const handleSavePosting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postingFormData.userId || !postingFormData.orgUnitId) {
      alert("Please select both an employee and target organizational unit.");
      return;
    }
    setSavingPosting(true);
    try {
      const res = await fetch("/api/employee-postings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(postingFormData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save employee posting");

      alert("✅ Employee posting & transfer order recorded successfully!");
      setShowPostingModal(false);
      fetchUnits();
    } catch (err: any) {
      alert("❌ " + err.message);
    } finally {
      setSavingPosting(false);
    }
  };

  // View User Posting History
  const viewHistory = async (emp: EmployeeItem) => {
    setViewingUserPostings(emp);
    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/employee-postings?userId=${emp.id}`);
      if (res.ok) {
        const data = await res.json();
        setUserPostingsHistory(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to load history", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Filtered Units
  const filteredUnits = units.filter((u) => {
    if (disciplineFilter !== "ALL" && u.discipline !== disciplineFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = u.name.toLowerCase().includes(q);
      const matchCode = u.code.toLowerCase().includes(q);
      const matchType = u.type.toLowerCase().includes(q);
      const matchPosted = (u.postings || []).some(
        (p) =>
          p.user.name.toLowerCase().includes(q) ||
          p.user.employeeId?.toLowerCase().includes(q) ||
          p.designation?.toLowerCase().includes(q)
      );
      return matchName || matchCode || matchType || matchPosted;
    }
    return true;
  });

  return (
    <div className="space-y-6 font-sans">
      {/* Top Banner & Control Bar */}
      <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
              <Network className="w-4 h-4 text-emerald-700" />
              Organizational Hierarchy & Employee Postings Registry
            </h2>
            <p className="text-xs text-[#64748d]">
              Manage JKSPDC Project Complexes, Divisions (Electrical, Civil, Mechanical), and official engineer postings & transfer orders.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => {
                setEditingUnit(null);
                setUnitFormData({
                  name: "",
                  code: "",
                  type: "DIVISION",
                  discipline: "ELECTRICAL",
                  description: "",
                  parentId: units[0]?.id || "",
                });
                setShowUnitModal(true);
              }}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Division / Org Unit
            </button>

            <button
              onClick={() => openPostingModal()}
              className="bg-[#0d253d] hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" /> Record Official Posting / Transfer
            </button>
          </div>
        </div>

        {/* Filter and View Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search complexes, divisions, engineers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-[#e3e8ee] focus:outline-none focus:border-emerald-600 bg-slate-50/50"
              />
            </div>

            <div className="w-44">
              <Select
                value={disciplineFilter}
                onChange={(val) => setDisciplineFilter(val)}
                options={[
                  { label: "All Disciplines", value: "ALL" },
                  { label: "⚡ Electrical & SITC", value: "ELECTRICAL" },
                  { label: "🔨 Civil & Infra", value: "CIVIL" },
                  { label: "⚙️ Mechanical / Hydro", value: "MECHANICAL" },
                  { label: "💰 Finance & Accounts", value: "FINANCE" },
                  { label: "🌐 General / Admin", value: "GENERAL" },
                ]}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex border border-[#e3e8ee] rounded-xl overflow-hidden p-0.5 bg-slate-50">
              <button
                onClick={() => setViewMode("tree")}
                className={`text-xs font-semibold px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  viewMode === "tree"
                    ? "bg-white text-emerald-800 shadow-2xs font-bold"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <FolderTree className="w-3.5 h-3.5" /> Complex Hierarchy Tree
              </button>
              <button
                onClick={() => setViewMode("cards")}
                className={`text-xs font-semibold px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  viewMode === "cards"
                    ? "bg-white text-emerald-800 shadow-2xs font-bold"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <Building2 className="w-3.5 h-3.5" /> All Divisions ({filteredUnits.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Hierarchy Render */}
      {loading ? (
        <div className="p-12 text-center bg-white border border-[#e3e8ee] rounded-2xl space-y-3">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-700 mx-auto" />
          <p className="text-xs text-[#64748d]">Loading organizational structure & engineer postings...</p>
        </div>
      ) : viewMode === "tree" ? (
        /* HIERARCHICAL TREE VIEW */
        <div className="space-y-4">
          {treeUnits.map((parent) => {
            const isExpanded = Boolean(expandedUnitIds[parent.id]);
            const children = parent.nestedChildren || [];

            return (
              <div
                key={parent.id}
                className="bg-white border border-[#e3e8ee] rounded-2xl overflow-hidden shadow-xs transition-all"
              >
                {/* Parent Complex Header */}
                <div
                  onClick={() => toggleExpand(parent.id)}
                  className="p-4 bg-gradient-to-r from-slate-50 to-white hover:bg-slate-100/60 cursor-pointer flex items-center justify-between border-b border-[#e3e8ee] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="p-1 rounded-md text-slate-400 hover:text-emerald-700 hover:bg-slate-200/60"
                    >
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#0d253d]">{parent.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                          {parent.code}
                        </span>
                        <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {parent.type}
                        </span>
                      </div>
                      {parent.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{parent.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-600 bg-white px-3 py-1 rounded-full border border-slate-200">
                      {children.length} Division(s)
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingUnit(null);
                        setUnitFormData({
                          name: "",
                          code: `${parent.code}-`,
                          type: "DIVISION",
                          discipline: "ELECTRICAL",
                          description: "",
                          parentId: parent.id,
                        });
                        setShowUnitModal(true);
                      }}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Division
                    </button>
                  </div>
                </div>

                {/* Sub-Divisions / Units Under This Complex */}
                {isExpanded && (
                  <div className="p-4 bg-slate-50/40 space-y-3">
                    {children.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                        No divisions registered under this complex yet. Click &quot;Add Division&quot; above to create one.
                      </div>
                    ) : (
                      children.map((child) => {
                        const badge = getDisciplineBadge(child.discipline);
                        const DisciplineIcon = badge.icon;
                        const postedEmployees = child.postings || [];

                        return (
                          <div
                            key={child.id}
                            className="bg-white border border-[#e3e8ee] rounded-xl p-4 shadow-2xs space-y-3 hover:border-slate-300 transition-all"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                              <div className="flex items-center gap-2.5">
                                <div className={`p-2 rounded-lg border ${badge.className}`}>
                                  <DisciplineIcon className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h4 className="font-bold text-xs text-[#0d253d]">{child.name}</h4>
                                    <span className="text-[10px] font-mono text-slate-500 font-semibold">
                                      ({child.code})
                                    </span>
                                    <span
                                      className={`text-[9px] font-bold px-2 py-0.2 rounded-full border ${badge.className}`}
                                    >
                                      {badge.label}
                                    </span>
                                  </div>
                                  {child.description && (
                                    <p className="text-[11px] text-slate-500 mt-0.5">{child.description}</p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-auto">
                                <button
                                  onClick={() => openPostingModal(child)}
                                  className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1 rounded-lg flex items-center gap-1 transition-colors"
                                  title="Deploy or Transfer an Engineer to this Division"
                                >
                                  <UserCheck className="w-3.5 h-3.5" /> Post Engineer
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingUnit(child);
                                    setUnitFormData({
                                      name: child.name,
                                      code: child.code,
                                      type: child.type,
                                      discipline: child.discipline || "GENERAL",
                                      description: child.description || "",
                                      parentId: child.parentId || "",
                                    });
                                    setShowUnitModal(true);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
                                  title="Edit Division Details"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteUnit(child)}
                                  className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                  title="Delete Division"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Currently Posted Engineers List */}
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                                <Users className="w-3 h-3 text-slate-400" />
                                Officially Posted Engineers ({postedEmployees.length})
                              </span>

                              {postedEmployees.length === 0 ? (
                                <div className="text-xs text-slate-400 italic py-1">
                                  No engineer currently posted. Click &quot;Post Engineer&quot; to assign staff to this division.
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                                  {postedEmployees.map((post) => (
                                    <div
                                      key={post.id}
                                      className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
                                    >
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span className="font-bold text-xs text-[#0d253d] truncate">
                                            {post.user.name}
                                          </span>
                                          {post.user.employeeId && (
                                            <span className="text-[9px] font-mono text-slate-500 bg-white px-1 py-0.2 rounded border border-slate-200 shrink-0">
                                              {post.user.employeeId}
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                          <strong>{post.designation || post.user.designation || "Officer"}</strong>
                                          {post.postingOrderNo && (
                                            <span className="text-slate-400 ml-1">· Order #{post.postingOrderNo}</span>
                                          )}
                                        </div>
                                      </div>

                                      <button
                                        onClick={() => viewHistory(post.user as any)}
                                        className="text-[10px] text-slate-400 hover:text-emerald-700 hover:underline shrink-0 flex items-center gap-0.5"
                                        title="View Official Posting & Transfer History"
                                      >
                                        <History className="w-3 h-3" /> History
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* FLAT CARD GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUnits.map((unit) => {
            const badge = getDisciplineBadge(unit.discipline);
            const DisciplineIcon = badge.icon;
            const count = unit._count?.postings || unit.postings?.length || 0;

            return (
              <div
                key={unit.id}
                className="bg-white border border-[#e3e8ee] rounded-2xl p-4 shadow-xs space-y-3 hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-xl border ${badge.className}`}>
                        <DisciplineIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-[#0d253d]">{unit.name}</h4>
                        <span className="text-[10px] font-mono text-slate-500 font-semibold">{unit.code}</span>
                      </div>
                    </div>

                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>

                  {unit.parent && (
                    <div className="text-[10px] text-slate-500 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                      Under: <strong>{unit.parent.name}</strong> ({unit.parent.type})
                    </div>
                  )}

                  {unit.description && <p className="text-[11px] text-slate-500 line-clamp-2">{unit.description}</p>}
                </div>

                <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-700" />
                    <strong>{count}</strong> Engineer(s) Posted
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openPostingModal(unit)}
                      className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg"
                    >
                      Post Staff
                    </button>
                    <button
                      onClick={() => {
                        setEditingUnit(unit);
                        setUnitFormData({
                          name: unit.name,
                          code: unit.code,
                          type: unit.type,
                          discipline: unit.discipline || "GENERAL",
                          description: unit.description || "",
                          parentId: unit.parentId || "",
                        });
                        setShowUnitModal(true);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-700"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT UNIT MODAL */}
      {showUnitModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-[#0d253d] flex items-center gap-2">
                <Network className="w-4 h-4 text-emerald-700" />
                {editingUnit ? "Edit Organizational Unit" : "Add Organization Unit / Division"}
              </h3>
              <button
                onClick={() => setShowUnitModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUnit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Unit / Division Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BHEP Electrical & SITC Division"
                  value={unitFormData.name}
                  onChange={(e) => setUnitFormData((p) => ({ ...p, name: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Unique Unit Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BHEP-ELEC-DIV"
                    value={unitFormData.code}
                    onChange={(e) => setUnitFormData((p) => ({ ...p, code: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600 font-mono"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Unit Level / Type</label>
                  <Select
                    value={unitFormData.type}
                    onChange={(val) => setUnitFormData((p) => ({ ...p, type: val }))}
                    options={[
                      { label: "COMPLEX (Project Complex)", value: "COMPLEX" },
                      { label: "DIVISION (Executing Division)", value: "DIVISION" },
                      { label: "CIRCLE (Superintending Circle)", value: "CIRCLE" },
                      { label: "WING (Apex Corporate Wing)", value: "WING" },
                      { label: "SUB_DIVISION (Field Sub-Division)", value: "SUB_DIVISION" },
                      { label: "SECTION (Work Section)", value: "SECTION" },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Discipline / Branch</label>
                  <Select
                    value={unitFormData.discipline}
                    onChange={(val) => setUnitFormData((p) => ({ ...p, discipline: val }))}
                    options={[
                      { label: "⚡ Electrical & SITC", value: "ELECTRICAL" },
                      { label: "🔨 Civil & Dam Works", value: "CIVIL" },
                      { label: "⚙️ Mechanical / Hydro", value: "MECHANICAL" },
                      { label: "💰 Finance & Accounts", value: "FINANCE" },
                      { label: "🌐 General Administration", value: "GENERAL" },
                    ]}
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Parent Unit (Optional)</label>
                  <Select
                    value={unitFormData.parentId}
                    onChange={(val) => setUnitFormData((p) => ({ ...p, parentId: val }))}
                    options={[
                      { label: "None (Top-Level Complex/Wing)", value: "" },
                      ...units
                        .filter((u) => u.id !== editingUnit?.id)
                        .map((u) => ({
                          label: `${u.name} (${u.type})`,
                          value: u.id,
                        })),
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Description & Scope</label>
                <textarea
                  rows={2}
                  placeholder="Official technical remit, geographical location or jurisdiction..."
                  value={unitFormData.description}
                  onChange={(e) => setUnitFormData((p) => ({ ...p, description: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowUnitModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUnit}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-4 py-2 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingUnit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingUnit ? "Update Unit" : "Create Unit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD POSTING / TRANSFER MODAL */}
      {showPostingModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-[#0d253d] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-700" />
                Record Official Posting / Transfer Order
              </h3>
              <button
                onClick={() => setShowPostingModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePosting} className="space-y-3.5 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Select Employee *</label>
                <Select
                  value={postingFormData.userId}
                  onChange={(val) => {
                    const emp = employees.find((e) => e.id === val);
                    setPostingFormData((p) => ({
                      ...p,
                      userId: val,
                      designation: emp?.designation || p.designation,
                    }));
                  }}
                  options={[
                    { label: "-- Select Employee to Post / Transfer --", value: "" },
                    ...employees.map((emp) => ({
                      label: `${emp.name} (${emp.employeeId || "No ID"}) — ${emp.designation || emp.role}`,
                      value: emp.id,
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Organizational Unit / Division *</label>
                <Select
                  value={postingFormData.orgUnitId}
                  onChange={(val) => setPostingFormData((p) => ({ ...p, orgUnitId: val }))}
                  options={[
                    { label: "-- Select Target Division --", value: "" },
                    ...units.map((u) => ({
                      label: `${u.name} [${u.discipline || "GENERAL"}]`,
                      value: u.id,
                    })),
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Official Designation in Division</label>
                  <input
                    type="text"
                    placeholder="e.g. Executive Engineer (Electrical)"
                    value={postingFormData.designation}
                    onChange={(e) => setPostingFormData((p) => ({ ...p, designation: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Govt Posting Order Number</label>
                  <input
                    type="text"
                    placeholder="e.g. JKSPDC/ADM/2026/891"
                    value={postingFormData.postingOrderNo}
                    onChange={(e) => setPostingFormData((p) => ({ ...p, postingOrderNo: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Order Date</label>
                  <input
                    type="date"
                    value={postingFormData.postingOrderDate}
                    onChange={(e) => setPostingFormData((p) => ({ ...p, postingOrderDate: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Effective Joining Date</label>
                  <input
                    type="date"
                    value={postingFormData.startDate}
                    onChange={(e) => setPostingFormData((p) => ({ ...p, startDate: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Administrative Remarks / Transfer Reason</label>
                <input
                  type="text"
                  placeholder="e.g. Regular transfer order pursuant to departmental restructuring..."
                  value={postingFormData.remarks}
                  onChange={(e) => setPostingFormData((p) => ({ ...p, remarks: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPostingModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPosting}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-4 py-2 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingPosting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Record Posting & Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POSTING HISTORY FLYOUT / MODAL */}
      {viewingUserPostings && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-sm text-[#0d253d] flex items-center gap-2">
                  <History className="w-4 h-4 text-emerald-700" />
                  Official Posting History: {viewingUserPostings.name}
                </h3>
                <span className="text-[11px] text-slate-500 font-mono">
                  Emp ID: {viewingUserPostings.employeeId || "N/A"} · {viewingUserPostings.email}
                </span>
              </div>
              <button
                onClick={() => setViewingUserPostings(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingHistory ? (
              <div className="p-8 text-center space-y-2">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-700 mx-auto" />
                <p className="text-xs text-slate-500">Retrieving official transfer records...</p>
              </div>
            ) : userPostingsHistory.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                No official posting orders recorded yet for this employee.
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {userPostingsHistory.map((hist, idx) => (
                  <div
                    key={hist.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                      hist.isCurrent
                        ? "bg-emerald-50/50 border-emerald-200 ring-1 ring-emerald-300"
                        : "bg-slate-50 border-slate-200 opacity-80"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{hist.orgUnit?.name}</span>
                      {hist.isCurrent ? (
                        <span className="text-[9px] font-extrabold bg-emerald-600 text-white px-2 py-0.5 rounded-full uppercase">
                          Active Posting
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
                          Past Posting
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-600">
                      Designation: <strong>{hist.designation || "Officer"}</strong>
                    </div>

                    {hist.postingOrderNo && (
                      <div className="text-[10px] text-slate-500 font-mono">
                        Order Ref: <strong>{hist.postingOrderNo}</strong>
                      </div>
                    )}

                    <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-200/60">
                      <span>
                        Effective: {hist.startDate ? format(new Date(hist.startDate), "MMM dd, yyyy") : "N/A"}
                      </span>
                      {hist.endDate && (
                        <span>To: {format(new Date(hist.endDate), "MMM dd, yyyy")}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setViewingUserPostings(null)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
