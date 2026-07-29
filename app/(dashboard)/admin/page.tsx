"use client";

import { useEffect, useState } from "react";
import { 
  Users, 
  FolderKanban, 
  ShieldCheck, 
  UserPlus, 
  Edit3, 
  Archive,
  RotateCcw,
  Trash2, 
  Plus, 
  Activity,
  CheckCircle2,
  AlertTriangle,
  X,
  Shield,
  Layers,
  FolderMinus
} from "lucide-react";
import { format } from "date-fns";

export default function AdminPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Section & Archive Views
  const [activeSection, setActiveSection] = useState<"users" | "projects">("users");
  const [userTab, setUserTab] = useState<"active" | "archived">("active");
  const [projectTab, setProjectTab] = useState<"active" | "archived">("active");

  // User Modals State
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [hardDeletingUser, setHardDeletingUser] = useState<any | null>(null);

  // Project Modals State
  const [editingProject, setEditingProject] = useState<any | null>(null);
  const [hardDeletingProject, setHardDeletingProject] = useState<any | null>(null);

  // Forms State
  const [userFormData, setUserFormData] = useState({
    name: "",
    email: "",
    role: "CONTRACTOR",
  });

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
        fetch("/api/projects?includeArchived=true"),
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

  // --- USER CRUD HANDLERS ---
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userFormData),
      });
      if (res.ok) {
        alert("✅ User created successfully!");
        setShowCreateUserModal(false);
        setUserFormData({ name: "", email: "", role: "CONTRACTOR" });
        fetchData();
      } else {
        const err = await res.json();
        alert("❌ Create user failed: " + (err.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error creating user: " + err.message);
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
        alert("✅ User updated successfully!");
        setEditingUser(null);
        fetchData();
      } else {
        const err = await res.json();
        alert("❌ Update user failed: " + (err.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error updating user: " + err.message);
    }
  };

  const handleArchiveUser = async (userId: string) => {
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ User moved to trash successfully!");
        fetchData();
      } else {
        alert("❌ Trash user failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error trashing user: " + err.message);
    }
  };

  const handleRestoreUser = async (userId: string) => {
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ User restored successfully!");
        fetchData();
      } else {
        alert("❌ Restore user failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error restoring user: " + err.message);
    }
  };

  const handleHardDeleteUser = async () => {
    if (!hardDeletingUser) return;
    try {
      const res = await fetch(`/api/users/${hardDeletingUser.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ User permanently deleted!");
        setHardDeletingUser(null);
        fetchData();
      } else {
        alert("❌ Hard delete user failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error deleting user: " + err.message);
    }
  };

  // --- PROJECT CRUD HANDLERS ---
  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    try {
      const val = parseFloat(projectFormData.contractValue);
      const res = await fetch(`/api/projects/${editingProject.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...projectFormData,
          contractValue: isNaN(val) ? 0 : val,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ Project updated successfully!");
        setEditingProject(null);
        fetchData();
      } else {
        alert("❌ Update project failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error updating project: " + err.message);
    }
  };

  const handleArchiveProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ Project moved to trash successfully!");
        fetchData();
      } else {
        alert("❌ Trash project failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error trashing project: " + err.message);
    }
  };

  const handleRestoreProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ Project restored successfully!");
        fetchData();
      } else {
        alert("❌ Restore project failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error restoring project: " + err.message);
    }
  };

  const handleHardDeleteProject = async () => {
    if (!hardDeletingProject) return;
    try {
      const res = await fetch(`/api/projects/${hardDeletingProject.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ Project permanently deleted!");
        setHardDeletingProject(null);
        fetchData();
      } else {
        alert("❌ Hard delete project failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error deleting project: " + err.message);
    }
  };

  // Filtered lists
  const activeUsers = users.filter((u) => !u.isArchived);
  const archivedUsers = users.filter((u) => u.isArchived);

  const activeProjects = projects.filter((p) => !p.isArchived);
  const archivedProjects = projects.filter((p) => p.isArchived);

  const totalContractPool = activeProjects.reduce((acc, p) => acc + (p.contractValue || 0), 0);

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            System Administrator <span className="font-semibold text-[#4527a0]">Control Panel</span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setUserFormData({ name: "", email: "", role: "CONTRACTOR" });
              setShowCreateUserModal(true);
            }}
            className="bg-[#4527a0] text-white text-xs font-semibold px-4 py-2.5 rounded-full hover:bg-[#311b92] transition-all shadow-sm flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" /> Provision New User
          </button>
        </div>
      </div>

      {/* System Overview Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Active System Users</span>
            <Users className="w-4 h-4 text-[#4527a0]" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <p className="text-2xl font-bold font-tabular text-[#0d253d]">{activeUsers.length}</p>
            <span className="text-[11px] text-amber-700 font-medium">({archivedUsers.length} in Trash)</span>
          </div>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Active Projects</span>
            <FolderKanban className="w-4 h-4 text-[#533afd]" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <p className="text-2xl font-bold font-tabular text-[#0d253d]">{activeProjects.length}</p>
            <span className="text-[11px] text-amber-700 font-medium">({archivedProjects.length} in Trash)</span>
          </div>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Active Contract Pool</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold font-tabular text-[#0d253d] mt-1">
            ₹{totalContractPool.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Main Section Navigation */}
      <div className="flex border-b border-[#e3e8ee] gap-8">
        <button
          onClick={() => setActiveSection("users")}
          className={`pb-3 text-xs font-medium flex items-center gap-2 border-b-2 transition-all ${
            activeSection === "users"
              ? "border-[#4527a0] text-[#4527a0] font-semibold"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Users className="w-4 h-4" /> User Management ({users.length})
        </button>

        <button
          onClick={() => setActiveSection("projects")}
          className={`pb-3 text-xs font-medium flex items-center gap-2 border-b-2 transition-all ${
            activeSection === "projects"
              ? "border-[#4527a0] text-[#4527a0] font-semibold"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <FolderKanban className="w-4 h-4" /> Project Registry ({projects.length})
        </button>
      </div>

      {/* SECTION 1: USER MANAGEMENT */}
      {activeSection === "users" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-[#f6f9fc] p-2.5 rounded-xl border border-[#e3e8ee]">
            <div className="flex gap-2">
              <button
                onClick={() => setUserTab("active")}
                className={`text-xs font-semibold px-4 py-1.5 rounded-lg transition-all ${
                  userTab === "active"
                    ? "bg-[#4527a0] text-white shadow-xs"
                    : "text-[#64748d] hover:text-[#0d253d]"
                }`}
              >
                Active Accounts ({activeUsers.length})
              </button>
              <button
                onClick={() => setUserTab("archived")}
                className={`text-xs font-semibold px-4 py-1.5 rounded-lg transition-all ${
                  userTab === "archived"
                    ? "bg-rose-700 text-white shadow-xs"
                    : "text-[#64748d] hover:text-[#0d253d]"
                }`}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1 inline" /> Trash ({archivedUsers.length})
              </button>
            </div>

            <button
              onClick={() => {
                setUserFormData({ name: "", email: "", role: "CONTRACTOR" });
                setShowCreateUserModal(true);
              }}
              className="bg-[#4527a0] text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-[#311b92] transition-all shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Provision New User
            </button>
          </div>

          <div className="bg-white border border-[#e3e8ee] rounded-2xl overflow-hidden shadow-xs">
            {(userTab === "active" ? activeUsers : archivedUsers).length === 0 ? (
              <div className="p-12 text-center text-xs text-[#64748d]">
                {userTab === "active"
                  ? "No active user accounts found."
                  : "Trash is empty."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
                    <tr>
                      <th className="p-4">User Name</th>
                      <th className="p-4">Email Address</th>
                      <th className="p-4">Assigned Role</th>
                      <th className="p-4">Account Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e3e8ee]">
                    {(userTab === "active" ? activeUsers : archivedUsers).map((user) => (
                      <tr key={user.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                        <td className="p-4 font-semibold text-[#0d253d]">{user.name}</td>
                        <td className="p-4 font-mono text-[#64748d]">{user.email}</td>
                        <td className="p-4">
                          <span className="text-[10px] bg-[#4527a0]/10 text-[#4527a0] px-3 py-1 rounded-full font-bold border border-[#4527a0]/20">
                            {user.role}
                          </span>
                        </td>
                        <td className="p-4">
                          {user.isArchived ? (
                            <span className="text-[10px] bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded-full font-bold">
                              In Trash
                            </span>
                          ) : (
                            <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full font-bold">
                              Active
                            </span>
                          )}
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
                            className="p-1.5 text-slate-600 hover:text-[#4527a0] hover:bg-slate-100 rounded-lg transition-all"
                            title="Edit User Details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {user.isArchived ? (
                            <>
                              <button
                                onClick={() => handleRestoreUser(user.id)}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-all flex items-center gap-1 text-[11px] font-semibold"
                                title="Restore User to Active"
                              >
                                <RotateCcw className="w-3.5 h-3.5" /> Restore
                              </button>
                              <button
                                onClick={() => setHardDeletingUser(user)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-all flex items-center gap-1 text-[11px] font-semibold"
                                title="Permanently Delete User"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Hard Delete
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleArchiveUser(user.id)}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                              title="Move to Trash"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: PROJECT REGISTRY */}
      {activeSection === "projects" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-[#f6f9fc] p-2.5 rounded-xl border border-[#e3e8ee]">
            <div className="flex gap-2">
              <button
                onClick={() => setProjectTab("active")}
                className={`text-xs font-semibold px-4 py-1.5 rounded-lg transition-all ${
                  projectTab === "active"
                    ? "bg-[#4527a0] text-white shadow-xs"
                    : "text-[#64748d] hover:text-[#0d253d]"
                }`}
              >
                Active Projects ({activeProjects.length})
              </button>
              <button
                onClick={() => setProjectTab("archived")}
                className={`text-xs font-semibold px-4 py-1.5 rounded-lg transition-all ${
                  projectTab === "archived"
                    ? "bg-rose-700 text-white shadow-xs"
                    : "text-[#64748d] hover:text-[#0d253d]"
                }`}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1 inline" /> Trash ({archivedProjects.length})
              </button>
            </div>

            <a
              href="/projects/new"
              className="bg-[#4527a0] text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-[#311b92] transition-all shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Initiate New Project
            </a>
          </div>

          <div className="bg-white border border-[#e3e8ee] rounded-2xl overflow-hidden shadow-xs">
            {(projectTab === "active" ? activeProjects : archivedProjects).length === 0 ? (
              <div className="p-12 text-center text-xs text-[#64748d]">
                {projectTab === "active"
                  ? "No active projects in the registry."
                  : "Trash is empty."}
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
                    {(projectTab === "active" ? activeProjects : archivedProjects).map((proj) => (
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
                          {proj.isArchived ? (
                            <span className="text-[10px] bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded-full font-bold">
                              In Trash ({proj.archivedAt ? format(new Date(proj.archivedAt), "MMM dd") : ""})
                            </span>
                          ) : (
                            <span className="text-[10px] bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-semibold">
                              {proj.status}
                            </span>
                          )}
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
                            className="p-1.5 text-slate-600 hover:text-[#4527a0] hover:bg-slate-100 rounded-lg transition-all"
                            title="Edit Project Metadata"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {proj.isArchived ? (
                            <>
                              <button
                                onClick={() => handleRestoreProject(proj.id)}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-all flex items-center gap-1 text-[11px] font-semibold"
                                title="Restore Project to Active Status"
                              >
                                <RotateCcw className="w-3.5 h-3.5" /> Restore
                              </button>
                              <button
                                onClick={() => setHardDeletingProject(proj)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-all flex items-center gap-1 text-[11px] font-semibold"
                                title="Permanently Delete Project"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Hard Delete
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleArchiveProject(proj.id)}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                              title="Move to Trash"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CREATE USER MODAL */}
      {showCreateUserModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#4527a0]" /> Provision User Account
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
                  className="bg-[#4527a0] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#311b92] transition-all"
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
                <Edit3 className="w-4 h-4 text-[#4527a0]" /> Edit User Account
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
                  className="bg-[#4527a0] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#311b92] transition-all"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE USER CONFIRM MODAL */}
      {hardDeletingUser && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4 text-center">
            <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Delete User Account</h3>
              <p className="text-xs text-[#64748d] mt-1">
                Are you sure you want to delete <strong>{hardDeletingUser.name}</strong> ({hardDeletingUser.email}) from the system?
              </p>
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setHardDeletingUser(null)}
                className="text-xs text-[#64748d] hover:underline px-4 py-2"
              >
                Cancel
              </button>
              <button
                onClick={handleHardDeleteUser}
                className="bg-rose-600 text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-rose-700 transition-all"
              >
                Delete User Account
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
                <Edit3 className="w-4 h-4 text-[#4527a0]" /> Edit Project Details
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
                  className="bg-[#4527a0] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#311b92] transition-all"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE PROJECT CONFIRM MODAL */}
      {hardDeletingProject && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4 text-center">
            <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Delete Project</h3>
              <p className="text-xs text-[#64748d] mt-1">
                Are you sure you want to delete <strong>{hardDeletingProject.title}</strong> and all linked phases, milestones, documents, and payments?
              </p>
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setHardDeletingProject(null)}
                className="text-xs text-[#64748d] hover:underline px-4 py-2"
              >
                Cancel
              </button>
              <button
                onClick={handleHardDeleteProject}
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
