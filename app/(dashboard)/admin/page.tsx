"use client";

import { useEffect, useState } from "react";
import { 
  Users, 
  FolderKanban, 
  ShieldCheck, 
  UserPlus, 
  Edit3, 
  Trash2, 
  Plus, 
  Key, 
  Activity,
  CheckCircle2,
  AlertTriangle,
  X
} from "lucide-react";
import { format } from "date-fns";

export default function AdminPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"users" | "projects" | "system">("users");

  // User Modals State
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [deletingUser, setDeletingUser] = useState<any | null>(null);

  // Project Modals State
  const [editingProject, setEditingProject] = useState<any | null>(null);
  const [deletingProject, setDeletingProject] = useState<any | null>(null);

  // User Form State
  const [userFormData, setUserFormData] = useState({
    name: "",
    email: "",
    role: "CONTRACTOR",
  });

  // Project Form State
  const [projectFormData, setProjectFormData] = useState({
    title: "",
    code: "",
    loaNumber: "",
    contractorName: "",
    contractValue: "",
    status: "AWARD",
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [uRes, pRes] = await Promise.all([
        fetch("/api/users"),
        fetch("/api/projects"),
      ]);

      if (uRes.ok) setUsers(await uRes.json());
      if (pRes.ok) setProjects(await pRes.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handlers for User CRUD
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userFormData),
      });
      if (res.ok) {
        setShowCreateUserModal(false);
        setUserFormData({ name: "", email: "", role: "CONTRACTOR" });
        fetchData();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to create user");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userFormData),
      });
      if (res.ok) {
        setEditingUser(null);
        fetchData();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to update user");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    try {
      const res = await fetch(`/api/users/${deletingUser.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeletingUser(null);
        fetchData();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to delete user");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Handlers for Project CRUD
  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    try {
      const res = await fetch(`/api/projects/${editingProject.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...projectFormData,
          contractValue: parseFloat(projectFormData.contractValue),
        }),
      });
      if (res.ok) {
        setEditingProject(null);
        fetchData();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to update project");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteProject = async () => {
    if (!deletingProject) return;
    try {
      const res = await fetch(`/api/projects/${deletingProject.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeletingProject(null);
        fetchData();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to delete project");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const totalContractValue = projects.reduce((acc, p) => acc + (p.contractValue || 0), 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            System Administrator <span className="font-semibold text-[#533afd]">Master Control Panel</span>
          </h1>
          <p className="text-xs text-[#64748d]">
            Full System CRUD: User Account Provisioning, Role Allocation, Project Lifecycle Override & System Diagnostics
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setUserFormData({ name: "", email: "", role: "CONTRACTOR" });
              setShowCreateUserModal(true);
            }}
            className="bg-[#533afd] text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-[#4434d4] transition-all shadow-sm flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" /> Add User Account
          </button>
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Registered Users</span>
            <Users className="w-4 h-4 text-[#533afd]" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">{users.length}</p>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Active Projects</span>
            <FolderKanban className="w-4 h-4 text-[#533afd]" />
          </div>
          <p className="text-2xl font-bold font-tabular text-[#0d253d] mt-1">{projects.length}</p>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Total Contract Pool</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold font-tabular text-[#0d253d] mt-1">
            ₹{totalContractValue.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">RBAC Status</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-sm font-bold text-emerald-700 mt-2 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Enforced Strictly
          </p>
        </div>
      </div>

      {/* Main Control Tabs */}
      <div className="flex border-b border-[#e3e8ee] gap-8">
        <button
          onClick={() => setActiveTab("users")}
          className={`pb-3 text-xs font-medium flex items-center gap-2 border-b-2 transition-all ${
            activeTab === "users"
              ? "border-[#533afd] text-[#533afd] font-semibold"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Users className="w-4 h-4" /> User Management & RBAC ({users.length})
        </button>

        <button
          onClick={() => setActiveTab("projects")}
          className={`pb-3 text-xs font-medium flex items-center gap-2 border-b-2 transition-all ${
            activeTab === "projects"
              ? "border-[#533afd] text-[#533afd] font-semibold"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <FolderKanban className="w-4 h-4" /> Project Registry Master ({projects.length})
        </button>
      </div>

      {/* TAB 1: USER MANAGEMENT CRUD */}
      {activeTab === "users" && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0d253d]">Registered System Accounts</span>
            <button
              onClick={() => {
                setUserFormData({ name: "", email: "", role: "CONTRACTOR" });
                setShowCreateUserModal(true);
              }}
              className="text-xs text-[#533afd] font-semibold hover:underline flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> New Account
            </button>
          </div>

          {users.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#64748d]">
              No users found. Click "Add User Account" to provision the first account.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
                  <tr>
                    <th className="p-4">User Identity</th>
                    <th className="p-4">Email Address</th>
                    <th className="p-4">Assigned Role</th>
                    <th className="p-4">Authority & Permissions</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e3e8ee]">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                      <td className="p-4 font-semibold text-[#0d253d]">{user.name}</td>
                      <td className="p-4 font-mono text-[#64748d]">{user.email}</td>
                      <td className="p-4">
                        <span className="text-[10px] bg-[#533afd]/10 text-[#533afd] px-3 py-1 rounded-full font-bold border border-[#533afd]/20">
                          {user.role}
                        </span>
                      </td>
                      <td className="p-4 text-[#64748d]">
                        {user.role === "NODAL_OFFICER" && "Technical & WBS Baseline Lock Authority"}
                        {user.role === "CONTRACTOR" && "Execution & Schedule Progress Submissions"}
                        {user.role === "SITE_ENGINEER" && "Field Inspection & Physical Site Verification"}
                        {user.role === "FINANCE_OFFICER" && "3-Gate Eligibility Check & Payment Release"}
                        {user.role === "MANAGEMENT" && "Executive Telemetry & Strategic Review (Read-Only)"}
                        {user.role === "ADMIN" && "Master System Control & User Provisioning"}
                      </td>
                      <td className="p-4 text-right flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setEditingUser(user);
                            setUserFormData({
                              name: user.name,
                              email: user.email,
                              role: user.role,
                            });
                          }}
                          className="p-1.5 text-slate-600 hover:text-[#533afd] hover:bg-slate-100 rounded-lg transition-all"
                          title="Edit User"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingUser(user)}
                          className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                          title="Delete User"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PROJECT REGISTRY CRUD */}
      {activeTab === "projects" && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0d253d]">Project Registry Master Table</span>
          </div>

          {projects.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#64748d]">
              No projects registered yet in the database.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
                  <tr>
                    <th className="p-4">Project Work Title & Code</th>
                    <th className="p-4">LOA Reference</th>
                    <th className="p-4">Contractor</th>
                    <th className="p-4">Contract Value</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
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
                      </td>
                      <td className="p-4 text-[#0d253d] font-medium">{proj.contractorName}</td>
                      <td className="p-4 font-tabular font-semibold text-[#0d253d]">
                        ₹{proj.contractValue.toLocaleString("en-IN")}
                      </td>
                      <td className="p-4">
                        <span className="text-[10px] bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-semibold">
                          {proj.status}
                        </span>
                      </td>
                      <td className="p-4 text-right flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setEditingProject(proj);
                            setProjectFormData({
                              title: proj.title,
                              code: proj.code,
                              loaNumber: proj.loaNumber,
                              contractorName: proj.contractorName,
                              contractValue: proj.contractValue.toString(),
                              status: proj.status,
                            });
                          }}
                          className="p-1.5 text-slate-600 hover:text-[#533afd] hover:bg-slate-100 rounded-lg transition-all"
                          title="Edit Project Metadata"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingProject(proj)}
                          className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                          title="Delete Project & All Data"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CREATE USER MODAL */}
      {showCreateUserModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#533afd]" /> Provision New User Account
              </h3>
              <button onClick={() => setShowCreateUserModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={userFormData.name}
                  onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })}
                  placeholder="e.g. Er. Rajesh Sharma"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={userFormData.email}
                  onChange={(e) => setUserFormData({ ...userFormData, email: e.target.value })}
                  placeholder="rajesh.sharma@jkspdc.in"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Assigned System Role</label>
                <select
                  value={userFormData.role}
                  onChange={(e) => setUserFormData({ ...userFormData, role: e.target.value })}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                >
                  <option value="ADMIN">ADMIN — Master System Control</option>
                  <option value="NODAL_OFFICER">NODAL_OFFICER — Baseline & Technical Approval</option>
                  <option value="CONTRACTOR">CONTRACTOR — Execution & Submissions</option>
                  <option value="SITE_ENGINEER">SITE_ENGINEER — Field Physical Inspection</option>
                  <option value="FINANCE_OFFICER">FINANCE_OFFICER — Payment Eligibility Release</option>
                  <option value="MANAGEMENT">MANAGEMENT — MD Strategic Review (Read-Only)</option>
                </select>
              </div>

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateUserModal(false)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  Create User Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#533afd]" /> Edit User Account
              </h3>
              <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={userFormData.name}
                  onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={userFormData.email}
                  onChange={(e) => setUserFormData({ ...userFormData, email: e.target.value })}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Assigned System Role</label>
                <select
                  value={userFormData.role}
                  onChange={(e) => setUserFormData({ ...userFormData, role: e.target.value })}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                >
                  <option value="ADMIN">ADMIN — Master System Control</option>
                  <option value="NODAL_OFFICER">NODAL_OFFICER — Baseline & Technical Approval</option>
                  <option value="CONTRACTOR">CONTRACTOR — Execution & Submissions</option>
                  <option value="SITE_ENGINEER">SITE_ENGINEER — Field Physical Inspection</option>
                  <option value="FINANCE_OFFICER">FINANCE_OFFICER — Payment Eligibility Release</option>
                  <option value="MANAGEMENT">MANAGEMENT — MD Strategic Review (Read-Only)</option>
                </select>
              </div>

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE USER CONFIRM MODAL */}
      {deletingUser && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4 text-center">
            <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Confirm User Account Deletion</h3>
              <p className="text-xs text-[#64748d] mt-1">
                Are you sure you want to delete user <strong>{deletingUser.name}</strong> ({deletingUser.email})? This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setDeletingUser(null)}
                className="text-xs text-[#64748d] hover:underline px-4 py-2"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteUser}
                className="bg-rose-600 text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-rose-700 transition-all"
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROJECT MODAL */}
      {editingProject && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#533afd]" /> Edit Project Metadata
              </h3>
              <button onClick={() => setEditingProject(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Project Work Title</label>
                <input
                  type="text"
                  required
                  value={projectFormData.title}
                  onChange={(e) => setProjectFormData({ ...projectFormData, title: e.target.value })}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">Project Code</label>
                  <input
                    type="text"
                    required
                    value={projectFormData.code}
                    onChange={(e) => setProjectFormData({ ...projectFormData, code: e.target.value })}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">LOA Reference</label>
                  <input
                    type="text"
                    required
                    value={projectFormData.loaNumber}
                    onChange={(e) => setProjectFormData({ ...projectFormData, loaNumber: e.target.value })}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">Contractor Name</label>
                  <input
                    type="text"
                    required
                    value={projectFormData.contractorName}
                    onChange={(e) => setProjectFormData({ ...projectFormData, contractorName: e.target.value })}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">Contract Value (₹)</label>
                  <input
                    type="number"
                    required
                    value={projectFormData.contractValue}
                    onChange={(e) => setProjectFormData({ ...projectFormData, contractValue: e.target.value })}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE PROJECT CONFIRM MODAL */}
      {deletingProject && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4 text-center">
            <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Confirm Project Deletion</h3>
              <p className="text-xs text-[#64748d] mt-1">
                Are you sure you want to delete <strong>{deletingProject.title}</strong>? This will permanently delete all associated phases, milestones, documents, payments, and PERT nodes!
              </p>
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setDeletingProject(null)}
                className="text-xs text-[#64748d] hover:underline px-4 py-2"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteProject}
                className="bg-rose-600 text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-rose-700 transition-all"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
