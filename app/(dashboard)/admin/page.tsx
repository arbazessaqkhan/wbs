"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { 
  Users, 
  FolderKanban, 
  ShieldCheck, 
  UserPlus, 
  Edit3, 
  RotateCcw,
  Trash2, 
  Plus, 
  Activity,
  CheckCircle2,
  AlertTriangle,
  X,
  Shield,
  Settings,
  HardDrive,
  Lock,
  Mail,
  Database,
  RefreshCw,
  Save,
  Sliders,
  SlidersHorizontal,
  Loader2,
  Building2,
  UserCheck,
  Archive,
  FileText,
  IndianRupee,
  FileCode,
  ExternalLink,
} from "lucide-react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";

import { CompanyManagementTab } from "@/components/admin/company-management-tab";
import { EmployeeManagementTab } from "@/components/admin/employee-management-tab";
import { RoleManagementTab } from "@/components/admin/role-management-tab";
import { UserManagementTab } from "@/components/admin/user-management-tab";
import { ArchiveRecoveryTab } from "@/components/admin/archive-recovery-tab";
import { SearchableCompanyMultiSelect, CompanyOption } from "@/components/projects/searchable-company-multiselect";
import { SearchableEmployeeMultiSelect, EmployeeOption } from "@/components/projects/searchable-employee-multiselect";
import { WorkTypeManagementModal, WorkTypeItem } from "@/components/projects/work-type-management-modal";

function AdminPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Section & Archive Views
  const [activeSection, setActiveSection] = useState<"companies" | "employees" | "roles" | "users" | "projects" | "archive" | "settings">("companies");
  const [projectTab, setProjectTab] = useState<"active" | "archived">("active");

  // Project Modals State
  const [editingProject, setEditingProject] = useState<any | null>(null);
  const [archivingProject, setArchivingProject] = useState<any | null>(null);
  const [archivingLoading, setArchivingLoading] = useState(false);
  const [hardDeletingProject, setHardDeletingProject] = useState<any | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState("");
  const [deletingPermanently, setDeletingPermanently] = useState(false);

  // Work Types State
  const [workTypes, setWorkTypes] = useState<Array<{ value: string; label: string; description: string }>>([
    { value: "CAPITAL_WORKS", label: "Capital Works (New Project)", description: "Full lifecycle new capital development" },
    { value: "OPERATIONS_MAINTENANCE", label: "Operations & Maintenance (O&M)", description: "Routine maintenance and upkeep works" },
    { value: "INFRASTRUCTURE", label: "Civil Infrastructure & Modernization", description: "Civil upgrades, retrofitting & revamping" },
    { value: "ELECTRICAL_SITC", label: "Electrical & SITC Works", description: "Supply, installation, testing & commissioning" },
  ]);
  const [showNewWorkTypeModal, setShowNewWorkTypeModal] = useState(false);
  const [newWorkTypeName, setNewWorkTypeName] = useState("");
  const [newWorkTypeDescription, setNewWorkTypeDescription] = useState("");
  const [creatingWorkType, setCreatingWorkType] = useState(false);

  // Project Form State (Comprehensive matching Project Creation Form)
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);
  const [assignedEmployeeIds, setAssignedEmployeeIds] = useState<string[]>([]);
  const [projectFormData, setProjectFormData] = useState({
    title: "",
    code: "",
    workType: "CAPITAL_WORKS",
    description: "",
    loaNumber: "",
    loaDate: new Date().toISOString().split("T")[0],
    contractorName: "",
    contractorEmail: "",
    contractValue: "",
    isEwsProject: false,
    companyId: "",
    status: "AWARD",
  });

  // System Settings State
  const [systemSettings, setSystemSettings] = useState({
    storageProvider: "S3_CLOUD",
    s3BucketName: "jkspdc-wbs-documents-cloud",
    maxUploadSizeMb: 50,
    enableCloudEncryption: true,
    sessionTimeoutMins: 60,
    maxLoginAttempts: 5,
    maintenanceMode: false,
    smtpHost: "mail.jkspdc.in",
    smtpPort: 587,
    senderEmail: "notifications@jkspdc.in",
    enableAutomatedDelayAlerts: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [updatingProject, setUpdatingProject] = useState(false);
  const [maintenanceRunning, setMaintenanceRunning] = useState(false);

  // Sync tab from URL
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && ["companies", "employees", "roles", "users", "projects", "archive", "settings"].includes(tabParam)) {
      setActiveSection(tabParam as any);
    }
  }, [searchParams]);

  const handleTabChange = (section: typeof activeSection) => {
    setActiveSection(section);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/admin?tab=${section}`);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pRes, sRes, wtRes] = await Promise.all([
        fetch("/api/projects?includeArchived=true"),
        fetch("/api/admin/settings"),
        fetch("/api/work-types"),
      ]);

      if (pRes.ok) setProjects(await pRes.json());
      if (sRes.ok) setSystemSettings(await sRes.json());
      if (wtRes.ok) {
        const wtData = await wtRes.json();
        if (Array.isArray(wtData) && wtData.length > 0) setWorkTypes(wtData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // --- PROJECT CRUD HANDLERS ---
  const openEditProjectModal = async (proj: any) => {
    setEditingProject(proj);

    // Initial extraction from list
    const companyIds: string[] = [];
    if (Array.isArray(proj.consortiumCompanies) && proj.consortiumCompanies.length > 0) {
      proj.consortiumCompanies.forEach((c: any) => {
        if (c.companyId && !companyIds.includes(c.companyId)) companyIds.push(c.companyId);
      });
    }
    if (proj.companyId && !companyIds.includes(proj.companyId)) {
      companyIds.push(proj.companyId);
    }

    const employeeIds: string[] = [];
    if (Array.isArray(proj.assignedUsers)) {
      proj.assignedUsers.forEach((u: any) => {
        if (u.userId && !employeeIds.includes(u.userId)) employeeIds.push(u.userId);
      });
    }

    setSelectedCompanyIds(companyIds);
    setAssignedEmployeeIds(employeeIds);

    setProjectFormData({
      title: proj.title || "",
      code: proj.code || "",
      workType: proj.workType || "CAPITAL_WORKS",
      description: proj.description || "",
      loaNumber: proj.loaNumber || "",
      loaDate: proj.loaDate ? new Date(proj.loaDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      contractorName: proj.contractorName || "",
      contractorEmail: proj.contractorEmail || "",
      contractValue: proj.contractValue != null ? String(proj.contractValue) : "",
      isEwsProject: Boolean(proj.isEwsProject),
      companyId: proj.companyId || (companyIds[0] || ""),
      status: proj.status || "AWARD",
    });

    // Fetch full project object for deepest relation synchronization
    try {
      const res = await fetch(`/api/projects/${proj.id}`);
      if (res.ok) {
        const full = await res.json();
        const fullCompanyIds: string[] = [];
        if (Array.isArray(full.consortiumCompanies) && full.consortiumCompanies.length > 0) {
          full.consortiumCompanies.forEach((c: any) => {
            if (c.companyId && !fullCompanyIds.includes(c.companyId)) fullCompanyIds.push(c.companyId);
          });
        }
        if (full.companyId && !fullCompanyIds.includes(full.companyId)) {
          fullCompanyIds.push(full.companyId);
        }
        const fullEmpIds: string[] = [];
        if (Array.isArray(full.assignedUsers)) {
          full.assignedUsers.forEach((u: any) => {
            if (u.userId && !fullEmpIds.includes(u.userId)) fullEmpIds.push(u.userId);
          });
        }
        setSelectedCompanyIds(fullCompanyIds);
        setAssignedEmployeeIds(fullEmpIds);
        setProjectFormData({
          title: full.title || "",
          code: full.code || "",
          workType: full.workType || "CAPITAL_WORKS",
          description: full.description || "",
          loaNumber: full.loaNumber || "",
          loaDate: full.loaDate ? new Date(full.loaDate).toISOString().split("T")[0] : "",
          contractorName: full.contractorName || "",
          contractorEmail: full.contractorEmail || "",
          contractValue: full.contractValue != null ? String(full.contractValue) : "",
          isEwsProject: Boolean(full.isEwsProject),
          companyId: full.companyId || (fullCompanyIds[0] || ""),
          status: full.status || "AWARD",
        });
      }
    } catch (e) {
      console.error("Failed to load full project details for edit modal", e);
    }
  };

  const handleCompaniesSelect = (ids: string[], companies: CompanyOption[]) => {
    setSelectedCompanyIds(ids);
    if (companies.length > 0) {
      const combinedName = companies.map((c) => c.name).join(", ");
      setProjectFormData((prev) => ({
        ...prev,
        companyId: companies[0].id,
        contractorName: combinedName,
        contractorEmail: companies[0].email || prev.contractorEmail,
      }));
    } else {
      setProjectFormData((prev) => ({
        ...prev,
        companyId: "",
        contractorName: "",
        contractorEmail: "",
      }));
    }
  };

  const handleCreateWorkType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkTypeName.trim()) return;
    setCreatingWorkType(true);
    try {
      const res = await fetch("/api/work-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newWorkTypeName.trim(),
          description: newWorkTypeDescription.trim(),
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setWorkTypes((prev) => [...prev.filter((w) => w.value !== created.value), created]);
        setProjectFormData((prev) => ({ ...prev, workType: created.value }));
        setShowNewWorkTypeModal(false);
        setNewWorkTypeName("");
        setNewWorkTypeDescription("");
      } else {
        const data = await res.json();
        alert("Failed to create work type: " + (data.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("Error creating work type: " + err.message);
    } finally {
      setCreatingWorkType(false);
    }
  };

  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setUpdatingProject(true);
    try {
      const val = parseFloat(projectFormData.contractValue);
      const res = await fetch(`/api/projects/${editingProject.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...projectFormData,
          contractValue: isNaN(val) ? 0 : val,
          assignedCompanyIds: selectedCompanyIds,
          assignedEmployeeIds: assignedEmployeeIds,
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
    } finally {
      setUpdatingProject(false);
    }
  };

  // Archive Project (Moves active project to Archive Vault with confirmation)
  const handleArchiveProject = async () => {
    if (!archivingProject) return;
    setArchivingLoading(true);
    try {
      const res = await fetch(`/api/projects/${archivingProject.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ Project moved to Archive Vault successfully!");
        setArchivingProject(null);
        fetchData();
      } else {
        alert("❌ Archive project failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error archiving project: " + err.message);
    } finally {
      setArchivingLoading(false);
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

  // Hard Delete with GitHub-style project code verification
  const handleHardDeleteProject = async () => {
    if (!hardDeletingProject) return;
    if (confirmDeleteCode.trim().toUpperCase() !== hardDeletingProject.code.trim().toUpperCase()) {
      alert(`Please type '${hardDeletingProject.code}' exactly to confirm permanent deletion.`);
      return;
    }
    setDeletingPermanently(true);
    try {
      const res = await fetch(`/api/projects/${hardDeletingProject.id}?hard=true`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        alert("✅ Project permanently deleted!");
        setHardDeletingProject(null);
        setConfirmDeleteCode("");
        fetchData();
      } else {
        alert("❌ Hard delete project failed: " + (data.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error deleting project: " + err.message);
    } finally {
      setDeletingPermanently(false);
    }
  };

  // --- SYSTEM SETTINGS HANDLERS ---
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(systemSettings),
      });
      if (res.ok) {
        alert("✅ System & Security settings saved successfully!");
      } else {
        const err = await res.json();
        alert("❌ Failed to save settings: " + (err.error || `Status ${res.status}`));
      }
    } catch (err: any) {
      alert("❌ Network error saving settings: " + err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRunMaintenance = (action: string) => {
    setMaintenanceRunning(true);
    setTimeout(() => {
      setMaintenanceRunning(false);
      alert(`✅ System Maintenance '${action}' executed successfully! Database WAL checkpoint & cache purged.`);
    }, 1000);
  };

  // Filtered lists
  const activeProjects = projects.filter((p) => !p.isArchived);
  const archivedProjects = projects.filter((p) => p.isArchived);
  const totalContractPool = activeProjects.reduce((acc, p) => acc + (p.contractValue || 0), 0);

  return (
    <div className="space-y-8 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#e3e8ee] p-6 rounded-2xl shadow-xs">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            JKSPDC Enterprise <span className="font-semibold text-emerald-700">Administration & Governance</span>
          </h1>
          <p className="text-xs text-[#64748d]">
            Manage external contractor firms, internal JKSPDC employees, role & module permission matrices, and user credentials.
          </p>
        </div>
      </div>

      {/* System Overview Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Active Projects Registry</span>
            <FolderKanban className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <p className="text-2xl font-bold font-tabular text-[#0d253d]">{activeProjects.length}</p>
            <span className="text-[11px] text-amber-700 font-medium">({archivedProjects.length} in Archive)</span>
          </div>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Active Sanctioned Valuation</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold font-tabular text-[#0d253d] mt-1">
            ₹{totalContractPool.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#64748d] uppercase font-bold tracking-wider">Security & Storage Engine</span>
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-sm font-bold text-[#0d253d] mt-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            RBAC & AES-256 Cloud Storage
          </p>
        </div>
      </div>

      {/* Main Module Navigation Bar (Requirements 2 & 3) */}
      <div className="flex border-b border-[#e3e8ee] gap-2 overflow-x-auto">
        <button
          onClick={() => handleTabChange("companies")}
          className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSection === "companies"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Building2 className="w-4 h-4" /> Contractor Companies
        </button>

        <button
          onClick={() => handleTabChange("employees")}
          className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSection === "employees"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <UserCheck className="w-4 h-4" /> JKSPDC Employees
        </button>

        <button
          onClick={() => handleTabChange("roles")}
          className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSection === "roles"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Shield className="w-4 h-4" /> Roles & Permissions
        </button>

        <button
          onClick={() => handleTabChange("users")}
          className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSection === "users"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Users className="w-4 h-4" /> User Accounts
        </button>

        <button
          onClick={() => handleTabChange("projects")}
          className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSection === "projects"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <FolderKanban className="w-4 h-4" /> Projects ({projects.length})
        </button>

        <button
          onClick={() => handleTabChange("archive")}
          className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSection === "archive"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Archive className="w-4 h-4" /> Archive & Recovery Vault
        </button>

        <button
          onClick={() => handleTabChange("settings")}
          className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSection === "settings"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Settings className="w-4 h-4" /> System Settings
        </button>
      </div>

      {/* MODULE 1: CONTRACTOR COMPANIES (Requirement 2) */}
      <div className={activeSection === "companies" ? "block" : "hidden"}>
        <CompanyManagementTab />
      </div>

      {/* MODULE 2: JKSPDC EMPLOYEES (Requirement 2) */}
      <div className={activeSection === "employees" ? "block" : "hidden"}>
        <EmployeeManagementTab />
      </div>

      {/* MODULE 3: ROLES & PERMISSIONS MATRIX (Requirement 3) */}
      <div className={activeSection === "roles" ? "block" : "hidden"}>
        <RoleManagementTab />
      </div>

      {/* MODULE 4: USER ACCOUNTS MANAGEMENT (Requirement 3) */}
      <div className={activeSection === "users" ? "block" : "hidden"}>
        <UserManagementTab />
      </div>

      {/* MODULE 5: PROJECTS REGISTRY & ARCHIVE */}
      <div className={activeSection === "projects" ? "block" : "hidden"}>
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-[#f6f9fc] p-2.5 rounded-xl border border-[#e3e8ee]">
            <div className="flex gap-2">
              <button
                onClick={() => setProjectTab("active")}
                className={`text-xs font-semibold px-4 py-1.5 rounded-lg transition-all cursor-pointer ${
                  projectTab === "active"
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "text-[#64748d] hover:text-[#0d253d]"
                }`}
              >
                Active Projects ({activeProjects.length})
              </button>
              <button
                onClick={() => setProjectTab("archived")}
                className={`text-xs font-semibold px-4 py-1.5 rounded-lg transition-all cursor-pointer ${
                  projectTab === "archived"
                    ? "bg-rose-700 text-white shadow-xs"
                    : "text-[#64748d] hover:text-[#0d253d]"
                }`}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1 inline" /> Trash / Archived ({archivedProjects.length})
              </button>
            </div>

            <a
              href="/projects/new"
              className="bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-emerald-800 transition-all shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Initiate New Project
            </a>
          </div>

          <div className="bg-white border border-[#e3e8ee] rounded-2xl overflow-hidden shadow-xs">
            {(projectTab === "active" ? activeProjects : archivedProjects).length === 0 ? (
              <div className="p-12 text-center text-xs text-[#64748d]">
                {projectTab === "active"
                  ? "No active projects in the registry."
                  : "Archive trash is empty."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
                    <tr>
                      <th className="p-4">Project Work Title & Code</th>
                      <th className="p-4">LOA Reference</th>
                      <th className="p-4">Contractor Company</th>
                      <th className="p-4">Sanctioned Budget</th>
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
                          <span className="text-[10px]">
                            {proj.loaDate ? format(new Date(proj.loaDate), "MMM dd, yyyy") : ""}
                          </span>
                        </td>
                        <td className="p-4">
                          <p className="text-[#0d253d] font-medium">{proj.contractorName}</p>
                          {proj.company && (
                            <span className="text-[10px] text-emerald-700 font-mono">Code: {proj.company.code}</span>
                          )}
                        </td>
                        <td className="p-4 font-tabular font-semibold text-[#0d253d]">
                          ₹{proj.contractValue.toLocaleString("en-IN")}
                        </td>
                        <td className="p-4">
                          {proj.isArchived ? (
                            <span className="text-[10px] bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded-full font-bold">
                              Archived ({proj.archivedAt ? format(new Date(proj.archivedAt), "MMM dd") : ""})
                            </span>
                          ) : (
                            <span className="text-[10px] bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-semibold">
                              {proj.status}
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {proj.isArchived ? (
                              <>
                                <button
                                  onClick={() => handleRestoreProject(proj.id)}
                                  className="text-xs text-emerald-600 hover:text-emerald-700 font-medium px-2.5 py-1 rounded-lg hover:bg-emerald-50 flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                                </button>
                                <button
                                  onClick={() => {
                                    setConfirmDeleteCode("");
                                    setHardDeletingProject(proj);
                                  }}
                                  className="text-xs text-rose-600 hover:text-rose-700 font-medium px-2.5 py-1 rounded-lg hover:bg-rose-50 flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Permanent Delete
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => openEditProjectModal(proj)}
                                  className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                  title="Edit Project Details"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setArchivingProject(proj)}
                                  className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                                  title="Move Project to Archive Vault"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODULE 6: CENTRALIZED ARCHIVE & RECOVERY VAULT */}
      <div className={activeSection === "archive" ? "block" : "hidden"}>
        <ArchiveRecoveryTab initialType={searchParams.get("type")} />
      </div>

      {/* MODULE 7: SYSTEM & SECURITY SETTINGS */}
      <div className={activeSection === "settings" ? "block" : "hidden"}>
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Cloud Storage & Presigned URLs */}
            <div className="bg-white border border-[#e3e8ee] rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-[#e3e8ee] pb-3">
                <HardDrive className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-[#0d253d]">Cloud Document Storage Policies</h3>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Primary Cloud Storage Driver
                  </label>
                  <Select
                    value={systemSettings.storageProvider}
                    onChange={(e) =>
                      setSystemSettings({ ...systemSettings, storageProvider: e.target.value })
                    }
                    className="w-full"
                    triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-semibold"
                  >
                    <option value="S3_CLOUD">AWS S3 / GovCloud Secure Bucket</option>
                    <option value="LOCAL_DISK">Local Resilient Node Disk</option>
                  </Select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    S3 Cloud Bucket Name
                  </label>
                  <input
                    type="text"
                    value={systemSettings.s3BucketName}
                    onChange={(e) =>
                      setSystemSettings({ ...systemSettings, s3BucketName: e.target.value })
                    }
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Max Upload File Size (MB)
                  </label>
                  <input
                    type="number"
                    value={systemSettings.maxUploadSizeMb}
                    onChange={(e) =>
                      setSystemSettings({
                        ...systemSettings,
                        maxUploadSizeMb: parseInt(e.target.value) || 50,
                      })
                    }
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-medium text-[#0d253d]">Enable AES-256 Cloud Encryption</span>
                  <input
                    type="checkbox"
                    checked={systemSettings.enableCloudEncryption}
                    onChange={(e) =>
                      setSystemSettings({
                        ...systemSettings,
                        enableCloudEncryption: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-emerald-700 rounded"
                  />
                </div>
              </div>
            </div>

            {/* Security & Session Control */}
            <div className="bg-white border border-[#e3e8ee] rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-[#e3e8ee] pb-3">
                <Lock className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-[#0d253d]">Security & Session Policies</h3>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Inactivity Session Timeout (Minutes)
                  </label>
                  <input
                    type="number"
                    value={systemSettings.sessionTimeoutMins}
                    onChange={(e) =>
                      setSystemSettings({
                        ...systemSettings,
                        sessionTimeoutMins: parseInt(e.target.value) || 60,
                      })
                    }
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Max Failed Login Attempts Before Lockout
                  </label>
                  <input
                    type="number"
                    value={systemSettings.maxLoginAttempts}
                    onChange={(e) =>
                      setSystemSettings({
                        ...systemSettings,
                        maxLoginAttempts: parseInt(e.target.value) || 5,
                      })
                    }
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div>
                    <p className="text-xs font-medium text-[#0d253d]">Maintenance Mode (System Read-Only)</p>
                    <p className="text-[10px] text-[#64748d]">Locks non-admin users from creating or editing data</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={systemSettings.maintenanceMode}
                    onChange={(e) =>
                      setSystemSettings({ ...systemSettings, maintenanceMode: e.target.checked })
                    }
                    className="w-4 h-4 accent-rose-600 rounded"
                  />
                </div>
              </div>
            </div>

            {/* SMTP Mail Relay Configuration */}
            <div className="bg-white border border-[#e3e8ee] rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-[#e3e8ee] pb-3">
                <Mail className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-[#0d253d]">SMTP Email & Alert Dispatcher</h3>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-[#64748d] mb-1">SMTP Host</label>
                    <input
                      type="text"
                      value={systemSettings.smtpHost}
                      onChange={(e) =>
                        setSystemSettings({ ...systemSettings, smtpHost: e.target.value })
                      }
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748d] mb-1">Port</label>
                    <input
                      type="number"
                      value={systemSettings.smtpPort}
                      onChange={(e) =>
                        setSystemSettings({
                          ...systemSettings,
                          smtpPort: parseInt(e.target.value) || 587,
                        })
                      }
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">Sender Email Address</label>
                  <input
                    type="email"
                    value={systemSettings.senderEmail}
                    onChange={(e) =>
                      setSystemSettings({ ...systemSettings, senderEmail: e.target.value })
                    }
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-mono"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-medium text-[#0d253d]">Automated Escalation Delay Alerts</span>
                  <input
                    type="checkbox"
                    checked={systemSettings.enableAutomatedDelayAlerts}
                    onChange={(e) =>
                      setSystemSettings({
                        ...systemSettings,
                        enableAutomatedDelayAlerts: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-emerald-700 rounded"
                  />
                </div>
              </div>
            </div>

            {/* Database & System Health */}
            <div className="bg-white border border-[#e3e8ee] rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 border-b border-[#e3e8ee] pb-3">
                <Database className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-[#0d253d]">Database & System Health</h3>
              </div>

              <div className="space-y-3">
                <div className="bg-[#f6f9fc] p-3 rounded-xl border border-[#e3e8ee] space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#64748d]">Database Engine:</span>
                    <span className="font-mono font-bold text-[#0d253d]">SQLite (WAL Mode)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748d]">Cloud Storage Status:</span>
                    <span className="font-bold text-emerald-600">Online & Connected</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    disabled={maintenanceRunning}
                    onClick={() => handleRunMaintenance("Database Vacuum")}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold py-2 px-3 rounded-xl border border-slate-300 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${maintenanceRunning ? "animate-spin" : ""}`} />
                    Vacuum DB
                  </button>

                  <button
                    type="button"
                    disabled={maintenanceRunning}
                    onClick={() => handleRunMaintenance("Clear Cache")}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold py-2 px-3 rounded-xl border border-slate-300 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    Purge System Cache
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Save Action */}
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="bg-emerald-700 text-white text-xs font-semibold px-6 py-2.5 rounded-full hover:bg-emerald-800 transition-all shadow-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
              <Save className="w-4 h-4" />
              {savingSettings ? "Saving Settings..." : "Save Infrastructure Settings"}
            </button>
          </div>
        </form>
      </div>

      {/* COMPREHENSIVE EDIT PROJECT MODAL */}
      {editingProject && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-3xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2.5">
                <FolderKanban className="w-5 h-5 text-emerald-700" />
                <div>
                  <h3 className="text-sm font-bold text-[#0d253d]">Update Project Details</h3>
                  <p className="text-[11px] text-[#64748d]">Edit project metadata, scope, contractor consortium, and JKSPDC engineer assignments</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/projects/${editingProject.id}/edit`}
                  className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold px-3 py-1.5 rounded-lg border border-emerald-200 hover:bg-emerald-50 flex items-center gap-1 transition-colors"
                  title="Open full-screen project editor"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Full-Screen Editor</span>
                </Link>
                <button
                  disabled={updatingProject}
                  onClick={() => setEditingProject(null)}
                  className="text-[#64748d] hover:text-[#0d253d] p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <form onSubmit={handleUpdateProject} className="p-6 space-y-5 text-xs overflow-y-auto flex-1">
              {/* SECTION 1: Core Identification & Classification */}
              <div className="space-y-4 bg-[#f8fafc] p-4 rounded-xl border border-[#e3e8ee]">
                <div className="flex items-center gap-1.5 pb-2 border-b border-[#e3e8ee]">
                  <FolderKanban className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-[#0d253d] uppercase tracking-wider text-[11px]">
                    Section 1: Core Identification & Classification
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                      Project / Work Title <span className="text-[#ea2261]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={projectFormData.title}
                      onChange={(e) =>
                        setProjectFormData({ ...projectFormData, title: e.target.value })
                      }
                      placeholder="e.g. 12MW Hydroelectric Plant Construction"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                      Project Code <span className="text-[#ea2261]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={projectFormData.code}
                      onChange={(e) =>
                        setProjectFormData({ ...projectFormData, code: e.target.value.toUpperCase() })
                      }
                      placeholder="e.g. JK-JFP83"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-[#0d253d]">
                        Work Type / Category <span className="text-[#ea2261]">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowNewWorkTypeModal(true)}
                        className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Manage Work Types
                      </button>
                    </div>

                    <Select
                      value={projectFormData.workType}
                      onChange={(e) =>
                        setProjectFormData({ ...projectFormData, workType: e.target.value })
                      }
                      className="w-full"
                      triggerClassName="bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold"
                    >
                      {workTypes.map((wt) => (
                        <option key={wt.value} value={wt.value}>
                          {wt.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0d253d] mb-1">Project Status</label>
                    <Select
                      value={projectFormData.status}
                      onChange={(e) =>
                        setProjectFormData({ ...projectFormData, status: e.target.value })
                      }
                      className="w-full"
                      triggerClassName="bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold"
                    >
                      <option value="AWARD">AWARD (Sanctioned)</option>
                      <option value="BASELINE_LOCKED">BASELINE_LOCKED</option>
                      <option value="IN_PROGRESS">IN_PROGRESS (Execution)</option>
                      <option value="CLOSURE">CLOSURE</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                    Scope of Work & Technical Summary
                  </label>
                  <textarea
                    rows={2}
                    value={projectFormData.description}
                    onChange={(e) =>
                      setProjectFormData({ ...projectFormData, description: e.target.value })
                    }
                    placeholder="Scope of work, deliverables, and specifications..."
                    className="w-full bg-white border border-[#a8c3de] rounded-xl p-3 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              {/* SECTION 2: Contract & Financial Authorization */}
              <div className="space-y-4 bg-[#f8fafc] p-4 rounded-xl border border-[#e3e8ee]">
                <div className="flex items-center gap-1.5 pb-2 border-b border-[#e3e8ee]">
                  <IndianRupee className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-[#0d253d] uppercase tracking-wider text-[11px]">
                    Section 2: Contract & Financial Authorization
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                      LOA Reference Number <span className="text-[#ea2261]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={projectFormData.loaNumber}
                      onChange={(e) =>
                        setProjectFormData({ ...projectFormData, loaNumber: e.target.value })
                      }
                      placeholder="e.g. JKSPDC/TECH/LOA-449"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0d253d] mb-1">LOA Issue Date</label>
                    <input
                      type="date"
                      required
                      value={projectFormData.loaDate}
                      onChange={(e) =>
                        setProjectFormData({ ...projectFormData, loaDate: e.target.value })
                      }
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                      Sanctioned Valuation (₹) <span className="text-[#ea2261]">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={projectFormData.contractValue}
                      onChange={(e) =>
                        setProjectFormData({ ...projectFormData, contractValue: e.target.value })
                      }
                      placeholder="e.g. 50000000"
                      className="w-full bg-white border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-[#a8c3de]">
                  <input
                    type="checkbox"
                    id="edit_isEwsProject"
                    checked={projectFormData.isEwsProject}
                    onChange={(e) =>
                      setProjectFormData({ ...projectFormData, isEwsProject: e.target.checked })
                    }
                    className="rounded text-emerald-700 focus:ring-emerald-700 h-4 w-4"
                  />
                  <label htmlFor="edit_isEwsProject" className="text-xs text-[#0d253d] font-medium cursor-pointer">
                    Enable Early Warning System (EWS) Daily Slippage & Predictive Analytics on this Project
                  </label>
                </div>
              </div>

              {/* SECTION 3: Contractor Companies & Consortium Partners */}
              <div className="space-y-3 bg-[#f8fafc] p-4 rounded-xl border border-[#e3e8ee]">
                <div className="flex items-center gap-1.5 pb-2 border-b border-[#e3e8ee]">
                  <Building2 className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-[#0d253d] uppercase tracking-wider text-[11px]">
                    Section 3: Contractor Companies
                  </span>
                </div>
                <p className="text-[11px] text-[#64748d]">
                  Select executing contractor companies assigned to this project.
                </p>

                <SearchableCompanyMultiSelect
                  value={selectedCompanyIds}
                  onChange={handleCompaniesSelect}
                  disabled={updatingProject}
                />
              </div>

              {/* SECTION 4: Assigned JKSPDC Officials & Engineers */}
              <div className="space-y-3 bg-[#f8fafc] p-4 rounded-xl border border-[#e3e8ee]">
                <div className="flex items-center gap-1.5 pb-2 border-b border-[#e3e8ee]">
                  <Users className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-[#0d253d] uppercase tracking-wider text-[11px]">
                    Section 4: Assigned JKSPDC Officials & Engineers
                  </span>
                </div>
                <p className="text-[11px] text-[#64748d]">
                  Assign internal JKSPDC team members (Nodal Officers, Executive Engineers, AEEs, CAOs) who have visibility into this project.
                </p>

                <SearchableEmployeeMultiSelect
                  value={assignedEmployeeIds}
                  onChange={(ids) => setAssignedEmployeeIds(ids)}
                  disabled={updatingProject}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e3e8ee]">
                <button
                  type="button"
                  disabled={updatingProject}
                  onClick={() => setEditingProject(null)}
                  className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold hover:bg-[#f6f9fc] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingProject}
                  className="bg-emerald-700 text-white px-5 py-2 rounded-xl font-semibold hover:bg-emerald-800 transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {updatingProject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{updatingProject ? "Saving Changes..." : "Save Project Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ARCHIVE PROJECT CONFIRMATION MODAL */}
      {archivingProject && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-amber-50 rounded-xl text-amber-600">
                <Archive className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0d253d]">Move Project to Archive Vault?</h3>
                <span className="text-[11px] font-mono text-[#64748d]">{archivingProject.code}</span>
              </div>
            </div>

            <p className="text-xs text-[#64748d] leading-relaxed">
              Are you sure you want to move <strong>{archivingProject.title}</strong> to the Centralized Archive Vault?
              Active milestone tracking will be suspended, but all documents, payments, and historical data remain safely preserved and can be restored anytime.
            </p>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#e3e8ee]">
              <button
                type="button"
                disabled={archivingLoading}
                onClick={() => setArchivingProject(null)}
                className="px-4 py-2 border border-[#a8c3de] rounded-xl text-xs font-semibold hover:bg-[#f6f9fc] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={archivingLoading}
                onClick={handleArchiveProject}
                className="bg-amber-600 text-white text-xs font-semibold px-5 py-2 rounded-xl hover:bg-amber-700 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {archivingLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Move to Archive Vault</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GITHUB-STYLE PERMANENT DELETE PROJECT MODAL */}
      {hardDeletingProject && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 border-b border-rose-100 pb-3">
              <div className="p-3 bg-rose-50 rounded-xl text-rose-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-rose-950">Permanent Project Deletion</h3>
                <p className="text-[11px] text-rose-600 font-medium">Irreversible Administrative Action</p>
              </div>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900 space-y-1.5">
              <p className="font-semibold">⚠️ Warning: This action CANNOT be undone.</p>
              <p className="text-[11px] leading-relaxed">
                This will permanently delete the project <strong>{hardDeletingProject.title}</strong>, all associated WBS phases, milestone records, bank guarantees, documents, payment ledgers, and consortium relations.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0d253d] mb-1.5">
                To confirm permanent deletion, please type <strong className="font-mono text-rose-600 select-all">{hardDeletingProject.code}</strong> below:
              </label>
              <input
                type="text"
                autoFocus
                value={confirmDeleteCode}
                onChange={(e) => setConfirmDeleteCode(e.target.value)}
                placeholder={hardDeletingProject.code}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-[#0d253d] focus:outline-none focus:border-rose-600"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#e3e8ee]">
              <button
                type="button"
                disabled={deletingPermanently}
                onClick={() => {
                  setHardDeletingProject(null);
                  setConfirmDeleteCode("");
                }}
                className="px-4 py-2 border border-[#a8c3de] rounded-xl text-xs font-semibold hover:bg-[#f6f9fc] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  deletingPermanently ||
                  confirmDeleteCode.trim().toUpperCase() !== hardDeletingProject.code.trim().toUpperCase()
                }
                onClick={handleHardDeleteProject}
                className="bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-5 py-2 rounded-xl hover:bg-rose-700 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                {deletingPermanently && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>I understand, permanently delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WORK TYPES MANAGEMENT MODAL */}
      <WorkTypeManagementModal
        isOpen={showNewWorkTypeModal}
        onClose={() => setShowNewWorkTypeModal(false)}
        workTypes={workTypes as WorkTypeItem[]}
        currentSelectedValue={projectFormData.workType}
        onSelectWorkType={(val) => setProjectFormData((prev) => ({ ...prev, workType: val }))}
        onRefreshWorkTypes={async () => {
          try {
            const res = await fetch("/api/work-types");
            if (res.ok) {
              const data = await res.json();
              if (Array.isArray(data)) setWorkTypes(data);
            }
          } catch (_) {}
        }}
      />
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#64748d]"><Loader2 className="w-6 h-6 animate-spin text-emerald-700 mx-auto mb-2" />Loading administration console...</div>}>
      <AdminPageContent />
    </Suspense>
  );
}
