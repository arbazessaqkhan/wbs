"use client";

import { useState, useEffect } from "react";
import {
  Building2,
  Plus,
  Search,
  Edit3,
  Trash2,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  RefreshCw,
  FolderKanban,
  Users,
  Phone,
  Mail,
  MapPin,
  Archive,
  Eye,
  EyeOff,
  KeyRound,
  Sparkles,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";

export interface CompanyItem {
  id: string;
  name: string;
  code: string;
  regNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  status: string;
  createdAt: string;
  _count?: {
    projects: number;
    users: number;
  };
  projects?: Array<{ id: string; code: string; title: string; status: string; contractValue: number }>;
  users?: Array<{ id: string; name: string; email: string; role: string; phone?: string | null }>;
}

let cachedCompanies: CompanyItem[] | null = null;

export function CompanyManagementTab() {
  const [companies, setCompanies] = useState<CompanyItem[]>(() => cachedCompanies || []);
  const [loading, setLoading] = useState(() => !cachedCompanies);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyItem | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<CompanyItem | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    regNumber: "",
    email: "",
    phone: "",
    address: "",
    status: "ACTIVE",
    repName: "",
    repEmail: "",
    repPhone: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const generateStrongPassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%";
    let pass = "Contractor@";
    for (let i = 0; i < 6; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pass;
  };

  const fetchCompanies = async (silent?: boolean | unknown) => {
    const isSilent = typeof silent === "boolean" ? silent : Boolean(cachedCompanies);
    if (!isSilent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append("search", search.trim());
      if (statusFilter !== "ALL") params.append("status", statusFilter);

      const res = await fetch(`/api/companies?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        cachedCompanies = data;
        setCompanies(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCompanies();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.primaryUser) {
          toast.success(`Company registered! Contractor login created for: ${data.primaryUser.email}`);
        } else {
          toast.success("Company registered successfully!");
        }
        setShowCreateModal(false);
        setFormData({
          name: "",
          code: "",
          regNumber: "",
          email: "",
          phone: "",
          address: "",
          status: "ACTIVE",
          repName: "",
          repEmail: "",
          repPhone: "",
          password: "",
        });
        fetchCompanies();
      } else {
        toast.error(data.error || "Failed to create company");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create company");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompany) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/companies/${editingCompany.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Company details updated successfully!");
        setEditingCompany(null);
        fetchCompanies();
      } else {
        toast.error(data.error || "Failed to update company");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to update company");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingCompany) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/companies/${deletingCompany.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Company moved to Archive Vault successfully.");
        setDeletingCompany(null);
        fetchCompanies();
      } else {
        toast.error(data.error || "Failed to archive company");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to archive company");
    } finally {
      setDeleting(false);
    }
  };

  const openEditModal = (comp: CompanyItem) => {
    setEditingCompany(comp);
    const rep = comp.users && comp.users.length > 0 ? comp.users[0] : null;
    setFormData({
      name: comp.name,
      code: comp.code,
      regNumber: comp.regNumber || "",
      email: comp.email || "",
      phone: comp.phone || "",
      address: comp.address || "",
      status: comp.status,
      repName: rep?.name || "",
      repEmail: rep?.email || "",
      repPhone: rep?.phone || "",
      password: "",
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-900/10 via-teal-900/10 to-slate-50 p-6 rounded-2xl border border-emerald-100">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-6 h-6 text-emerald-700" />
            <h2 className="text-lg font-bold text-[#0d253d]">Contractor Companies & External Firms</h2>
          </div>
          <p className="text-xs text-[#64748d] mt-1">
            Maintain independent contractor company entities, registration records, official contacts, and assigned projects.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <Link
            href="/admin?tab=archive&type=COMPANY"
            className="bg-amber-50 border border-amber-300 text-amber-900 px-3.5 py-2.5 rounded-xl text-xs font-semibold hover:bg-amber-100 transition-all flex items-center gap-1.5 shadow-xs"
          >
            <Archive className="w-4 h-4 text-amber-700" />
            <span>Archived Companies Vault</span>
          </Link>

          <button
            onClick={() => {
              setFormData({
                name: "",
                code: "",
                regNumber: "",
                email: "",
                phone: "",
                address: "",
                status: "ACTIVE",
                repName: "",
                repEmail: "",
                repPhone: "",
                password: "",
              });
              setShowCreateModal(true);
            }}
            className="bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-semibold hover:bg-emerald-800 transition-all flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Register New Company
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#e3e8ee]">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#64748d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company name, code, registration..."
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-9 pr-4 py-2 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
          />
        </form>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-40"
            triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </Select>

          <button
            onClick={fetchCompanies}
            title="Refresh"
            className="p-2 border border-[#a8c3de] rounded-xl hover:bg-[#f6f9fc] text-[#0d253d] transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-emerald-700" : ""}`} />
          </button>
        </div>
      </div>

      {/* Companies Table */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f6f9fc] text-[#0d253d] font-semibold border-b border-[#e3e8ee]">
              <tr>
                <th className="p-3.5 pl-6">Company / Firm</th>
                <th className="p-3.5">Registration No.</th>
                <th className="p-3.5">Contact & Communication</th>
                <th className="p-3.5 text-center">Assigned Works</th>
                <th className="p-3.5">Registered User Account</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748d]">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-700 mx-auto mb-2" />
                    Loading companies directory...
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748d]">
                    No contractor companies found. Click &quot;Register New Company&quot; to onboard an executing agency.
                  </td>
                </tr>
              ) : (
                companies.map((comp) => (
                  <tr key={comp.id} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="p-3.5 pl-6">
                      <div className="font-bold text-[#0d253d] text-xs">{comp.name}</div>
                      <div className="text-[10px] font-mono text-emerald-700 font-semibold mt-0.5">{comp.code}</div>
                      {comp.address && (
                        <div className="text-[10px] text-[#64748d] flex items-center gap-1 mt-0.5 truncate max-w-xs">
                          <MapPin className="w-3 h-3 shrink-0 text-[#94a3b8]" />
                          <span className="truncate">{comp.address}</span>
                        </div>
                      )}
                    </td>

                    <td className="p-3.5">
                      <span className="font-mono text-xs bg-slate-100 text-[#0d253d] px-2 py-0.5 rounded font-medium">
                        {comp.regNumber || "—"}
                      </span>
                    </td>

                    <td className="p-3.5">
                      <div className="space-y-0.5 text-[11px]">
                        {comp.email ? (
                          <div className="flex items-center gap-1.5 text-[#0d253d]">
                            <Mail className="w-3 h-3 text-[#64748d]" />
                            <a href={`mailto:${comp.email}`} className="hover:underline">{comp.email}</a>
                          </div>
                        ) : comp.users && comp.users.length > 0 && comp.users[0].email ? (
                          <div className="flex items-center gap-1.5 text-[#0d253d]">
                            <Mail className="w-3 h-3 text-emerald-700" />
                            <a href={`mailto:${comp.users[0].email}`} className="hover:underline" title="Primary Representative Login Email">
                              {comp.users[0].email}
                            </a>
                            <span className="text-[9px] bg-slate-100 text-slate-500 font-semibold px-1 rounded">rep</span>
                          </div>
                        ) : (
                          <span className="text-[#94a3b8]">No email</span>
                        )}
                        {comp.phone ? (
                          <div className="flex items-center gap-1.5 text-[#64748d]">
                            <Phone className="w-3 h-3 text-[#64748d]" />
                            <span>{comp.phone}</span>
                          </div>
                        ) : comp.users && comp.users.length > 0 && comp.users[0].phone ? (
                          <div className="flex items-center gap-1.5 text-[#64748d]">
                            <Phone className="w-3 h-3 text-emerald-700" />
                            <span>{comp.users[0].phone}</span>
                          </div>
                        ) : null}
                      </div>
                    </td>

                    <td className="p-3.5 text-center">
                      <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold text-xs border border-emerald-100">
                        <FolderKanban className="w-3 h-3" />
                        {comp._count?.projects || comp.projects?.length || 0}
                      </span>
                    </td>

                    <td className="p-3.5">
                      {comp.users && comp.users.length > 0 ? (
                        <div className="space-y-1.5 min-w-[190px]">
                          {comp.users.slice(0, 2).map((u, idx) => (
                            <div key={u.id} className="text-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-[10px] font-bold shrink-0">
                                  {u.name?.charAt(0).toUpperCase() || "U"}
                                </span>
                                <span className="font-semibold text-[#0d253d] truncate max-w-[140px]" title={u.name}>
                                  {u.name}
                                </span>
                                {idx === 0 && (
                                  <span className="text-[9px] bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded border border-emerald-200">
                                    Primary Rep
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 text-[11px] text-[#64748d] pl-6.5 mt-0.5">
                                <Mail className="w-3 h-3 text-[#94a3b8] shrink-0" />
                                <a href={`mailto:${u.email}`} className="hover:underline font-mono truncate max-w-[160px]" title={u.email}>
                                  {u.email}
                                </a>
                              </div>
                              {u.phone && (
                                <div className="flex items-center gap-1 text-[10px] text-[#94a3b8] pl-6.5">
                                  <Phone className="w-2.5 h-2.5 shrink-0" />
                                  <span>{u.phone}</span>
                                </div>
                              )}
                            </div>
                          ))}
                          {comp.users.length > 2 && (
                            <div className="text-[10px] text-emerald-700 font-semibold pl-6.5">
                              +{comp.users.length - 2} more user{comp.users.length - 2 > 1 ? "s" : ""}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#94a3b8] italic flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                          <span>No user registered</span>
                        </div>
                      )}
                    </td>

                    <td className="p-3.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          comp.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {comp.status}
                      </span>
                    </td>

                    <td className="p-3.5 pr-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(comp)}
                          className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="Edit Company"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingCompany(comp)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete / Deactivate"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-[#e3e8ee]">
            <div className="p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-[#0d253d] text-sm">Register Contractor Firm</h3>
              </div>
              <button
                disabled={saving}
                onClick={() => setShowCreateModal(false)}
                className="text-[#64748d] hover:text-[#0d253d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs overflow-y-auto">
              <div>
                <label className="block font-semibold text-[#0d253d] mb-1">
                  Company / Firm Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={saving}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. HydroTech Engineering Pvt Ltd"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Company Code</label>
                  <input
                    type="text"
                    disabled={saving}
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="Auto-generated if empty"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] font-mono uppercase focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Registration / GSTIN</label>
                  <input
                    type="text"
                    disabled={saving}
                    value={formData.regNumber}
                    onChange={(e) => setFormData({ ...formData, regNumber: e.target.value })}
                    placeholder="e.g. JK-REG-2024-8841"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Official Email</label>
                  <input
                    type="email"
                    disabled={saving}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="e.g. contact@hydrotech.in"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Phone Number</label>
                  <input
                    type="text"
                    disabled={saving}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="e.g. +91 94190 12345"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#0d253d] mb-1">Registered Office Address</label>
                <textarea
                  rows={2}
                  disabled={saving}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="e.g. Industrial Complex, Phase II, Srinagar, J&K"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-3 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0d253d] mb-1">Company Status</label>
                <Select
                  value={formData.status}
                  disabled={saving}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                >
                  <option value="ACTIVE">Active (Eligible for works)</option>
                  <option value="INACTIVE">Inactive (Temporarily suspended)</option>
                </Select>
              </div>

              {/* Section B: Primary Contractor Portal Access (1 + N Model) */}
              <div className="pt-4 border-t border-emerald-100 bg-emerald-50/50 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-700" />
                    <span className="font-bold text-[#0d253d] text-xs">
                      Primary Authorized Contractor Representative (Portal Login)
                    </span>
                  </div>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-200">
                    1 + N Model
                  </span>
                </div>
                <p className="text-[11px] text-[#64748d]">
                  Provides immediate portal login access to this contractor firm. Additional contractor team members can be added anytime under User Accounts.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">
                      Authorized Rep Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={saving}
                      value={formData.repName}
                      onChange={(e) => setFormData({ ...formData, repName: e.target.value })}
                      placeholder="e.g. Er. Sunil Verma (Director)"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">
                      Login Email ID <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      disabled={saving}
                      value={formData.repEmail}
                      onChange={(e) => setFormData({ ...formData, repEmail: e.target.value })}
                      placeholder="e.g. sunil.verma@hydrotech.in"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Rep Mobile Phone</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.repPhone}
                      onChange={(e) => setFormData({ ...formData, repPhone: e.target.value })}
                      placeholder="e.g. +91 94191 77777"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-[#0d253d] flex items-center gap-1">
                        <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                        Login Password <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, password: generateStrongPassword() }))}
                        className="text-[10px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> Auto-Generate
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        disabled={saving}
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="Min 6 chars or Auto-Generate"
                        className="w-full bg-white border border-[#a8c3de] rounded-xl pl-3 pr-9 py-2 text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0d253d] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e3e8ee]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold hover:bg-[#f6f9fc]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-emerald-700 text-white px-5 py-2 rounded-xl font-semibold hover:bg-emerald-800 flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{saving ? "Registering..." : "Register Company"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingCompany && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl my-8 overflow-hidden shadow-2xl border border-[#e3e8ee]">
            <div className="p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc]">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-emerald-700" />
                <div>
                  <h3 className="font-bold text-[#0d253d] text-sm">Update Contractor Firm Details</h3>
                  <p className="text-[11px] text-[#64748d]">Edit organization metadata, registration details, and authorized representative</p>
                </div>
              </div>
              <button
                disabled={saving}
                onClick={() => setEditingCompany(null)}
                className="text-[#64748d] hover:text-[#0d253d] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="p-6 space-y-5 text-xs max-h-[80vh] overflow-y-auto">
              {/* SECTION A: Company Entity Profile */}
              <div className="space-y-3 bg-[#f8fafc] p-4 rounded-xl border border-[#e3e8ee]">
                <div className="flex items-center gap-1.5 pb-2 border-b border-[#e3e8ee]">
                  <Building2 className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-[#0d253d] uppercase tracking-wider text-[11px]">
                    Section A: Company Entity & Official Profile
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Company Legal Name</label>
                  <input
                    type="text"
                    required
                    disabled={saving}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Company Code</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2 text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Registration / CIN / GSTIN</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.regNumber}
                      onChange={(e) => setFormData({ ...formData, regNumber: e.target.value })}
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Official Email</label>
                    <input
                      type="email"
                      disabled={saving}
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Company Telephone</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Office Address</label>
                  <textarea
                    rows={2}
                    disabled={saving}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full bg-white border border-[#a8c3de] rounded-xl p-3 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Status</label>
                  <Select
                    value={formData.status}
                    disabled={saving}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full"
                    triggerClassName="bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2 text-xs font-semibold"
                  >
                    <option value="ACTIVE">Active (In Good Standing)</option>
                    <option value="INACTIVE">Inactive (Suspended)</option>
                  </Select>
                </div>
              </div>

              {/* SECTION B: Primary Authorized Representative / Portal Account */}
              <div className="space-y-3 bg-emerald-50/50 p-4 rounded-xl border border-emerald-200">
                <div className="flex items-center gap-1.5 pb-2 border-b border-emerald-200">
                  <UserCheck className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-[#0d253d] uppercase tracking-wider text-[11px]">
                    Section B: Primary Authorized Representative & Portal Login
                  </span>
                </div>
                <p className="text-[11px] text-[#64748d]">
                  Official contractor representative who accesses the system on behalf of this company.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Authorized Representative Name</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.repName}
                      onChange={(e) => setFormData({ ...formData, repName: e.target.value })}
                      placeholder="e.g. Er. Sunil Verma"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Representative Login Email</label>
                    <input
                      type="email"
                      disabled={saving}
                      value={formData.repEmail}
                      onChange={(e) => setFormData({ ...formData, repEmail: e.target.value })}
                      placeholder="e.g. sunil.verma@company.com"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Representative Mobile Phone</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.repPhone}
                      onChange={(e) => setFormData({ ...formData, repPhone: e.target.value })}
                      placeholder="+91 94191..."
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3 py-2 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-[#0d253d] flex items-center gap-1">
                        <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                        Reset Password (Optional)
                      </label>
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, password: generateStrongPassword() }))}
                        className="text-[10px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> Auto-Generate
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        disabled={saving}
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="Leave blank to keep current password"
                        className="w-full bg-white border border-[#a8c3de] rounded-xl pl-3 pr-9 py-2 text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0d253d] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e3e8ee]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditingCompany(null)}
                  className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold hover:bg-[#f6f9fc] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-emerald-700 text-white px-5 py-2 rounded-xl font-semibold hover:bg-emerald-800 flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{saving ? "Saving Changes..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Deactivate Confirmation Modal */}
      {deletingCompany && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 text-center space-y-4 shadow-2xl border border-rose-100">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-[#0d253d] text-sm">Move Company to Archive Vault</h3>
              <p className="text-xs text-[#64748d] mt-1">
                Are you sure you want to archive <strong>{deletingCompany.name}</strong>? The firm will be safely deactivated while preserving all awarded contracts, tenders, and historical records. You can restore this company at any time from the Archive Vault.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                disabled={deleting}
                onClick={() => setDeletingCompany(null)}
                className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold text-xs hover:bg-[#f6f9fc]"
              >
                Cancel
              </button>
              <button
                disabled={deleting}
                onClick={handleDelete}
                className="bg-rose-600 text-white px-5 py-2 rounded-xl text-xs font-semibold hover:bg-rose-700 flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deleting ? "Archiving..." : "Move to Archive"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
