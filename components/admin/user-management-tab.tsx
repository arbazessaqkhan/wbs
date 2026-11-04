"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  Search,
  Edit3,
  Trash2,
  RotateCcw,
  Building2,
  UserCheck,
  Loader2,
  X,
  RefreshCw,
  AlertTriangle,
  BadgeCheck,
  Archive,
  Lock,
  Eye,
  EyeOff,
  Key,
  Copy,
  Check,
  Sparkles,
} from "lucide-react";
import { Select } from "@/components/ui/select";
import { SearchableCompanySelect } from "@/components/projects/searchable-company-select";
import { calculateEmployeeCode } from "@/lib/emp-code";

export interface UserAccountItem {
  id: string;
  name: string;
  email: string;
  role: string;
  userType?: string | null;
  companyId?: string | null;
  company?: { id: string; name: string; code: string } | null;
  customRoleId?: string | null;
  customRole?: { id: string; name: string } | null;
  employeeId?: string | null;
  designation?: string | null;
  department?: string | null;
  phone?: string | null;
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  projectsAssigned?: Array<{
    project: { id: string; code: string; title: string };
  }>;
}

const DEFAULT_SYSTEM_ROLES = [
  { name: "ADMIN", label: "ADMIN", isSystem: true },
  { name: "SITE_ENGINEER", label: "SITE ENGINEER", isSystem: true },
  { name: "NODAL_OFFICER", label: "NODAL OFFICER", isSystem: true },
  { name: "FINANCE_OFFICER", label: "FINANCE OFFICER", isSystem: true },
  { name: "CONTRACTOR", label: "CONTRACTOR", isSystem: true },
  { name: "MANAGEMENT", label: "MANAGEMENT", isSystem: true },
];

let cachedUsers: UserAccountItem[] | null = null;
let cachedUserRoles: Array<{ name: string; label: string; isSystem: boolean }> | null = null;

export function UserManagementTab() {
  const [users, setUsers] = useState<UserAccountItem[]>(() => cachedUsers || []);
  const [availableRoles, setAvailableRoles] = useState<Array<{ name: string; label: string; isSystem: boolean }>>(() => cachedUserRoles || DEFAULT_SYSTEM_ROLES);
  const [loading, setLoading] = useState(() => !cachedUsers);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"ALL" | "INTERNAL" | "CONTRACTOR" | "TRASH">("ALL");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccountItem | null>(null);
  const [archivingUser, setArchivingUser] = useState<UserAccountItem | null>(null);
  const [hardDeletingUser, setHardDeletingUser] = useState<UserAccountItem | null>(null);

  // Create form state
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    password: "",
    userType: "INTERNAL_EMPLOYEE", // INTERNAL_EMPLOYEE | EXTERNAL_CONTRACTOR
    role: "SITE_ENGINEER",
    companyId: "",
    designation: "",
    department: "",
    phone: "",
    employeeId: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "",
    companyId: "",
    designation: "",
    department: "",
    phone: "",
    isActive: true,
  });
  const [showEditPassword, setShowEditPassword] = useState(false);

  const generatePassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const symbols = "!@#$%&*";
    let pass = "";
    for (let i = 0; i < 7; i++) pass += chars.charAt(Math.floor(Math.random() * chars.length));
    pass += symbols.charAt(Math.floor(Math.random() * symbols.length));
    for (let i = 0; i < 3; i++) pass += Math.floor(Math.random() * 10);
    return pass;
  };

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = async (silent?: boolean | unknown) => {
    const isSilent = typeof silent === "boolean" ? silent : Boolean(cachedUsers);
    if (!isSilent) setLoading(true);
    try {
      const res = await fetch("/api/users?includeArchived=true");
      if (res.ok) {
        const data = await res.json();
        cachedUsers = data;
        setUsers(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoles = async () => {
    if (cachedUserRoles) setAvailableRoles(cachedUserRoles);
    try {
      const res = await fetch("/api/roles");
      if (res.ok) {
        const data = await res.json();
        const roleList = Array.isArray(data) ? data : (data.roles || []);
        cachedUserRoles = roleList;
        setAvailableRoles(roleList);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchRoles();
  }, []);

  const filteredUsers = users.filter((u) => {
    // Tab filter
    if (activeTab === "TRASH") {
      if (!u.isArchived) return false;
    } else {
      if (u.isArchived) return false;
      if (activeTab === "INTERNAL" && u.userType === "EXTERNAL_CONTRACTOR") return false;
      if (activeTab === "CONTRACTOR" && u.userType !== "EXTERNAL_CONTRACTOR" && u.role !== "CONTRACTOR") return false;
    }

    // Search filter
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      (u.company?.name && u.company.name.toLowerCase().includes(q)) ||
      (u.designation && u.designation.toLowerCase().includes(q)) ||
      (u.department && u.department.toLowerCase().includes(q))
    );
  });

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ User account registered successfully!");
        setShowCreateModal(false);
        setCreateForm({
          name: "",
          email: "",
          password: "",
          userType: "INTERNAL_EMPLOYEE",
          role: "SITE_ENGINEER",
          companyId: "",
          designation: "",
          department: "",
          phone: "",
          employeeId: "",
        });
        fetchUsers();
      } else {
        alert("❌ Failed to create user: " + (data.error || "Unknown error"));
      }
    } catch (err: unknown) {
      alert("❌ Error: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ User account updated successfully!");
        setEditingUser(null);
        fetchUsers();
      } else {
        alert("❌ Failed to update user: " + (data.error || "Unknown error"));
      }
    } catch (err: unknown) {
      alert("❌ Error: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (userId: string) => {
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ User moved to trash successfully!");
        setArchivingUser(null);
        fetchUsers();
      } else {
        alert("❌ Failed: " + (data.error || "Unknown error"));
      }
    } catch (err: unknown) {
      alert("❌ Error: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleRestore = async (userId: string) => {
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ User restored successfully!");
        fetchUsers();
      } else {
        alert("❌ Failed: " + (data.error || "Unknown error"));
      }
    } catch (err: unknown) {
      alert("❌ Error: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleHardDelete = async () => {
    if (!hardDeletingUser) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/users/${hardDeletingUser.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ User permanently deleted!");
        setHardDeletingUser(null);
        fetchUsers();
      } else {
        alert("❌ Failed: " + (data.error || "Unknown error"));
      }
    } catch (err: unknown) {
      alert("❌ Error: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setDeleting(false);
    }
  };

  const openEditModal = (u: UserAccountItem) => {
    setEditingUser(u);
    setEditForm({
      name: u.name,
      email: u.email,
      password: "",
      role: u.role,
      companyId: u.companyId || "",
      designation: u.designation || "",
      department: u.department || "",
      phone: u.phone || "",
      isActive: u.isActive,
    });
    setShowEditPassword(false);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-900/10 via-teal-900/10 to-slate-50 p-6 rounded-2xl border border-emerald-100">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-700" />
            <h2 className="text-lg font-bold text-[#0d253d]">User Management & Access Provisioning</h2>
          </div>
          <p className="text-xs text-[#64748d] mt-1">
            Create user accounts, assign roles and module permissions, and manage internal JKSPDC and external contractor credentials.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <Link
            href="/admin?tab=archive&type=USER"
            className="bg-amber-50 border border-amber-300 text-amber-900 px-3.5 py-2.5 rounded-xl text-xs font-semibold hover:bg-amber-100 transition-all flex items-center gap-1.5 shadow-xs"
          >
            <Archive className="w-4 h-4 text-amber-700" />
            <span>Archive & Recovery Vault</span>
          </Link>

          <button
            onClick={() => {
              const defaultRole = "SITE_ENGINEER";
              const defaultDept = "Civil & Hydro Projects";
              const initialCode = calculateEmployeeCode({
                name: "",
                role: defaultRole,
                department: defaultDept,
                existingCodes: users.map((u) => u.employeeId),
              });
              setCreateForm({
                name: "",
                email: "",
                password: "",
                userType: "INTERNAL_EMPLOYEE",
                role: defaultRole,
                companyId: "",
                designation: "",
                department: defaultDept,
                phone: "",
                employeeId: initialCode,
              });
              setShowPassword(false);
              setShowCreateModal(true);
            }}
            className="bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-semibold hover:bg-emerald-800 transition-all flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Provision New User
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#e3e8ee]">
        {/* Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {[
            { id: "ALL", label: "All Credentials" },
            { id: "INTERNAL", label: "Staff Accounts" },
            { id: "CONTRACTOR", label: "Contractor Logins" },
            { id: "TRASH", label: "Inactive Accounts" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as "ALL" | "INTERNAL" | "CONTRACTOR" | "TRASH")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? "bg-emerald-700 text-white shadow-xs"
                  : "text-[#64748d] hover:bg-[#f6f9fc] hover:text-[#0d253d]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#64748d] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, role, company, wing..."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-9 pr-4 py-2 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
            />
          </div>

          <button
            onClick={fetchUsers}
            title="Refresh"
            className="p-2 border border-[#a8c3de] rounded-xl hover:bg-[#f6f9fc] text-[#0d253d] transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-emerald-700" : ""}`} />
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f6f9fc] text-[#0d253d] font-semibold border-b border-[#e3e8ee]">
              <tr>
                <th className="p-3.5 pl-6">User Identity</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Assigned Role</th>
                <th className="p-3.5">Company / Wing</th>
                <th className="p-3.5">Designation</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748d]">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-700 mx-auto mb-2" />
                    Loading user credentials...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748d]">
                    No user accounts found matching selected view.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isContractor = u.userType === "EXTERNAL_CONTRACTOR" || u.role === "CONTRACTOR";
                  return (
                    <tr key={u.id} className="hover:bg-[#f8fafc] transition-colors">
                      <td className="p-3.5 pl-6">
                        <div className="font-bold text-[#0d253d] text-xs flex items-center gap-1.5">
                          <span>{u.name}</span>
                          {u.role === "ADMIN" && (
                            <span title="Administrator"><BadgeCheck className="w-3.5 h-3.5 text-emerald-700" /></span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#64748d]">{u.email}</div>
                      </td>

                      <td className="p-3.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                            isContractor
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {isContractor ? <Building2 className="w-2.5 h-2.5" /> : <UserCheck className="w-2.5 h-2.5" />}
                          {isContractor ? "Contractor Firm" : "JKSPDC Internal"}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {u.role.replace("_", " ")}
                        </span>
                      </td>

                      <td className="p-3.5">
                        {isContractor && u.company ? (
                          <div className="font-semibold text-xs text-[#0d253d]">{u.company.name}</div>
                        ) : u.department ? (
                          <div className="text-xs text-[#0d253d]">{u.department}</div>
                        ) : (
                          <span className="text-[#94a3b8]">—</span>
                        )}
                      </td>

                      <td className="p-3.5 text-xs text-[#0d253d]">
                        {u.designation || "—"}
                      </td>

                      <td className="p-3.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            u.isArchived
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : u.isActive
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {u.isArchived ? "Archived" : u.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>

                      <td className="p-3.5 pr-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {u.isArchived ? (
                            <>
                              <button
                                onClick={() => handleRestore(u.id)}
                                className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                title="Restore User"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setHardDeletingUser(u)}
                                className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Permanent Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => openEditModal(u)}
                                className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                title="Edit User"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setArchivingUser(u)}
                                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Move to Trash"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Provision User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-[#e3e8ee]">
            <div className="p-4 sm:p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-[#0d253d] text-sm">Provision User Account</h3>
              </div>
              <button
                disabled={saving}
                onClick={() => setShowCreateModal(false)}
                className="text-[#64748d] hover:text-[#0d253d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
                {/* Type Switcher */}
                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1.5">User Classification</label>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setCreateForm((prev) => ({
                          ...prev,
                          userType: "INTERNAL_EMPLOYEE",
                          role: "SITE_ENGINEER",
                          companyId: "",
                        }))
                      }
                      className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all ${
                        createForm.userType === "INTERNAL_EMPLOYEE"
                          ? "bg-white text-[#0d253d] shadow-xs"
                          : "text-[#64748d] hover:text-[#0d253d]"
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" /> JKSPDC Internal
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setCreateForm((prev) => ({
                          ...prev,
                          userType: "EXTERNAL_CONTRACTOR",
                          role: "CONTRACTOR",
                        }))
                      }
                      className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all ${
                        createForm.userType === "EXTERNAL_CONTRACTOR"
                          ? "bg-white text-[#0d253d] shadow-xs"
                          : "text-[#64748d] hover:text-[#0d253d]"
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5 text-amber-600" /> External Contractor
                    </button>
                  </div>
                </div>

                {/* Company selection if contractor */}
                {createForm.userType === "EXTERNAL_CONTRACTOR" && (
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">
                      Assign Contractor Company <span className="text-rose-500">*</span>
                    </label>
                    <SearchableCompanySelect
                      value={createForm.companyId}
                      onChange={(c) => setCreateForm((prev) => ({ ...prev, companyId: c ? c.id : "" }))}
                      disabled={saving}
                      required
                    />
                    <p className="text-[10px] text-[#64748d] mt-1">
                      Required. This guarantees the contractor can only access their company&apos;s assigned projects.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={saving}
                      value={createForm.name}
                      onChange={(e) => {
                        const newName = e.target.value;
                        const autoCode = calculateEmployeeCode({
                          name: newName,
                          role: createForm.role,
                          department: createForm.department,
                          existingCodes: users.map((u) => u.employeeId),
                        });
                        setCreateForm((prev) => ({
                          ...prev,
                          name: newName,
                          employeeId: !prev.employeeId || prev.employeeId.startsWith("JKSPDC-") ? autoCode : prev.employeeId,
                        }));
                      }}
                      placeholder="e.g. Rahul Verma"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      disabled={saving}
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                      placeholder="e.g. rahul@company.com"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Password & Credential Assignment */}
                <div className="bg-[#f6f9fc] border border-[#c3d5ea] rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[#0d253d]">
                      <Lock className="w-3.5 h-3.5 text-emerald-700" />
                      Login Password <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const newPass = generatePassword();
                        setCreateForm((prev) => ({ ...prev, password: newPass }));
                        setShowPassword(true);
                      }}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer bg-white px-2 py-0.5 rounded-md border border-emerald-200 shadow-2xs"
                    >
                      <Key className="w-3 h-3 text-emerald-700" /> Auto-Generate
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      disabled={saving}
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      placeholder="Enter min 6-character secure password or click Auto-Generate"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl pl-3.5 pr-20 py-2.5 text-xs font-mono text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {createForm.password && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(createForm.password);
                            setCopiedPassword(true);
                            setTimeout(() => setCopiedPassword(false), 2000);
                          }}
                          title="Copy password to clipboard"
                          className="p-1.5 text-[#64748d] hover:text-[#0d253d] rounded-md transition-colors cursor-pointer"
                        >
                          {copiedPassword ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        title={showPassword ? "Hide password" : "Show password"}
                        className="p-1.5 text-[#64748d] hover:text-[#0d253d] rounded-md transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-[#64748d]">
                    This password enables the user to log in via the email & password form on the portal login screen.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Role & Permissions</label>
                    <Select
                      value={createForm.role}
                      disabled={saving}
                      onChange={(e) => {
                        const newRole = e.target.value;
                        const autoCode = calculateEmployeeCode({
                          name: createForm.name,
                          role: newRole,
                          department: createForm.department,
                          existingCodes: users.map((u) => u.employeeId),
                        });
                        setCreateForm((prev) => ({
                          ...prev,
                          role: newRole,
                          employeeId: !prev.employeeId || prev.employeeId.startsWith("JKSPDC-") ? autoCode : prev.employeeId,
                        }));
                      }}
                      className="w-full"
                      triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      {createForm.userType === "EXTERNAL_CONTRACTOR" ? (
                        <option value="CONTRACTOR">Contractor (Executing Agency)</option>
                      ) : (
                        <>
                          <option value="SITE_ENGINEER">Site Engineer</option>
                          <option value="NODAL_OFFICER">Nodal Officer</option>
                          <option value="FINANCE_OFFICER">Finance Officer</option>
                          <option value="MANAGEMENT">Management (MD)</option>
                          <option value="ADMIN">System Administrator</option>
                          {availableRoles
                            .filter((r) => !r.isSystem)
                            .map((r) => (
                              <option key={r.name} value={r.name}>
                                {r.label} (Custom Role)
                              </option>
                            ))}
                        </>
                      )}
                    </Select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Designation</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={createForm.designation}
                      onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })}
                      placeholder="e.g. Project Manager, JE"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>
                </div>

                {createForm.userType === "INTERNAL_EMPLOYEE" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-[#0d253d] mb-1">Department / Wing</label>
                      <input
                        type="text"
                        disabled={saving}
                        value={createForm.department}
                        onChange={(e) => {
                          const newDept = e.target.value;
                          const autoCode = calculateEmployeeCode({
                            name: createForm.name,
                            role: createForm.role,
                            department: newDept,
                            existingCodes: users.map((u) => u.employeeId),
                          });
                          setCreateForm((prev) => ({
                            ...prev,
                            department: newDept,
                            employeeId: !prev.employeeId || prev.employeeId.startsWith("JKSPDC-") ? autoCode : prev.employeeId,
                          }));
                        }}
                        placeholder="e.g. Civil, Electric, Accounts"
                        className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block font-semibold text-[#0d253d]">Employee ID Code</label>
                        <button
                          type="button"
                          onClick={() => {
                            const autoCode = calculateEmployeeCode({
                              name: createForm.name,
                              role: createForm.role,
                              department: createForm.department,
                              existingCodes: users.map((u) => u.employeeId),
                            });
                            setCreateForm((prev) => ({ ...prev, employeeId: autoCode }));
                          }}
                          className="text-[10px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" /> Auto-Calculate
                        </button>
                      </div>
                      <input
                        type="text"
                        disabled={saving}
                        value={createForm.employeeId}
                        onChange={(e) => setCreateForm({ ...createForm, employeeId: e.target.value })}
                        placeholder="e.g. JKSPDC-CIV-SE-RV101"
                        className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Contact Phone</label>
                  <input
                    type="text"
                    disabled={saving}
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    placeholder="e.g. +91 94191 00000"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Sticky Modal Footer */}
              <div className="p-4 sm:p-5 border-t border-[#e3e8ee] bg-[#f8fafc] flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-emerald-700 text-white px-5 py-2 rounded-xl font-semibold hover:bg-emerald-800 flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-xs"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{saving ? "Provisioning..." : "Provision User"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-[#e3e8ee]">
            <div className="p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-[#0d253d] text-sm">Update User Account</h3>
              </div>
              <button
                disabled={saving}
                onClick={() => setEditingUser(null)}
                className="text-[#64748d] hover:text-[#0d253d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      disabled={saving}
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Email</label>
                    <input
                      type="email"
                      disabled
                      value={editForm.email}
                      className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-500 cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Role</label>
                    <Select
                      value={editForm.role}
                      disabled={saving}
                      onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                      className="w-full"
                      triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="NODAL_OFFICER">NODAL_OFFICER</option>
                      <option value="SITE_ENGINEER">SITE_ENGINEER</option>
                      <option value="FINANCE_OFFICER">FINANCE_OFFICER</option>
                      <option value="CONTRACTOR">CONTRACTOR</option>
                      <option value="MANAGEMENT">MANAGEMENT</option>
                      {availableRoles
                        .filter((r) => !r.isSystem)
                        .map((r) => (
                          <option key={r.name} value={r.name}>
                            {r.label} (Custom)
                          </option>
                        ))}
                    </Select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Designation</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={editForm.designation}
                      onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Department</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={editForm.department}
                      onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Contact Phone</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Optional Reset Password */}
                <div className="bg-[#f6f9fc] border border-[#c3d5ea] rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[#0d253d]">
                      <Lock className="w-3.5 h-3.5 text-emerald-700" />
                      Reset Password (Optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const newPass = generatePassword();
                        setEditForm((prev) => ({ ...prev, password: newPass }));
                        setShowEditPassword(true);
                      }}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer bg-white px-2 py-0.5 rounded-md border border-emerald-200 shadow-2xs"
                    >
                      <Key className="w-3 h-3 text-emerald-700" /> Auto-Generate
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showEditPassword ? "text" : "password"}
                      minLength={6}
                      disabled={saving}
                      value={editForm.password}
                      onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                      placeholder="Leave blank to keep existing password, or enter new one"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl pl-3.5 pr-20 py-2.5 text-xs font-mono text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowEditPassword(!showEditPassword)}
                        title={showEditPassword ? "Hide password" : "Show password"}
                        className="p-1.5 text-[#64748d] hover:text-[#0d253d] rounded-md transition-colors cursor-pointer"
                      >
                        {showEditPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-[#64748d]">
                    Set a new password only if the user forgot their password or requires a credential reset.
                  </p>
                </div>

                <div>
                  <label className="flex items-center gap-2 cursor-pointer mt-2">
                    <input
                      type="checkbox"
                      disabled={saving}
                      checked={editForm.isActive}
                      onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                      className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700"
                    />
                    <span className="font-semibold text-[#0d253d]">Account Active & Permitted to Login</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 p-4 border-t border-[#e3e8ee] bg-[#f8fafc] shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditingUser(null)}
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
                  <span>{saving ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Move to Trash Modal */}
      {archivingUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 text-center space-y-4 shadow-2xl border border-amber-100">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-[#0d253d] text-sm">Move User to Trash</h3>
              <p className="text-xs text-[#64748d] mt-1">
                Are you sure you want to deactivate <strong>{archivingUser.name}</strong>? Their login will be revoked, but all past documents, chats, and audit trails will remain preserved.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setArchivingUser(null)}
                className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold text-xs hover:bg-[#f6f9fc]"
              >
                Cancel
              </button>
              <button
                onClick={() => handleArchive(archivingUser.id)}
                className="bg-amber-600 text-white px-5 py-2 rounded-xl text-xs font-semibold hover:bg-amber-700 cursor-pointer"
              >
                Confirm Deactivation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hard Delete Modal */}
      {hardDeletingUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 text-center space-y-4 shadow-2xl border border-rose-100">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-[#0d253d] text-sm">Permanently Delete User</h3>
              <p className="text-xs text-[#64748d] mt-1">
                WARNING: This action is permanent and cannot be undone. User record <strong>{hardDeletingUser.name}</strong> ({hardDeletingUser.email}) will be wiped.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                disabled={deleting}
                onClick={() => setHardDeletingUser(null)}
                className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold text-xs hover:bg-[#f6f9fc]"
              >
                Cancel
              </button>
              <button
                disabled={deleting}
                onClick={handleHardDelete}
                className="bg-rose-600 text-white px-5 py-2 rounded-xl text-xs font-semibold hover:bg-rose-700 flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deleting ? "Deleting..." : "Permanently Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
