"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { can } from "@/lib/rbac";
import {
  ShieldAlert,
  FolderPlus,
  ArrowLeft,
  FileText,
  IndianRupee,
  Building2,
  UploadCloud,
  CheckCircle2,
  Plus,
  Loader2,
  X,
  FileCode,
  Users,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";
import { Select } from "@/components/ui/select";
import { SearchableCompanyMultiSelect, CompanyOption } from "@/components/projects/searchable-company-multiselect";
import { SearchableEmployeeMultiSelect, EmployeeOption } from "@/components/projects/searchable-employee-multiselect";
import { WorkTypeManagementModal, WorkTypeItem } from "@/components/projects/work-type-management-modal";

export default function CreateProjectPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const { data: session } = useSession();

  const [assignedEmployeeIds, setAssignedEmployeeIds] = useState<string[]>([]);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);
  const [worksList, setWorksList] = useState<any[]>([]);
  const [loadingWorksList, setLoadingWorksList] = useState(false);

  useEffect(() => {
    async function fetchWorks() {
      setLoadingWorksList(true);
      try {
        const res = await fetch("/api/works");
        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data) ? data : data.works || [];
          setWorksList(items);
        }
      } catch (e) {
        console.error("Failed to load works in projects/new", e);
      } finally {
        setLoadingWorksList(false);
      }
    }
    fetchWorks();
  }, []);

  const [workTypes, setWorkTypes] = useState<WorkTypeItem[]>([
    { value: "CAPITAL_WORKS", label: "Capital Works (New Project)", description: "Full lifecycle new capital development", count: 0, isDefault: true },
    { value: "OPERATIONS_MAINTENANCE", label: "Operations & Maintenance (O&M)", description: "Routine maintenance and upkeep works", count: 0, isDefault: true },
    { value: "INFRASTRUCTURE", label: "Civil Infrastructure & Modernization", description: "Civil upgrades, retrofitting & revamping", count: 0, isDefault: true },
    { value: "ELECTRICAL_SITC", label: "Electrical & SITC Works", description: "Supply, installation, testing & commissioning", count: 0, isDefault: true },
  ]);
  const [showWorkTypeModal, setShowWorkTypeModal] = useState(false);

  const refreshWorkTypes = async () => {
    try {
      const res = await fetch("/api/work-types");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setWorkTypes(data);
        }
      }
    } catch (err) {
      console.error("Failed to load work types", err);
    }
  };

  const searchParams = useSearchParams();
  const parentWorkId = searchParams.get("workId") || "";
  const parentWorkType = searchParams.get("workType") || "CAPITAL_WORKS";
  const parentWorkTitle = searchParams.get("title") || "";

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
    if (parentWorkId) {
      setFormData((prev) => ({
        ...prev,
        workId: parentWorkId,
        workType: parentWorkType || prev.workType,
        title: parentWorkTitle ? "Package for " + parentWorkTitle : prev.title,
      }));
    }
  }, [session, parentWorkId, parentWorkType, parentWorkTitle]);

  const [formData, setFormData] = useState({
    workId: parentWorkId,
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
  });



  if (userRole && !can(userRole, "createProject")) {
    return (
      <div className="w-full max-w-xl mx-auto my-12 bg-amber-50 border border-amber-200 rounded-2xl p-8 text-center space-y-4 font-sans shadow-xs">
        <ShieldAlert className="w-12 h-12 text-amber-600 mx-auto" />
        <h2 className="text-lg font-bold text-amber-900">Access Restricted</h2>
        <p className="text-xs text-amber-700">
          Only <strong>Admin</strong> or <strong>Nodal Officer</strong> accounts can initiate new project shells. Your current role is <strong>{userRole.replace("_", " ")}</strong>.
        </p>
        <Link
          href="/projects"
          className="inline-block bg-[#0d253d] text-white text-xs font-medium px-5 py-2.5 rounded-xl hover:bg-[#06281e] transition-all"
        >
          Return to Projects Registry
        </Link>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setSelectedFiles((prev) => [...prev, ...filesArray]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCompaniesSelect = (ids: string[], companies: CompanyOption[]) => {
    setSelectedCompanyIds(ids);
    if (companies.length > 0) {
      const combinedName = companies.map((c) => c.name).join(", ");
      setFormData((prev) => ({
        ...prev,
        companyId: companies[0].id,
        contractorName: combinedName,
        contractorEmail: companies[0].email || prev.contractorEmail,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        companyId: "",
        contractorName: "",
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const form = new FormData();
      Object.entries(formData).forEach(([key, value]) => {
        form.append(key, String(value));
      });
      form.append("assignedCompanyIds", JSON.stringify(selectedCompanyIds));
      form.append("assignedEmployeeIds", JSON.stringify(assignedEmployeeIds));

      selectedFiles.forEach((file) => {
        form.append("documents", file);
      });

      const res = await fetch("/api/projects", {
        method: "POST",
        body: form,
      });

      const data = await res.json();
      if (res.ok) {
        alert("✅ Project created successfully!");
        if (parentWorkId) { router.push("/works/" + parentWorkId); } else { router.push("/projects"); }
        router.refresh();
      } else {
        alert(data.error || "Failed to create project shell");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const generateProjectCode = () => {
    const year = new Date().getFullYear();
    const rand = Math.floor(100 + Math.random() * 900);
    return `JKSPDC-HEP-${year}-${rand}`;
  };

  const formattedContractValue = formData.contractValue
    ? Number(formData.contractValue).toLocaleString("en-IN")
    : "";

  return (
    <div className="space-y-8 w-full font-sans pb-40">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/projects"
            className="p-2 border border-[#a8c3de] rounded-xl hover:bg-[#f6f9fc] transition-all text-[#0d253d]"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-light text-[#0d253d]">
              New Project <span className="font-semibold text-emerald-700">Initiation Shell</span>
            </h1>
            <p className="text-xs text-[#64748d]">Sanctioned work registration, LOA award, contractor company & team assignment</p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#e3e8ee] rounded-2xl p-6 md:p-8 space-y-8 shadow-xs"
      >
        {/* Section 1: Basic Work Classification */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Work Classification & Identity</h2>
              <p className="text-[11px] text-[#64748d]">Official title, tracking code, and engineering category</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Parent Sanctioned Work <span className="text-slate-400 font-normal">(Optional — associate this package under an overarching Work)</span>
              </label>
              <Select
                value={formData.workId || ""}
                disabled={loading || loadingWorksList}
                onValueChange={(val) => setFormData((prev) => ({ ...prev, workId: val }))}
                placeholder="Search and select parent Work..."
                triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold"
                options={[
                  { value: "", label: "(None — Standalone Contract Package)" },
                  ...worksList.map((w: any) => ({
                    value: w.id,
                    label: `${w.officialReference || w.workReference || w.id} — ${w.title} (${w.owningUnit?.name || w.workType || "Wing"} · ₹${(w.approvedEstimate || 0).toLocaleString("en-IN")})`,
                  })),
                ]}
              />
              <p className="text-[11px] text-[#64748d] mt-1">
                Select from approved works to link execution progress, milestones, and billing to the Work Register.
              </p>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Project Work Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled={loading}
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Design, Supply, SITC of Early Warning System at HEP Powerhouse"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#0d253d]">
                  Project Code <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, code: generateProjectCode() }))}
                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" /> Auto-Generate
                </button>
              </div>
              <input
                type="text"
                required
                disabled={loading}
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                placeholder="e.g. JKSPDC-HEP-2026-01"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700 disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#0d253d]">Project Work Type</label>
                <button
                  type="button"
                  onClick={() => setShowWorkTypeModal(true)}
                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Manage Work Types
                </button>
              </div>
              <Select
                value={formData.workType}
                disabled={loading}
                onChange={(e) => setFormData({ ...formData, workType: e.target.value })}
                className="w-full"
                triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold"
              >
                {workTypes.map((wt) => (
                  <option key={wt.value} value={wt.value}>
                    {wt.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-center md:col-span-2">
              <label className="flex items-center gap-3 p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl cursor-pointer w-full hover:bg-emerald-50 transition-all">
                <input
                  type="checkbox"
                  disabled={loading}
                  checked={formData.isEwsProject}
                  onChange={(e) => setFormData({ ...formData, isEwsProject: e.target.checked })}
                  className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700"
                />
                <div>
                  <span className="text-xs font-bold text-[#0d253d] block">Hydro Electric Project (HEP) EWS</span>
                  <span className="text-[10px] text-[#64748d]">Enables Early Warning System specific tracking</span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Section 2: LOA Award & Financial Matrix */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Award of Work (LOA) & Financial Valuation</h2>
              <p className="text-[11px] text-[#64748d]">Official LOA reference number, award date, and sanctioned project budget</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                LOA Reference Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled={loading}
                value={formData.loaNumber}
                onChange={(e) => setFormData({ ...formData, loaNumber: e.target.value })}
                placeholder="e.g. LOA/JKSPDC/2026/884"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                LOA Issue Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                disabled={loading}
                value={formData.loaDate}
                onChange={(e) => setFormData({ ...formData, loaDate: e.target.value })}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Awarded Contract Value (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                disabled={loading}
                value={formData.contractValue}
                onChange={(e) => setFormData({ ...formData, contractValue: e.target.value })}
                placeholder="e.g. 25000000"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-emerald-700 disabled:opacity-60"
              />
              {formattedContractValue && (
                <span className="text-[10px] font-mono text-emerald-700 font-bold mt-1 block">
                  Amount: ₹{formattedContractValue}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Contractor Company Selection (Requirement 4) */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-700" />
              <div>
                <h2 className="text-sm font-bold text-[#0d253d]">Contractor & Company Assignment</h2>
                <p className="text-[11px] text-[#64748d]">Search and select an onboarded contractor company or provide custom details</p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              Multi-Select
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Select Contractor Firm(s) <span className="text-rose-500">*</span>
              </label>
              <SearchableCompanyMultiSelect
                value={selectedCompanyIds}
                onChange={handleCompaniesSelect}
                disabled={loading}
              />
              <p className="text-[10px] text-[#64748d] mt-1">
                Select one or more contractor firms assigned to execute this project.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                  Contractor Firm Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={loading}
                  value={formData.contractorName}
                  onChange={(e) => setFormData({ ...formData, contractorName: e.target.value })}
                  placeholder="e.g. HydroTech Engineering Pvt Ltd"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                  Contractor Official Email
                </label>
                <input
                  type="email"
                  disabled={loading}
                  value={formData.contractorEmail}
                  onChange={(e) => setFormData({ ...formData, contractorEmail: e.target.value })}
                  placeholder="e.g. contact@hydrotech.in"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: JKSPDC Team Assignment (Requirement 4) */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-700" />
              <div>
                <h2 className="text-sm font-bold text-[#0d253d]">JKSPDC Team Assignment</h2>
                <p className="text-[11px] text-[#64748d]">Search and assign JKSPDC Nodal Officers, Site Engineers, and Finance staff</p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              Multi-Select
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
              Assigned JKSPDC Staff Members
            </label>
            <SearchableEmployeeMultiSelect
              value={assignedEmployeeIds}
              onChange={(ids) => setAssignedEmployeeIds(ids)}
              disabled={loading}
            />
            <p className="text-[10px] text-[#64748d] mt-1">
              Assigned JKSPDC engineers will receive real-time notifications for milestone inspections, WBS updates, and bill reviews.
            </p>
          </div>
        </div>

        {/* Section 5: Scope Summary & LOA Documents Attachment */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Project Scope & Tender Attachments</h2>
              <p className="text-[11px] text-[#64748d]">Scope overview summary and scanned LOA / Corrigendum documents</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Project Description & Scope Summary</label>
            <textarea
              rows={4}
              disabled={loading}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Provide a comprehensive summary of project deliverables, technical scope, powerhouse coordinates, and milestones..."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-3.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Attach Official LOA Documents</label>
            <div className="border-2 border-dashed border-[#a8c3de] rounded-2xl p-6 text-center hover:bg-[#f6f9fc] transition-all relative">
              <input
                type="file"
                multiple
                disabled={loading}
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
              />
              <UploadCloud className="w-8 h-8 text-emerald-700 mx-auto mb-2" />
              <p className="text-xs font-bold text-[#0d253d]">Click or drag & drop scanned LOA files here</p>
              <p className="text-[10px] text-[#64748d] mt-1">Accepts PDF, Word, Excel, and scanned images up to 50MB</p>
            </div>

            {selectedFiles.length > 0 && (
              <div className="mt-3 space-y-2">
                <span className="text-[11px] font-semibold text-[#0d253d] block">
                  Files staged for upload ({selectedFiles.length}):
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs text-[#0d253d]"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-700" />
                      <span className="truncate max-w-[180px] font-mono text-[11px]">{file.name}</span>
                      <span className="text-[10px] text-[#64748d]">({(file.size / 1024).toFixed(0)} KB)</span>
                      {!loading && (
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="text-[#64748d] hover:text-rose-500 ml-1 p-0.5 rounded-full"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Submit Action */}
        <div className="flex items-center justify-end gap-4 pt-4 border-t border-[#e3e8ee]">
          <Link
            href="/projects"
            className="px-5 py-2.5 rounded-xl border border-[#a8c3de] text-xs font-semibold text-[#0d253d] hover:bg-[#f6f9fc] transition-all"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="bg-emerald-700 text-white px-6 py-2.5 rounded-xl text-xs font-semibold hover:bg-emerald-800 transition-all shadow-md hover:shadow-emerald-700/25 flex items-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Registering Project Shell...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Initiate Sanctioned Project</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Manage / Edit / Delete / Create Work Types Modal */}
      <WorkTypeManagementModal
        isOpen={showWorkTypeModal}
        onClose={() => setShowWorkTypeModal(false)}
        workTypes={workTypes}
        currentSelectedValue={formData.workType}
        onSelectWorkType={(val) => setFormData((prev) => ({ ...prev, workType: val }))}
        onRefreshWorkTypes={refreshWorkTypes}
      />
    </div>
  );
}
