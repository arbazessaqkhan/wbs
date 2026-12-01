"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  UserCheck,
  Plus,
  Search,
  Edit3,
  Trash2,
  Mail,
  Phone,
  FolderKanban,
  Building2,
  Shield,
  Loader2,
  X,
  RefreshCw,
  AlertTriangle,
  BadgeCheck,
  Archive,
  Eye,
  EyeOff,
  KeyRound,
  Sparkles,
} from "lucide-react";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { calculateEmployeeCode } from "@/lib/emp-code";

export interface EmployeeItem {
  id: string;
  name: string;
  email: string;
  role: string;
  employeeId?: string | null;
  designation?: string | null;
  department?: string | null;
  phone?: string | null;
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  customRole?: { id: string; name: string } | null;
  projectsAssigned?: Array<{
    project: { id: string; code: string; title: string; status: string };
  }>;
}

// In-memory cache for instant zero-latency tab switching
let cachedEmployees: EmployeeItem[] | null = null;
let cachedRoles: Array<{ name: string; label: string; isSystem: boolean }> | null = null;

export function EmployeeManagementTab() {
  const [employees, setEmployees] = useState<EmployeeItem[]>(() => cachedEmployees || []);
  const [loading, setLoading] = useState(() => !cachedEmployees);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [availableRoles, setAvailableRoles] = useState<Array<{ name: string; label: string; isSystem: boolean }>>(() => cachedRoles || []);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeItem | null>(null);
  const [archivingEmployee, setArchivingEmployee] = useState<EmployeeItem | null>(null);

  // Forms state
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    employeeId: "",
    designation: "",
    department: "Civil & Hydro Projects",
    phone: "",
    role: "SITE_ENGINEER",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const generateStrongPassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%";
    let pass = "Jk@";
    for (let i = 0; i < 7; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pass;
  };

  const fetchEmployees = async (silent?: boolean | unknown) => {
    const isSilent = typeof silent === "boolean" ? silent : Boolean(cachedEmployees);
    if (!isSilent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append("search", search.trim());
      if (roleFilter !== "ALL") params.append("role", roleFilter);
      if (deptFilter !== "ALL") params.append("department", deptFilter);

      const res = await fetch(`/api/employees?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        cachedEmployees = data;
        setEmployees(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoles = async () => {
    if (cachedRoles) setAvailableRoles(cachedRoles);
    try {
      const res = await fetch("/api/roles");
      if (res.ok) {
        const data = await res.json();
        cachedRoles = data;
        setAvailableRoles(data);
      }
    } catch (err) {
      console.error("Failed to load roles", err);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [roleFilter, deptFilter]);

  useEffect(() => {
    fetchRoles();
  }, []);

  const recalculateEmpCode = (name: string, role: string, dept: string) => {
    return calculateEmployeeCode({
      name,
      role,
      department: dept,
      existingCodes: employees.map((e) => e.employeeId),
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchEmployees();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("JKSPDC Employee registered successfully!");
        setShowCreateModal(false);
        const defRole = "SITE_ENGINEER";
        const defDept = "Civil & Hydro Projects";
        setFormData({
          name: "",
          email: "",
          password: "",
          employeeId: recalculateEmpCode("", defRole, defDept),
          designation: "",
          department: defDept,
          phone: "",
          role: defRole,
        });
        fetchEmployees();
      } else {
        toast.error(data.error || "Failed to create employee");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create employee");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/employees/${editingEmployee.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Employee details updated successfully!");
        setEditingEmployee(null);
        fetchEmployees();
      } else {
        toast.error(data.error || "Failed to update employee");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to update employee");
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archivingEmployee) return;
    setArchiving(true);
    try {
      const res = await fetch(`/api/employees/${archivingEmployee.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Employee moved to Archive Vault successfully!");
        setArchivingEmployee(null);
        fetchEmployees();
      } else {
        toast.error(data.error || "Failed to archive employee");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to archive employee");
    } finally {
      setArchiving(false);
    }
  };

  const openEditModal = (emp: EmployeeItem) => {
    setEditingEmployee(emp);
    setShowEditPassword(false);
    setFormData({
      name: emp.name,
      email: emp.email,
      password: "",
      employeeId: emp.employeeId || "",
      designation: emp.designation || "",
      department: emp.department || "Civil & Hydro Projects",
      phone: emp.phone || "",
      role: emp.role,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-900/10 via-teal-900/10 to-slate-50 p-6 rounded-2xl border border-emerald-100">
        <div>
          <div className="flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-emerald-700" />
            <h2 className="text-lg font-bold text-[#0d253d]">JKSPDC Internal Employees & Engineering Staff</h2>
          </div>
          <p className="text-xs text-[#64748d] mt-1">
            Maintain official records for JKSPDC officers, site engineers, finance authorities, and project nodal members.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <Link
            href="/admin?tab=archive&type=EMPLOYEE"
            className="bg-amber-50 border border-amber-300 text-amber-900 px-3.5 py-2.5 rounded-xl text-xs font-semibold hover:bg-amber-100 transition-all flex items-center gap-1.5 shadow-xs"
          >
            <Archive className="w-4 h-4 text-amber-700" />
            <span>Archived Employees Vault</span>
          </Link>

          <button
            onClick={() => {
              const defRole = "SITE_ENGINEER";
              const defDept = "Civil & Hydro Projects";
              const generatedCode = recalculateEmpCode("", defRole, defDept);
              setFormData({
                name: "",
                email: "",
                password: "",
                employeeId: generatedCode,
                designation: "Executive Engineer",
                department: defDept,
                phone: "",
                role: defRole,
              });
              setShowPassword(false);
              setShowCreateModal(true);
            }}
            className="bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-semibold hover:bg-emerald-800 transition-all flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add JKSPDC Employee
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
            placeholder="Search by name, employee ID, designation..."
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-9 pr-4 py-2 text-xs text-[#0d253d] focus:outline-none focus:border-[#047857]"
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-44"
            triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Roles</option>
            <option value="NODAL_OFFICER">Nodal Officer</option>
            <option value="SITE_ENGINEER">Site Engineer</option>
            <option value="FINANCE_OFFICER">Finance Officer</option>
            <option value="MANAGEMENT">Management (MD)</option>
            <option value="ADMIN">System Admin</option>
          </Select>

          <Select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="w-44"
            triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Wings / Depts</option>
            <option value="Civil & Hydro Projects">Civil & Hydro Projects</option>
            <option value="Electrical & SITC Wing">Electrical & SITC Wing</option>
            <option value="Site Execution & Quality">Site Execution & Quality</option>
            <option value="Finance & Accounts Wing">Finance & Accounts Wing</option>
            <option value="Executive Management">Executive Management</option>
          </Select>

          <button
            onClick={fetchEmployees}
            title="Refresh"
            className="p-2 border border-[#a8c3de] rounded-xl hover:bg-[#f6f9fc] text-[#0d253d] transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#047857]" : ""}`} />
          </button>
        </div>
      </div>

      {/* Employees Table */}
      <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f6f9fc] text-[#0d253d] font-semibold border-b border-[#e3e8ee]">
              <tr>
                <th className="p-3.5 pl-6">Employee Identity</th>
                <th className="p-3.5">Employee ID</th>
                <th className="p-3.5">Role / Authority</th>
                <th className="p-3.5">Designation & Wing</th>
                <th className="p-3.5">Contact Details</th>
                <th className="p-3.5 text-center">Assigned Works</th>
                <th className="p-3.5 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748d]">
                    <Loader2 className="w-6 h-6 animate-spin text-[#047857] mx-auto mb-2" />
                    Loading JKSPDC employees...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748d]">
                    No JKSPDC employees found matching criteria.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="p-3.5 pl-6">
                      <div className="font-bold text-[#0d253d] text-xs flex items-center gap-1.5">
                        <span>{emp.name}</span>
                        {emp.role === "ADMIN" && (
                          <span title="System Admin"><BadgeCheck className="w-3.5 h-3.5 text-[#047857]" /></span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#64748d] mt-0.5">{emp.email}</div>
                    </td>

                    <td className="p-3.5">
                      <span className="font-mono text-xs bg-slate-100 text-[#0d253d] px-2 py-0.5 rounded font-bold">
                        {emp.employeeId || "—"}
                      </span>
                    </td>

                    <td className="p-3.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {emp.role.replace("_", " ")}
                      </span>
                    </td>

                    <td className="p-3.5">
                      <div className="font-medium text-[#0d253d]">{emp.designation || "Officer"}</div>
                      <div className="text-[10px] text-[#64748d]">{emp.department || "Engineering"}</div>
                    </td>

                    <td className="p-3.5">
                      <div className="text-[11px] text-[#0d253d]">
                        {emp.phone ? (
                          <span className="flex items-center gap-1 text-[#64748d]">
                            <Phone className="w-3 h-3" /> {emp.phone}
                          </span>
                        ) : (
                          <span className="text-[#94a3b8]">—</span>
                        )}
                      </div>
                    </td>

                    <td className="p-3.5 text-center">
                      <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full font-bold text-xs">
                        <FolderKanban className="w-3 h-3" />
                        {emp.projectsAssigned?.length || 0}
                      </span>
                    </td>

                    <td className="p-3.5 pr-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(emp)}
                          className="p-1.5 text-slate-500 hover:text-[#047857] hover:bg-slate-100 rounded-lg transition-colors"
                          title="Edit Employee"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setArchivingEmployee(emp)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Archive Employee"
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

      {/* Add Employee Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-[#e3e8ee]">
            <div className="p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-[#0d253d] text-sm">Onboard JKSPDC Employee</h3>
              </div>
              <button
                disabled={saving}
                onClick={() => setShowCreateModal(false)}
                className="text-[#64748d] hover:text-[#0d253d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">
                      Employee Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={saving}
                      value={formData.name}
                      onChange={(e) => {
                        const newName = e.target.value;
                        const newCode = recalculateEmpCode(newName, formData.role, formData.department);
                        setFormData({ ...formData, name: newName, employeeId: newCode });
                      }}
                      placeholder="e.g. Er. Farooq Ahmad"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-[#047857] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">
                      Official Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      disabled={saving}
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. farooq.ahmad@jkspdc.in"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-[#047857] disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-semibold text-[#0d253d]">Employee ID Code</label>
                      <button
                        type="button"
                        onClick={() => {
                          const newCode = recalculateEmpCode(formData.name, formData.role, formData.department);
                          setFormData((prev) => ({ ...prev, employeeId: newCode }));
                        }}
                        className="text-[10px] font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-0.5 hover:underline cursor-pointer"
                        title="Auto-calculate code from Name, Role and Department"
                      >
                        <Sparkles className="w-2.5 h-2.5" /> Auto
                      </button>
                    </div>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.employeeId}
                      onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                      placeholder="e.g. JKSPDC-EMP-0210"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] font-mono focus:outline-none focus:border-[#047857] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">System Role</label>
                    <Select
                      value={formData.role}
                      disabled={saving}
                      onChange={(e) => {
                        const newRole = e.target.value;
                        const newCode = recalculateEmpCode(formData.name, newRole, formData.department);
                        setFormData({ ...formData, role: newRole, employeeId: newCode });
                      }}
                      className="w-full"
                      triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      <option value="SITE_ENGINEER">Site Engineer (Field Inspector)</option>
                      <option value="NODAL_OFFICER">Nodal Officer (Project In-Charge)</option>
                      <option value="FINANCE_OFFICER">Finance Officer (Payment Authority)</option>
                      <option value="MANAGEMENT">Management (Executive Director)</option>
                      <option value="ADMIN">System Administrator</option>
                      {availableRoles
                        .filter((r) => !r.isSystem)
                        .map((r) => (
                          <option key={r.name} value={r.name}>
                            {r.label} (Custom)
                          </option>
                        ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Official Designation</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.designation}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                      placeholder="e.g. Executive Engineer (Civil)"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-[#047857] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Department / Wing</label>
                    <Select
                      value={formData.department}
                      disabled={saving}
                      onChange={(e) => {
                        const newDept = e.target.value;
                        const newCode = recalculateEmpCode(formData.name, formData.role, newDept);
                        setFormData({ ...formData, department: newDept, employeeId: newCode });
                      }}
                      className="w-full"
                      triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      <option value="Civil & Hydro Projects">Civil & Hydro Projects</option>
                      <option value="Electrical & SITC Wing">Electrical & SITC Wing</option>
                      <option value="Site Execution & Quality">Site Execution & Quality</option>
                      <option value="Finance & Accounts Wing">Finance & Accounts Wing</option>
                      <option value="Executive Management">Executive Management</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Mobile / Phone Number</label>
                  <input
                    type="text"
                    disabled={saving}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="e.g. +91 94191 88888"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-[#047857] disabled:opacity-60"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-[#0d253d] flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                      Portal Login Password <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, password: generateStrongPassword() }))}
                      className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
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
                      placeholder="Minimum 6 characters (or click Auto-Generate)"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-3.5 pr-10 py-2.5 text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0d253d] cursor-pointer"
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-[#64748d] mt-1">
                    This credential allows the employee to authenticate on the JKSPDC portal.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 p-4 border-t border-[#e3e8ee] bg-[#f8fafc] shrink-0">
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
                  <span>{saving ? "Registering..." : "Onboard Employee"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editingEmployee && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-[#e3e8ee]">
            <div className="p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#047857]" />
                <h3 className="font-bold text-[#0d253d] text-sm">Update Employee Profile</h3>
              </div>
              <button
                disabled={saving}
                onClick={() => setEditingEmployee(null)}
                className="text-[#64748d] hover:text-[#0d253d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Employee Name</label>
                    <input
                      type="text"
                      required
                      disabled={saving}
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-[#047857] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Email</label>
                    <input
                      type="email"
                      disabled
                      value={formData.email}
                      className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-500 cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Employee ID</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.employeeId}
                      onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] font-mono focus:outline-none focus:border-[#047857] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Role</label>
                    <Select
                      value={formData.role}
                      disabled={saving}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      className="w-full"
                      triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      <option value="SITE_ENGINEER">Site Engineer</option>
                      <option value="NODAL_OFFICER">Nodal Officer</option>
                      <option value="FINANCE_OFFICER">Finance Officer</option>
                      <option value="MANAGEMENT">Management (MD)</option>
                      <option value="ADMIN">System Administrator</option>
                      {availableRoles
                        .filter((r) => !r.isSystem)
                        .map((r) => (
                          <option key={r.name} value={r.name}>
                            {r.label} (Custom)
                          </option>
                        ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Designation</label>
                    <input
                      type="text"
                      disabled={saving}
                      value={formData.designation}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-[#047857] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0d253d] mb-1">Department</label>
                    <Select
                      value={formData.department}
                      disabled={saving}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className="w-full"
                      triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      <option value="Civil & Hydro Projects">Civil & Hydro Projects</option>
                      <option value="Electrical & SITC Wing">Electrical & SITC Wing</option>
                      <option value="Site Execution & Quality">Site Execution & Quality</option>
                      <option value="Finance & Accounts Wing">Finance & Accounts Wing</option>
                      <option value="Executive Management">Executive Management</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#0d253d] mb-1">Phone</label>
                  <input
                    type="text"
                    disabled={saving}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-[#047857] disabled:opacity-60"
                  />
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-[#0d253d] flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                      Reset Portal Password (Optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, password: generateStrongPassword() }))}
                      className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" /> Auto-Generate
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showEditPassword ? "text" : "password"}
                      disabled={saving}
                      value={formData.password || ""}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Leave blank to keep existing password"
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-3.5 pr-10 py-2.5 text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword(!showEditPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0d253d] cursor-pointer"
                    >
                      {showEditPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-[#64748d] mt-1">
                    Only enter a new password if you wish to overwrite this employee&apos;s current login password.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 p-4 border-t border-[#e3e8ee] bg-[#f8fafc] shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditingEmployee(null)}
                  className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold hover:bg-[#f6f9fc]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#047857] text-white px-5 py-2 rounded-xl font-semibold hover:bg-[#065f46] flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{saving ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal */}
      {archivingEmployee && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 text-center space-y-4 shadow-2xl border border-rose-100">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-[#0d253d] text-sm">Archive Employee Account</h3>
              <p className="text-xs text-[#64748d] mt-1">
                Are you sure you want to archive <strong>{archivingEmployee.name}</strong>? Their login will be deactivated, while preserving their historical inspection records and approval signatures.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                disabled={archiving}
                onClick={() => setArchivingEmployee(null)}
                className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold text-xs hover:bg-[#f6f9fc]"
              >
                Cancel
              </button>
              <button
                disabled={archiving}
                onClick={handleArchive}
                className="bg-rose-600 text-white px-5 py-2 rounded-xl text-xs font-semibold hover:bg-rose-700 flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {archiving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{archiving ? "Archiving..." : "Confirm Archive"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
