"use client";

import { useState, useEffect } from "react";
import {
  Shield,
  ShieldCheck,
  Plus,
  Edit3,
  Trash2,
  Check,
  X,
  Loader2,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Layers,
  ChevronRight,
  Info,
} from "lucide-react";

import { MODULES, ROLES, DEFAULT_ROLE_PERMISSIONS } from "@/lib/rbac";

export interface SystemModuleInfo {
  id: string;
  label: string;
  description: string;
}

export interface RolePermissionItem {
  module: string;
  moduleLabel?: string;
  canView: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface RoleItem {
  id: string;
  name: string;
  label: string;
  description?: string | null;
  isSystem: boolean;
  userCount?: number;
  permissions: RolePermissionItem[];
}

const SYSTEM_ROLE_DESCRIPTIONS: Record<string, string> = {
  ADMIN: "Full system superuser with unrestricted access across all modules and operations.",
  SITE_ENGINEER: "Field officer conducting on-site milestone inspections, technical checks, and site logs.",
  NODAL_OFFICER: "JKSPDC Project Owner managing WBS baselines, approvals, documents, and contractor supervision.",
  FINANCE_OFFICER: "Disbursement authority verifying RA bills, bank guarantees, and executing fund releases.",
  CONTRACTOR: "External executing agency proposing WBS schedules, uploading deliverables, and claiming bills.",
  MANAGEMENT: "Strategic executive overview (MD & Directors) for real-time progress, financial KPIs, and delay analytics.",
};

function getInitialSystemRoles(): RoleItem[] {
  return Object.keys(ROLES).map((roleKey) => {
    const perms = (DEFAULT_ROLE_PERMISSIONS as any)[roleKey] || {};
    const permissionsArray = MODULES.map((m) => {
      const p = perms[m.id] || { canView: false, canAdd: false, canEdit: false, canDelete: false };
      return {
        module: m.id,
        moduleLabel: m.label,
        canView: Boolean(p.canView),
        canAdd: Boolean(p.canAdd),
        canEdit: Boolean(p.canEdit),
        canDelete: Boolean(p.canDelete),
      };
    });

    return {
      id: `sys-${roleKey}`,
      name: roleKey,
      label: roleKey.replace(/_/g, " "),
      description: SYSTEM_ROLE_DESCRIPTIONS[roleKey] || "Standard system role",
      isSystem: true,
      permissions: permissionsArray,
    };
  });
}

export function RoleManagementTab() {
  const initialSystemRoles = getInitialSystemRoles();
  const [roles, setRoles] = useState<RoleItem[]>(initialSystemRoles);
  const [modules, setModules] = useState<SystemModuleInfo[]>([...MODULES]);
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<RoleItem | null>(initialSystemRoles[0] || null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);

  // New role form state
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPermissions, setFormPermissions] = useState<Record<string, { canView: boolean; canAdd: boolean; canEdit: boolean; canDelete: boolean }>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchRoles = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/roles");
      if (res.ok) {
        const data = await res.json();
        if (data.roles && data.roles.length > 0) {
          setRoles(data.roles);
          setSelectedRole((prev) => {
            if (!prev) return data.roles[0];
            return data.roles.find((r: RoleItem) => r.name === prev.name) || data.roles[0];
          });
        }
        if (data.modules && data.modules.length > 0) {
          setModules(data.modules);
        }
      }
    } catch (err) {
      console.error("Failed to load custom roles:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  const openCreateModal = () => {
    setFormName("");
    setFormDesc("");
    const initialPerms: Record<string, any> = {};
    modules.forEach((m) => {
      initialPerms[m.id] = { canView: true, canAdd: false, canEdit: false, canDelete: false };
    });
    setFormPermissions(initialPerms);
    setShowCreateModal(true);
  };

  const openEditModal = (role: RoleItem) => {
    setEditingRole(role);
    setFormName(role.name);
    setFormDesc(role.description || "");
    const initialPerms: Record<string, any> = {};
    modules.forEach((m) => {
      const existing = role.permissions.find((p) => p.module === m.id);
      initialPerms[m.id] = {
        canView: Boolean(existing?.canView),
        canAdd: Boolean(existing?.canAdd),
        canEdit: Boolean(existing?.canEdit),
        canDelete: Boolean(existing?.canDelete),
      };
    });
    setFormPermissions(initialPerms);
  };

  const handleTogglePerm = (moduleId: string, op: "canView" | "canAdd" | "canEdit" | "canDelete") => {
    setFormPermissions((prev) => {
      const current = prev[moduleId] || { canView: false, canAdd: false, canEdit: false, canDelete: false };
      return {
        ...prev,
        [moduleId]: {
          ...current,
          [op]: !current[op],
        },
      };
    });
  };

  const handleSelectAllForModule = (moduleId: string, enable: boolean) => {
    setFormPermissions((prev) => ({
      ...prev,
      [moduleId]: {
        canView: enable,
        canAdd: enable,
        canEdit: enable,
        canDelete: enable,
      },
    }));
  };

  const handleSelectAllGlobal = (enable: boolean) => {
    const updated: Record<string, any> = {};
    modules.forEach((m) => {
      updated[m.id] = { canView: enable, canAdd: enable, canEdit: enable, canDelete: enable };
    });
    setFormPermissions(updated);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const permsArray = Object.entries(formPermissions).map(([modId, p]) => ({
        module: modId,
        canView: p.canView,
        canAdd: p.canAdd,
        canEdit: p.canEdit,
        canDelete: p.canDelete,
      }));

      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName,
          description: formDesc,
          permissions: permsArray,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert("✅ Custom role created successfully!");
        setShowCreateModal(false);
        fetchRoles();
      } else {
        alert("❌ Failed to create role: " + (data.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("❌ Error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;
    setSaving(true);
    try {
      const permsArray = Object.entries(formPermissions).map(([modId, p]) => ({
        module: modId,
        canView: p.canView,
        canAdd: p.canAdd,
        canEdit: p.canEdit,
        canDelete: p.canDelete,
      }));

      const res = await fetch(`/api/roles/${editingRole.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: formDesc,
          permissions: permsArray,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert("✅ Role permissions updated successfully!");
        setEditingRole(null);
        fetchRoles();
      } else {
        alert("❌ Failed to update role: " + (data.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("❌ Error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingRole) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/roles/${deletingRole.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ Role deleted successfully!");
        setDeletingRole(null);
        fetchRoles();
      } else {
        alert("❌ Failed: " + (data.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("❌ Error: " + err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-900/10 via-teal-900/10 to-slate-50 p-6 rounded-2xl border border-emerald-100">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-700" />
            <h2 className="text-lg font-bold text-[#0d253d]">Role Governance & Module Permissions Matrix</h2>
          </div>
          <p className="text-xs text-[#64748d] mt-1">
            Display module-wise permissions (Add, View, Edit, Delete) for default roles and create custom organizational roles.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-semibold hover:bg-emerald-800 transition-all flex items-center gap-2 shadow-sm self-start md:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Create Custom Role
        </button>
      </div>

      {/* Role Selection Tabs */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3 border-b border-[#e3e8ee] pb-3">
          <span className="text-xs font-bold text-[#0d253d] uppercase tracking-wider">
            Select Role to Inspect Permissions Matrix ({roles.length} Roles)
          </span>
          <button
            onClick={fetchRoles}
            title="Refresh"
            className="p-1.5 border border-[#a8c3de] rounded-lg hover:bg-[#f6f9fc] text-[#0d253d]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-emerald-700" : ""}`} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {roles.map((r) => {
            const isSelected = selectedRole?.name === r.name;
            return (
              <button
                key={r.id}
                onClick={() => setSelectedRole(r)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                  isSelected
                    ? "bg-[#06281e] text-white border-emerald-700 shadow-md ring-2 ring-emerald-700/30"
                    : "bg-[#f8fafc] hover:bg-white text-[#0d253d] border-[#e2e8f0] hover:border-[#a8c3de]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                    {r.isSystem ? "System" : "Custom"}
                  </span>
                  {r.isSystem ? (
                    <Lock className={`w-3 h-3 ${isSelected ? "text-emerald-300" : "text-slate-400"}`} />
                  ) : (
                    <span className="text-[10px] bg-amber-100 text-amber-800 px-1 rounded font-bold">New</span>
                  )}
                </div>
                <div className="font-bold text-xs mt-1.5 truncate">{r.label}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Role Detailed Permissions Matrix */}
      {selectedRole && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl overflow-hidden shadow-xs">
          {/* Role Header */}
          <div className="p-5 border-b border-[#e3e8ee] bg-[#f8fafc] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-emerald-700" />
                <h3 className="text-base font-bold text-[#0d253d]">{selectedRole.label}</h3>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                    selectedRole.isSystem
                      ? "bg-slate-200 text-slate-700"
                      : "bg-amber-100 text-amber-800 border border-amber-300"
                  }`}
                >
                  {selectedRole.isSystem ? "Predefined System Role" : "Custom User Role"}
                </span>
              </div>
              <p className="text-xs text-[#64748d] mt-1">{selectedRole.description}</p>
            </div>

            {!selectedRole.isSystem && (
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  onClick={() => openEditModal(selectedRole)}
                  className="bg-white border border-[#a8c3de] text-[#0d253d] px-3 py-1.5 rounded-xl text-xs font-semibold hover:bg-[#f6f9fc] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-emerald-700" /> Edit Permissions
                </button>
                <button
                  onClick={() => setDeletingRole(selectedRole)}
                  className="bg-white border border-rose-200 text-rose-600 px-3 py-1.5 rounded-xl text-xs font-semibold hover:bg-rose-50 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Role
                </button>
              </div>
            )}
          </div>

          {/* Module-wise Operations Table (Requirement 3) */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f6f9fc] text-[#0d253d] font-semibold border-b border-[#e3e8ee]">
                <tr>
                  <th className="p-3.5 pl-6">Functional Module</th>
                  <th className="p-3.5 text-center w-28">View</th>
                  <th className="p-3.5 text-center w-28">Add</th>
                  <th className="p-3.5 text-center w-28">Edit</th>
                  <th className="p-3.5 text-center w-28 pr-6">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3e8ee]">
                {selectedRole.permissions.map((perm) => (
                  <tr key={perm.module} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="p-3.5 pl-6">
                      <div className="font-bold text-[#0d253d]">{perm.moduleLabel || perm.module}</div>
                      <div className="text-[10px] text-[#64748d] mt-0.5">
                        {modules.find((m) => m.id === perm.module)?.description || "Module operation authorization"}
                      </div>
                    </td>

                    {/* View */}
                    <td className="p-3.5 text-center">
                      {perm.canView ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-bold text-[11px] border border-emerald-200">
                          <Check className="w-3 h-3 text-emerald-600" /> Permitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400 font-mono text-[11px]">
                          <X className="w-3 h-3 text-slate-300" /> No Access
                        </span>
                      )}
                    </td>

                    {/* Add */}
                    <td className="p-3.5 text-center">
                      {perm.canAdd ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-bold text-[11px] border border-emerald-200">
                          <Check className="w-3 h-3 text-emerald-600" /> Permitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400 font-mono text-[11px]">
                          <X className="w-3 h-3 text-slate-300" /> Restricted
                        </span>
                      )}
                    </td>

                    {/* Edit */}
                    <td className="p-3.5 text-center">
                      {perm.canEdit ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-bold text-[11px] border border-emerald-200">
                          <Check className="w-3 h-3 text-emerald-600" /> Permitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400 font-mono text-[11px]">
                          <X className="w-3 h-3 text-slate-300" /> Restricted
                        </span>
                      )}
                    </td>

                    {/* Delete */}
                    <td className="p-3.5 text-center pr-6">
                      {perm.canDelete ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-bold text-[11px] border border-emerald-200">
                          <Check className="w-3 h-3 text-emerald-600" /> Permitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400 font-mono text-[11px]">
                          <X className="w-3 h-3 text-slate-300" /> Restricted
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Custom Role Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl border border-[#e3e8ee] max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#047857]" />
                <h3 className="font-bold text-[#0d253d] text-sm">Create New Role & Module Permissions</h3>
              </div>
              <button
                disabled={saving}
                onClick={() => setShowCreateModal(false)}
                className="text-[#64748d] hover:text-[#0d253d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">
                    Role Title / Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={saving}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. QUALITY_AUDITOR, SAFETY_OFFICER"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-[#047857] uppercase disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Role Description</label>
                  <input
                    type="text"
                    disabled={saving}
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="e.g. Conducts structural safety audits and field certifications"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Permission Matrix Controls */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-2">
                  <h4 className="font-bold text-[#0d253d] text-xs">Configure Module-Wise Operations Matrix</h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectAllGlobal(true)}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-[#a8c3de]">•</span>
                    <button
                      type="button"
                      onClick={() => handleSelectAllGlobal(false)}
                      className="text-[11px] font-semibold text-[#64748d] hover:underline"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="border border-[#e3e8ee] rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f6f9fc] text-[#0d253d] font-semibold border-b border-[#e3e8ee]">
                      <tr>
                        <th className="p-3 pl-4">Module</th>
                        <th className="p-3 text-center">View</th>
                        <th className="p-3 text-center">Add</th>
                        <th className="p-3 text-center">Edit</th>
                        <th className="p-3 text-center pr-4">Delete</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e3e8ee]">
                      {modules.map((m) => {
                        const p = formPermissions[m.id] || { canView: false, canAdd: false, canEdit: false, canDelete: false };
                        return (
                          <tr key={m.id} className="hover:bg-[#f8fafc]">
                            <td className="p-3 pl-4 font-semibold text-[#0d253d]">
                              <div>{m.label}</div>
                              <div className="text-[10px] text-[#64748d] font-normal">{m.description}</div>
                            </td>

                            <td className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={p.canView}
                                onChange={() => handleTogglePerm(m.id, "canView")}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>

                            <td className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={p.canAdd}
                                onChange={() => handleTogglePerm(m.id, "canAdd")}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>

                            <td className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={p.canEdit}
                                onChange={() => handleTogglePerm(m.id, "canEdit")}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>

                            <td className="p-3 text-center pr-4">
                              <input
                                type="checkbox"
                                checked={p.canDelete}
                                onChange={() => handleTogglePerm(m.id, "canDelete")}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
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
                  <span>{saving ? "Saving Role..." : "Create Role"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Custom Role Modal */}
      {editingRole && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl border border-[#e3e8ee] max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-[#0d253d] text-sm">Edit Role: {editingRole.name}</h3>
              </div>
              <button
                disabled={saving}
                onClick={() => setEditingRole(null)}
                className="text-[#64748d] hover:text-[#0d253d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              <div>
                <label className="block font-semibold text-[#0d253d] mb-1">Role Description</label>
                <input
                  type="text"
                  disabled={saving}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-2">
                  <h4 className="font-bold text-[#0d253d] text-xs">Update Module-Wise Operations Matrix</h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectAllGlobal(true)}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-[#a8c3de]">•</span>
                    <button
                      type="button"
                      onClick={() => handleSelectAllGlobal(false)}
                      className="text-[11px] font-semibold text-[#64748d] hover:underline"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="border border-[#e3e8ee] rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f6f9fc] text-[#0d253d] font-semibold border-b border-[#e3e8ee]">
                      <tr>
                        <th className="p-3 pl-4">Module</th>
                        <th className="p-3 text-center">View</th>
                        <th className="p-3 text-center">Add</th>
                        <th className="p-3 text-center">Edit</th>
                        <th className="p-3 text-center pr-4">Delete</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e3e8ee]">
                      {modules.map((m) => {
                        const p = formPermissions[m.id] || { canView: false, canAdd: false, canEdit: false, canDelete: false };
                        return (
                          <tr key={m.id} className="hover:bg-[#f8fafc]">
                            <td className="p-3 pl-4 font-semibold text-[#0d253d]">
                              <div>{m.label}</div>
                              <div className="text-[10px] text-[#64748d] font-normal">{m.description}</div>
                            </td>

                            <td className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={p.canView}
                                onChange={() => handleTogglePerm(m.id, "canView")}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>

                            <td className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={p.canAdd}
                                onChange={() => handleTogglePerm(m.id, "canAdd")}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>

                            <td className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={p.canEdit}
                                onChange={() => handleTogglePerm(m.id, "canEdit")}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>

                            <td className="p-3 text-center pr-4">
                              <input
                                type="checkbox"
                                checked={p.canDelete}
                                onChange={() => handleTogglePerm(m.id, "canDelete")}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e3e8ee]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditingRole(null)}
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
                  <span>{saving ? "Updating..." : "Update Role"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingRole && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 text-center space-y-4 shadow-2xl border border-rose-100">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-[#0d253d] text-sm">Delete Role: {deletingRole.name}</h3>
              <p className="text-xs text-[#64748d] mt-1">
                Are you sure you want to permanently delete this role? Any module permissions assigned under this role will be removed.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                disabled={deleting}
                onClick={() => setDeletingRole(null)}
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
                <span>{deleting ? "Deleting..." : "Confirm Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
