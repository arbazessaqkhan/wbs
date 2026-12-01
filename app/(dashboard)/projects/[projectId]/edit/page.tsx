"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import {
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
  Users,
  Sparkles,
  AlertTriangle,
  Trash2,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";
import { SearchableCompanyMultiSelect, CompanyOption } from "@/components/projects/searchable-company-multiselect";
import { SearchableEmployeeMultiSelect } from "@/components/projects/searchable-employee-multiselect";
import { WorkTypeManagementModal, WorkTypeItem } from "@/components/projects/work-type-management-modal";

interface ExistingDocument {
  id: string;
  title: string;
  category: string;
  fileUrl: string;
  createdAt: string;
  uploadedBy?: {
    id: string;
    name: string;
    role: string;
  };
}

export default function EditProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const resolvedParams = use(params);
  const projectId = resolvedParams.projectId;
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [existingDocuments, setExistingDocuments] = useState<ExistingDocument[]>([]);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);

  const [assignedEmployeeIds, setAssignedEmployeeIds] = useState<string[]>([]);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);

  const [workTypes, setWorkTypes] = useState<WorkTypeItem[]>([
    { value: "CAPITAL_WORKS", label: "Capital Works (New Project)", description: "Full lifecycle new capital development", count: 0, isDefault: true },
    { value: "OPERATIONS_MAINTENANCE", label: "Operations & Maintenance (O&M)", description: "Routine maintenance and upkeep works", count: 0, isDefault: true },
    { value: "INFRASTRUCTURE", label: "Civil Infrastructure & Modernization", description: "Civil upgrades, retrofitting & revamping", count: 0, isDefault: true },
    { value: "ELECTRICAL_SITC", label: "Electrical & SITC Works", description: "Supply, installation, testing & commissioning", count: 0, isDefault: true },
  ]);
  const [showWorkTypeModal, setShowWorkTypeModal] = useState(false);

  const [formData, setFormData] = useState({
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
    workId: "",
    tenderId: "",
  });

  const [worksList, setWorksList] = useState<any[]>([]);
  const [tendersList, setTendersList] = useState<any[]>([]);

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

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [projRes, wtRes] = await Promise.all([
          fetch(`/api/projects/${projectId}`),
          fetch("/api/work-types"),
        ]);

        if (wtRes.ok) {
          const wtData = await wtRes.json();
          if (Array.isArray(wtData) && wtData.length > 0) {
            setWorkTypes(wtData);
          }
        }

        if (!projRes.ok) {
          const errData = await projRes.json();
          throw new Error(errData.error || "Failed to load project details");
        }

        const proj = await projRes.json();

        // Extract consortium company IDs
        const companyIds: string[] = [];
        if (Array.isArray(proj.consortiumCompanies) && proj.consortiumCompanies.length > 0) {
          proj.consortiumCompanies.forEach((c: any) => {
            if (c.companyId && !companyIds.includes(c.companyId)) {
              companyIds.push(c.companyId);
            }
          });
        }
        if (proj.companyId && !companyIds.includes(proj.companyId)) {
          companyIds.unshift(proj.companyId);
        }
        setSelectedCompanyIds(companyIds);

        // Extract assigned employee IDs
        const employeeIds: string[] = [];
        if (Array.isArray(proj.assignedUsers)) {
          proj.assignedUsers.forEach((u: any) => {
            if (u.userId && !employeeIds.includes(u.userId)) {
              employeeIds.push(u.userId);
            }
          });
        }
        setAssignedEmployeeIds(employeeIds);

        // Existing documents
        if (Array.isArray(proj.documents)) {
          setExistingDocuments(proj.documents);
        }

        // Load works and tenders for relationship selection
        try {
          const [wRes, tRes] = await Promise.all([
            fetch("/api/works"),
            fetch("/api/tenders"),
          ]);
          if (wRes.ok) {
            const wData = await wRes.json();
            setWorksList(Array.isArray(wData) ? wData : wData.works || []);
          }
          if (tRes.ok) {
            const tData = await tRes.json();
            setTendersList(Array.isArray(tData) ? tData : tData.tenders || []);
          }
        } catch (_) {}

        setFormData({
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
          workId: proj.workId || "",
          tenderId: proj.tenderId || "",
        });
      } catch (err: any) {
        setError(err.message || "Failed to load project data");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [projectId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setSelectedFiles((prev) => [...prev, ...filesArray]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDeleteExistingDoc = async (docId: string, docTitle: string) => {
    if (!confirm(`Are you sure you want to delete '${docTitle}' from this project?`)) return;

    setDeletingDocId(docId);
    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete document");
      }
      setExistingDocuments((prev) => prev.filter((d) => d.id !== docId));
      alert("✅ Document removed successfully!");
    } catch (err: any) {
      alert("Error deleting document: " + err.message);
    } finally {
      setDeletingDocId(null);
    }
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

  const generateProjectCode = () => {
    const year = new Date().getFullYear();
    const rand = Math.floor(100 + Math.random() * 900);
    return `JKSPDC-HEP-${year}-${rand}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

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

      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PUT",
        body: form,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update project");
      }

      alert("✅ Project details updated successfully!");
      router.push(`/projects/${projectId}`);
      router.refresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const formattedContractValue = formData.contractValue
    ? Number(formData.contractValue).toLocaleString("en-IN")
    : "";

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-700" />
        <p className="text-xs text-[#64748d]">Loading project configuration & assignments...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center space-y-3 font-sans">
        <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-rose-900">Project Not Found</h2>
        <p className="text-xs text-rose-700">{error}</p>
        <Link
          href="/projects"
          className="inline-block bg-[#0d253d] text-white text-xs font-semibold px-4 py-2 rounded-xl"
        >
          Return to Projects Registry
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 w-full font-sans pb-40">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href={`/projects/${projectId}`}
            className="p-2 border border-[#a8c3de] rounded-xl hover:bg-[#f6f9fc] transition-all text-[#0d253d]"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-light text-[#0d253d]">
              Edit Project <span className="font-semibold text-emerald-700">Configuration</span>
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
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Parent Sanctioned Work <span className="text-slate-400 font-normal">(Work Register)</span>
              </label>
              <Select
                value={formData.workId || ""}
                disabled={saving}
                onValueChange={(val) => setFormData((prev) => ({ ...prev, workId: val }))}
                placeholder="Search and select parent Work..."
                triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold"
                options={[
                  { value: "", label: "(None — Standalone Contract Package)" },
                  ...worksList.map((w: any) => ({
                    value: w.id,
                    label: `${w.officialReference || w.workReference || w.id} — ${w.title} (${w.owningUnit?.name || w.workType || "Wing"})`,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Originating Tender / e-NIT <span className="text-slate-400 font-normal">(Procurement)</span>
              </label>
              <Select
                value={formData.tenderId || ""}
                disabled={saving}
                onValueChange={(val) => setFormData((prev) => ({ ...prev, tenderId: val }))}
                placeholder="Search and select originating Tender..."
                triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold"
                options={[
                  { value: "", label: "(None — Direct / Other Award)" },
                  ...tendersList.map((t: any) => ({
                    value: t.id,
                    label: `${t.tenderReference || t.nitNumber || t.id} — ${t.title} (${t.stage || t.status || "Tender"})`,
                  })),
                ]}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Project Work Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled={saving}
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
                disabled={saving}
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
                disabled={saving}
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

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Project Status</label>
              <Select
                value={formData.status}
                disabled={saving}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full"
                triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold"
              >
                <option value="AWARD">AWARD (Sanctioned)</option>
                <option value="BASELINE_LOCKED">BASELINE_LOCKED</option>
                <option value="IN_PROGRESS">IN_PROGRESS (Execution)</option>
                <option value="CLOSURE">CLOSURE</option>
              </Select>
            </div>

            <div className="flex items-center">
              <label className="flex items-center gap-3 p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl cursor-pointer w-full hover:bg-emerald-50 transition-all">
                <input
                  type="checkbox"
                  disabled={saving}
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
                disabled={saving}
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
                disabled={saving}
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
                disabled={saving}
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

        {/* Section 3: Contractor Company Selection */}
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
                disabled={saving}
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
                  disabled={saving}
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
                  disabled={saving}
                  value={formData.contractorEmail}
                  onChange={(e) => setFormData({ ...formData, contractorEmail: e.target.value })}
                  placeholder="e.g. contact@hydrotech.in"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: JKSPDC Team Assignment */}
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
              disabled={saving}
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
              disabled={saving}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Provide a comprehensive summary of project deliverables, technical scope, powerhouse coordinates, and milestones..."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-3.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700 disabled:opacity-60"
            />
          </div>

          {/* Existing Attached Project Documents */}
          {existingDocuments.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-[#0d253d] block">
                Existing Attached Documents ({existingDocuments.length}):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {existingDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-3 flex items-center justify-between text-xs text-[#0d253d] gap-2 shadow-2xs hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                      <div className="min-w-0">
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium hover:text-emerald-700 hover:underline flex items-center gap-1 truncate text-xs"
                          title="Open document in new tab"
                        >
                          <span className="truncate">{doc.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                        </a>
                        <div className="text-[10px] text-[#64748d] flex items-center gap-2 mt-0.5">
                          <span className="font-mono bg-slate-200/70 px-1.5 py-0.5 rounded text-[9px] font-semibold text-slate-700">
                            {doc.category.replace(/_/g, " ")}
                          </span>
                          {doc.createdAt && (
                            <span>{format(new Date(doc.createdAt), "dd MMM yyyy")}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={deletingDocId === doc.id || saving}
                      onClick={() => handleDeleteExistingDoc(doc.id, doc.title)}
                      className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors shrink-0 disabled:opacity-50"
                      title="Delete document from project"
                    >
                      {deletingDocId === doc.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attach Additional LOA Documents */}
          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
              {existingDocuments.length > 0 ? "Attach Additional LOA Documents" : "Attach Official LOA Documents"}
            </label>
            <div className="border-2 border-dashed border-[#a8c3de] rounded-2xl p-6 text-center hover:bg-[#f6f9fc] transition-all relative">
              <input
                type="file"
                multiple
                disabled={saving}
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
                  New files staged for upload ({selectedFiles.length}):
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
                      {!saving && (
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="text-[#64748d] hover:text-rose-500 ml-1 p-0.5 rounded-full cursor-pointer"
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
            href={`/projects/${projectId}`}
            className="px-5 py-2.5 rounded-xl border border-[#a8c3de] text-xs font-semibold text-[#0d253d] hover:bg-[#f6f9fc] transition-all"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="bg-emerald-700 text-white px-6 py-2.5 rounded-xl text-xs font-semibold hover:bg-emerald-800 transition-all shadow-md hover:shadow-emerald-700/25 flex items-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Saving Project Changes...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Save Project Changes</span>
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
