"use client";

import { useState, useEffect } from "react";
import {
  Archive,
  RotateCcw,
  Trash2,
  Search,
  Building2,
  FolderKanban,
  UserCheck,
  Users,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  Calendar,
  ExternalLink,
  Info,
  X,
  FileText,
  IndianRupee,
  RefreshCw,
  Eye,
  Filter,
  Briefcase,
} from "lucide-react";
import { format } from "date-fns";
import { ArchivedItemDTO, ArchiveEntityType } from "@/types";

interface ArchiveStats {
  total: number;
  works?: number;
  projects: number;
  employees: number;
  companies: number;
  users: number;
}

interface ArchiveRecoveryTabProps {
  initialType?: string | null;
}

export function ArchiveRecoveryTab({ initialType }: ArchiveRecoveryTabProps) {
  const [items, setItems] = useState<ArchivedItemDTO[]>([]);
  const [stats, setStats] = useState<ArchiveStats>({
    total: 0,
    works: 0,
    projects: 0,
    employees: 0,
    companies: 0,
    users: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<string>(initialType || "ALL");

  // Action Modals State
  const [restoringItem, setRestoringItem] = useState<ArchivedItemDTO | null>(null);
  const [hardDeletingItem, setHardDeletingItem] = useState<ArchivedItemDTO | null>(null);
  const [inspectingItem, setInspectingItem] = useState<ArchivedItemDTO | null>(null);

  // Form Inputs in Modals
  const [confirmInput, setConfirmInput] = useState("");
  const [forceCascade, setForceCascade] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const fetchArchiveData = async () => {
    setLoading(true);
    setActionError(null);
    try {
      const params = new URLSearchParams();
      if (selectedType !== "ALL") params.append("type", selectedType);
      if (search.trim()) params.append("search", search.trim());

      const res = await fetch(`/api/archive?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        if (data.stats) setStats(data.stats);
      } else {
        const err = await res.json();
        setActionError(err.error || "Failed to load archive vault");
      }
    } catch (err: any) {
      setActionError(err.message || "Network error loading archive records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialType) {
      setSelectedType(initialType.toUpperCase());
    }
  }, [initialType]);

  useEffect(() => {
    fetchArchiveData();
  }, [selectedType]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchArchiveData();
  };

  // Execute Restore
  const handleRestore = async () => {
    if (!restoringItem) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await fetch("/api/archive/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: restoringItem.entityType,
          id: restoringItem.id,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setActionSuccess(data.message || `Record '${restoringItem.title}' successfully restored to active status.`);
        setRestoringItem(null);
        fetchArchiveData();
        setTimeout(() => setActionSuccess(null), 5000);
      } else {
        setActionError(data.error || "Restoration failed.");
      }
    } catch (err: any) {
      setActionError("Error restoring record: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Execute Permanent Delete
  const handlePermanentDelete = async () => {
    if (!hardDeletingItem) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await fetch("/api/archive/permanent-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: hardDeletingItem.entityType,
          id: hardDeletingItem.id,
          confirmationIdentifier: confirmInput,
          cascade: forceCascade,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setActionSuccess(data.message || `Record '${hardDeletingItem.title}' permanently expunged.`);
        setHardDeletingItem(null);
        setConfirmInput("");
        setForceCascade(false);
        fetchArchiveData();
        setTimeout(() => setActionSuccess(null), 5000);
      } else {
        setActionError(data.error || "Permanent deletion failed.");
      }
    } catch (err: any) {
      setActionError("Error permanently deleting record: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const getEntityIcon = (type: ArchiveEntityType) => {
    switch (type) {
      case "PROJECT":
        return <FolderKanban className="w-4 h-4 text-sky-600" />;
      case "EMPLOYEE":
        return <UserCheck className="w-4 h-4 text-emerald-600" />;
      case "COMPANY":
        return <Building2 className="w-4 h-4 text-teal-700" />;
      case "USER":
        return <Users className="w-4 h-4 text-amber-600" />;
    }
  };

  const getEntityTypeBadge = (type: ArchiveEntityType) => {
    switch (type) {
      case "PROJECT":
        return <span className="bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5 rounded text-[10px] font-semibold">PROJECT</span>;
      case "EMPLOYEE":
        return <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-semibold">JKSPDC EMPLOYEE</span>;
      case "COMPANY":
        return <span className="bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded text-[10px] font-semibold">CONTRACTOR FIRM</span>;
      case "USER":
        return <span className="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-semibold">CONTRACTOR USER</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner & Overview */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Archive className="w-5 h-5 text-emerald-700" />
              <h2 className="text-base font-semibold text-[#0d253d]">
                Centralized Archive & Recovery Vault
              </h2>
              <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold px-2 py-0.5 rounded-full">
                JKSPDC Governance
              </span>
            </div>
            <p className="text-xs text-[#64748d]">
              Unified lifecycle manager for soft-archived projects, employees, contractor firms, and user accounts.
              Historical audits, procurement contracts, and document trails are strictly preserved.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchArchiveData()}
              className="px-3 py-1.5 bg-[#f6f9fc] border border-[#e3e8ee] hover:bg-[#edf2f7] text-[#0d253d] text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-emerald-700" : "text-[#64748d]"}`} />
              Refresh Vault
            </button>
          </div>
        </div>

        {/* Global Success / Error Feedback */}
        {actionSuccess && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {actionError && (
          <div className="mt-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Summary Metric Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5">
          <div
            onClick={() => setSelectedType("ALL")}
            className={`p-3 rounded-lg border transition-all cursor-pointer ${
              selectedType === "ALL"
                ? "bg-emerald-50/60 border-emerald-700 ring-1 ring-emerald-700"
                : "bg-[#f8fafc] border-[#e2e8f0] hover:bg-white"
            }`}
          >
            <span className="text-[11px] font-medium text-[#64748d]">Total Archived</span>
            <p className="text-lg font-bold text-[#0d253d] mt-0.5">{stats.total}</p>
          </div>

          <div
            onClick={() => setSelectedType("WORK")}
            className={`p-3 rounded-lg border transition-all cursor-pointer ${
              selectedType === "WORK"
                ? "bg-indigo-50 border-indigo-400 ring-1 ring-indigo-400"
                : "bg-[#f8fafc] border-[#e2e8f0] hover:bg-white"
            }`}
          >
            <span className="text-[11px] font-medium text-[#64748d]">Capital Works</span>
            <p className="text-lg font-bold text-indigo-800 mt-0.5">{stats.works || 0}</p>
          </div>

          <div
            onClick={() => setSelectedType("PROJECT")}
            className={`p-3 rounded-lg border transition-all cursor-pointer ${
              selectedType === "PROJECT"
                ? "bg-sky-50 border-sky-400 ring-1 ring-sky-400"
                : "bg-[#f8fafc] border-[#e2e8f0] hover:bg-white"
            }`}
          >
            <span className="text-[11px] font-medium text-[#64748d]">Archived Projects</span>
            <p className="text-lg font-bold text-sky-800 mt-0.5">{stats.projects}</p>
          </div>

          <div
            onClick={() => setSelectedType("EMPLOYEE")}
            className={`p-3 rounded-lg border transition-all cursor-pointer ${
              selectedType === "EMPLOYEE"
                ? "bg-emerald-50 border-emerald-400 ring-1 ring-emerald-400"
                : "bg-[#f8fafc] border-[#e2e8f0] hover:bg-white"
            }`}
          >
            <span className="text-[11px] font-medium text-[#64748d]">JKSPDC Employees</span>
            <p className="text-lg font-bold text-emerald-800 mt-0.5">{stats.employees}</p>
          </div>

          <div
            onClick={() => setSelectedType("COMPANY")}
            className={`p-3 rounded-lg border transition-all cursor-pointer ${
              selectedType === "COMPANY"
                ? "bg-teal-50 border-teal-400 ring-1 ring-teal-400"
                : "bg-[#f8fafc] border-[#e2e8f0] hover:bg-white"
            }`}
          >
            <span className="text-[11px] font-medium text-[#64748d]">Contractor Firms</span>
            <p className="text-lg font-bold text-teal-800 mt-0.5">{stats.companies}</p>
          </div>

          <div
            onClick={() => setSelectedType("USER")}
            className={`p-3 rounded-lg border transition-all cursor-pointer ${
              selectedType === "USER"
                ? "bg-amber-50 border-amber-400 ring-1 ring-amber-400"
                : "bg-[#f8fafc] border-[#e2e8f0] hover:bg-white"
            }`}
          >
            <span className="text-[11px] font-medium text-[#64748d]">User Accounts</span>
            <p className="text-lg font-bold text-amber-800 mt-0.5">{stats.users}</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { id: "ALL", label: "All Records", icon: Filter },
            { id: "WORK", label: "Works", icon: Briefcase },
            { id: "PROJECT", label: "Projects", icon: FolderKanban },
            { id: "EMPLOYEE", label: "Employees", icon: UserCheck },
            { id: "COMPANY", label: "Contractor Firms", icon: Building2 },
            { id: "USER", label: "Accounts", icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = selectedType === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedType(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  active
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "bg-[#f6f9fc] text-[#64748d] hover:bg-[#e2e8f0] hover:text-[#0d253d]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search Field */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748d] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by code, name, email, LOA..."
              className="bg-[#f6f9fc] border border-[#a8c3de] focus:border-emerald-700 focus:bg-white text-xs pl-8 pr-8 py-1.5 rounded-lg text-[#0d253d] placeholder:text-[#94a3b8] w-64 focus:outline-none transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  fetchArchiveData();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#0d253d]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
          >
            Search
          </button>
        </form>
      </div>

      {/* Table of Archived Records */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
        <div className="p-3.5 border-b border-[#e3e8ee] bg-[#f8fafc] flex items-center justify-between text-xs">
          <span className="font-semibold text-[#0d253d]">
            Archived Catalog Entries ({items.length})
          </span>
          <span className="text-[11px] text-[#64748d]">
            Sorted by archive date (newest first)
          </span>
        </div>

        {loading ? (
          <div className="p-16 text-center">
            <Loader2 className="w-8 h-8 text-emerald-700 animate-spin mx-auto mb-2" />
            <p className="text-xs text-[#64748d]">Scanning archive repositories...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-16 text-center">
            <Archive className="w-12 h-12 text-[#94a3b8] mx-auto mb-3 opacity-60" />
            <h3 className="text-sm font-semibold text-[#0d253d]">Archive Vault is Clean</h3>
            <p className="text-xs text-[#64748d] max-w-sm mx-auto mt-1">
              {search
                ? `No archived records match the search term "${search}".`
                : "No archived records found in this category. Deleting any entity soft-archives it safely here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-[#64748d] font-semibold border-b border-[#e3e8ee]">
                <tr>
                  <th className="p-3.5">Record Title & Identifier</th>
                  <th className="p-3.5">Entity Type</th>
                  <th className="p-3.5">Archived On</th>
                  <th className="p-3.5">Department / Role</th>
                  <th className="p-3.5">Audit & Dependency Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3e8ee]">
                {items.map((item) => {
                  const deps = item.dependencySummary;
                  return (
                    <tr key={`${item.entityType}-${item.id}`} className="hover:bg-[#f8fafc]/70 transition-colors">
                      {/* Record Title & Identifier */}
                      <td className="p-3.5">
                        <div className="flex items-start gap-2.5">
                          <div className="p-2 rounded-lg bg-slate-100 shrink-0 mt-0.5">
                            {getEntityIcon(item.entityType)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#0d253d] text-xs">{item.title}</span>
                              <span className="font-mono text-[10px] bg-slate-100 text-[#475569] px-1.5 py-0.5 rounded border border-slate-200">
                                {item.identifier}
                              </span>
                            </div>
                            {item.subtitle && (
                              <p className="text-[11px] text-[#64748d] mt-0.5">{item.subtitle}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="p-3.5">{getEntityTypeBadge(item.entityType)}</td>

                      {/* Archived Date */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5 text-[#0d253d]">
                          <Calendar className="w-3.5 h-3.5 text-[#64748d]" />
                          <span className="font-medium">
                            {item.archivedAt ? format(new Date(item.archivedAt), "MMM dd, yyyy") : "N/A"}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#64748d] font-tabular">
                          {item.archivedAt ? format(new Date(item.archivedAt), "hh:mm a") : ""}
                        </span>
                      </td>

                      {/* Department / Role */}
                      <td className="p-3.5">
                        <span className="text-xs text-[#0d253d] font-medium">{item.departmentOrRole || "General"}</span>
                        {item.originalStatus && (
                          <div className="mt-0.5">
                            <span className="text-[10px] text-[#64748d]">Prior status: {item.originalStatus}</span>
                          </div>
                        )}
                      </td>

                      {/* Audit & Dependency Status */}
                      <td className="p-3.5">
                        {deps.isDeletable ? (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px]">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Zero Dependencies (Safe to purge)</span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
                              <ShieldAlert className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>Audit Trail Protected</span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-[#64748d]">
                              {deps.projectsCount > 0 && <span>{deps.projectsCount} project(s)</span>}
                              {deps.documentsCount > 0 && <span>• {deps.documentsCount} document(s)</span>}
                              {deps.paymentsCount > 0 && <span>• {deps.paymentsCount} payment(s)</span>}
                              {deps.usersCount > 0 && <span>• {deps.usersCount} user(s)</span>}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Action Buttons */}
                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Inspect Info */}
                          <button
                            onClick={() => setInspectingItem(item)}
                            title="Inspect Record Details & Historical Links"
                            className="p-1.5 text-[#64748d] hover:text-[#0d253d] hover:bg-slate-100 rounded-lg transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Restore Button */}
                          <button
                            onClick={() => setRestoringItem(item)}
                            title="Restore record to active catalog"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-lg text-xs font-semibold transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>

                          {/* Permanent Delete Button */}
                          <button
                            onClick={() => {
                              setHardDeletingItem(item);
                              setConfirmInput("");
                              setForceCascade(false);
                            }}
                            title={
                              deps.isDeletable
                                ? "Permanently delete record from database"
                                : "Protected by dependencies - click to view or force cascade purge"
                            }
                            className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                              deps.isDeletable
                                ? "bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-700"
                                : "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800"
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* --- MODAL 1: RESTORE CONFIRMATION MODAL --- */}
      {restoringItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-700 shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-[#0d253d]">Restore Record to Active State</h3>
                <p className="text-xs text-[#64748d] mt-1">
                  You are about to restore <strong className="text-[#0d253d]">{restoringItem.title}</strong> (
                  <span className="font-mono text-emerald-700 font-semibold">{restoringItem.identifier}</span>).
                </p>
              </div>
              <button
                onClick={() => setRestoringItem(null)}
                className="text-[#94a3b8] hover:text-[#0d253d] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 p-3.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-xs space-y-2">
              <div className="flex justify-between text-[#64748d]">
                <span>Category:</span>
                <span className="font-semibold text-[#0d253d]">{restoringItem.entityType}</span>
              </div>
              <div className="flex justify-between text-[#64748d]">
                <span>Identifier:</span>
                <span className="font-mono font-medium text-[#0d253d]">{restoringItem.identifier}</span>
              </div>
              <div className="flex justify-between text-[#64748d]">
                <span>Archived At:</span>
                <span className="text-[#0d253d]">
                  {restoringItem.archivedAt ? format(new Date(restoringItem.archivedAt), "PPp") : "N/A"}
                </span>
              </div>
            </div>

            <div className="mt-3 text-[11px] text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Restoration will clear the archive flag and reactivate the record in listings, forms, and workflows.
                Unique conflicts are automatically checked before reactivation.
              </span>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoringItem(null)}
                className="px-4 py-2 border border-[#a8c3de] text-[#0d253d] text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleRestore}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
              >
                {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm Restoration
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 2: PERMANENT DELETE SAFEGUARD MODAL --- */}
      {hardDeletingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl w-full max-w-lg p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-rose-50 rounded-xl border border-rose-200 text-rose-700 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-[#0d253d]">Permanent Deletion Safeguard</h3>
                <span className="text-[11px] text-rose-600 font-semibold uppercase tracking-wider">
                  Irreversible Action
                </span>
              </div>
              <button
                onClick={() => {
                  setHardDeletingItem(null);
                  setConfirmInput("");
                }}
                className="text-[#94a3b8] hover:text-[#0d253d] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* If Record Has Dependencies */}
            {!hardDeletingItem.dependencySummary.isDeletable ? (
              <div className="mt-4 space-y-4">
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-semibold block mb-0.5">Statutory Retention Safeguard Active</strong>
                    <p className="text-[11px] leading-relaxed">
                      {hardDeletingItem.dependencySummary.blockReason ||
                        "This record has active or historical system dependencies linked to it."}
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-xs space-y-1.5 text-[#64748d]">
                  <p className="font-medium text-[#0d253d]">Audit & Relation Breakdown:</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    {hardDeletingItem.dependencySummary.projectsCount > 0 && (
                      <li>{hardDeletingItem.dependencySummary.projectsCount} Project references linked</li>
                    )}
                    {hardDeletingItem.dependencySummary.documentsCount > 0 && (
                      <li>{hardDeletingItem.dependencySummary.documentsCount} Documents authored/approved</li>
                    )}
                    {hardDeletingItem.dependencySummary.paymentsCount > 0 && (
                      <li>{hardDeletingItem.dependencySummary.paymentsCount} Payment vouchers on file</li>
                    )}
                    {hardDeletingItem.dependencySummary.usersCount > 0 && (
                      <li>{hardDeletingItem.dependencySummary.usersCount} Linked user accounts/credentials</li>
                    )}
                  </ul>
                </div>

                {/* Administrator Force Cascade Purge Option */}
                <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-xl space-y-3">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-rose-950">Administrator Force Cascade Purge</p>
                      <p className="text-[11px] text-rose-800 leading-relaxed mt-0.5">
                        {hardDeletingItem.entityType === "COMPANY"
                          ? "Enabling cascade purge will permanently remove all linked contractor representative user accounts and safely detach this firm from project records."
                          : "Enabling cascade purge will detach project references, reassign audit trail ownership to system administrator, and expunge this record."}
                      </p>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer pt-2 border-t border-rose-200/70">
                    <input
                      type="checkbox"
                      checked={forceCascade}
                      onChange={(e) => setForceCascade(e.target.checked)}
                      className="rounded border-rose-300 text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-rose-900">
                      Authorize cascade deletion of linked accounts & associations
                    </span>
                  </label>

                  {forceCascade && (
                    <div className="pt-2 border-t border-rose-200 space-y-3 animate-in fade-in duration-150">
                      <div>
                        <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                          To confirm permanent cascade purge, type the exact identifier{" "}
                          <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-rose-300 text-rose-700 font-bold select-all">
                            {hardDeletingItem.identifier}
                          </span>
                          :
                        </label>
                        <input
                          type="text"
                          value={confirmInput}
                          onChange={(e) => setConfirmInput(e.target.value)}
                          placeholder={`Type ${hardDeletingItem.identifier}`}
                          className="w-full bg-white border border-rose-300 focus:border-rose-600 text-xs px-3 py-2 rounded-lg text-[#0d253d] focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setHardDeletingItem(null);
                            setConfirmInput("");
                            setForceCascade(false);
                          }}
                          className="px-3.5 py-2 border border-slate-300 text-[#0d253d] text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={
                            actionLoading ||
                            confirmInput.trim().toUpperCase() !== hardDeletingItem.identifier.trim().toUpperCase()
                          }
                          onClick={handlePermanentDelete}
                          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                        >
                          {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Force Permanently Delete Firm & Dependencies
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {!forceCascade && (
                  <div className="mt-4 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setHardDeletingItem(null);
                        setConfirmInput("");
                        setForceCascade(false);
                      }}
                      className="px-4 py-2 border border-[#a8c3de] text-[#0d253d] text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setHardDeletingItem(null)}
                      className="px-4 py-2 bg-[#06281e] text-white text-xs font-semibold rounded-lg hover:bg-[#0e3b2d] transition-colors"
                    >
                      Understood (Keep in Archive)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* If Deletion is Permitted (Zero Dependencies) */
              <div className="mt-4 space-y-4">
                <p className="text-xs text-[#64748d]">
                  This record has <span className="font-semibold text-emerald-700">0 dependencies</span> and no historical
                  transactions attached. It is eligible for permanent removal.
                </p>

                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900">
                  <p className="font-semibold">⚠️ Warning:</p>
                  <p className="text-[11px] mt-0.5">
                    Permanent deletion completely expunges this record from the database. It cannot be recovered.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                    To confirm, please type the exact identifier{" "}
                    <span className="font-mono bg-slate-100 px-1 py-0.5 rounded text-rose-700">
                      {hardDeletingItem.identifier}
                    </span>
                    :
                  </label>
                  <input
                    type="text"
                    value={confirmInput}
                    onChange={(e) => setConfirmInput(e.target.value)}
                    placeholder={`Type ${hardDeletingItem.identifier}`}
                    className="w-full bg-[#f8fafc] border border-[#a8c3de] focus:border-rose-600 focus:bg-white text-xs px-3 py-2 rounded-lg text-[#0d253d] focus:outline-none"
                  />
                </div>

                <div className="mt-6 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHardDeletingItem(null);
                      setConfirmInput("");
                    }}
                    className="px-4 py-2 border border-[#a8c3de] text-[#0d253d] text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      actionLoading ||
                      confirmInput.trim().toUpperCase() !== hardDeletingItem.identifier.trim().toUpperCase()
                    }
                    onClick={handlePermanentDelete}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                  >
                    {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Permanently Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- MODAL 3: INSPECT RECORD & AUDIT TRAIL MODAL --- */}
      {inspectingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl w-full max-w-lg p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-100 rounded-lg">
                  {getEntityIcon(inspectingItem.entityType)}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0d253d]">{inspectingItem.title}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    {getEntityTypeBadge(inspectingItem.entityType)}
                    <span className="font-mono text-xs text-[#64748d]">{inspectingItem.identifier}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setInspectingItem(null)}
                className="text-[#94a3b8] hover:text-[#0d253d] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-[#f8fafc] border border-[#e2e8f0] p-3 rounded-xl">
                <div>
                  <span className="text-[11px] text-[#64748d] block">Created On</span>
                  <span className="font-medium text-[#0d253d]">
                    {format(new Date(inspectingItem.createdAt), "MMM dd, yyyy")}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#64748d] block">Archived On</span>
                  <span className="font-medium text-[#0d253d]">
                    {inspectingItem.archivedAt ? format(new Date(inspectingItem.archivedAt), "PPp") : "N/A"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#64748d] block">Department / Wing</span>
                  <span className="font-medium text-[#0d253d]">{inspectingItem.departmentOrRole || "N/A"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-[#64748d] block">Prior Status</span>
                  <span className="font-medium text-[#0d253d]">{inspectingItem.originalStatus || "ACTIVE"}</span>
                </div>
              </div>

              {/* Dependency Status Card */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <span className="font-semibold text-[#0d253d] block">Linked Enterprise Records</span>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#64748d]">
                  <div className="flex items-center gap-1.5">
                    <FolderKanban className="w-3.5 h-3.5 text-slate-500" />
                    <span>Projects: {inspectingItem.dependencySummary.projectsCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>Documents: {inspectingItem.dependencySummary.documentsCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5 text-slate-500" />
                    <span>Payments: {inspectingItem.dependencySummary.paymentsCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-500" />
                    <span>Users: {inspectingItem.dependencySummary.usersCount}</span>
                  </div>
                </div>
              </div>

              {/* Retention Assessment */}
              <div className="p-3 rounded-xl border text-[11px] flex items-start gap-2 bg-emerald-50/50 border-emerald-200 text-[#0d253d]">
                <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <p>
                  {inspectingItem.dependencySummary.isDeletable
                    ? "This record has no historical dependencies. It can be restored at any time or permanently purged by an Administrator."
                    : "This record is preserved in the vault to protect audit continuity and public procurement accountability. Active operations ignore it, but historical references remain consistent."}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectingItem(null)}
                className="px-4 py-2 bg-[#06281e] text-white text-xs font-semibold rounded-lg hover:bg-[#0e3b2d] transition-colors"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
