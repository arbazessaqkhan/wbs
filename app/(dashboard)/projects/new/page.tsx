"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
} from "lucide-react";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";

export default function CreateProjectPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const { data: session } = useSession();

  useEffect(() => {
    const cookies = document.cookie.split(";").reduce((acc: any, cookie) => {
      const [key, val] = cookie.trim().split("=");
      if (key && val) acc[key] = decodeURIComponent(val);
      return acc;
    }, {});

    const activeRole = cookies.demo_role || (session?.user as any)?.role || "NODAL_OFFICER";
    setUserRole(activeRole);
  }, [session]);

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
          className="inline-block bg-[#0d253d] text-white text-xs font-medium px-5 py-2.5 rounded-xl hover:bg-[#1c1e54] transition-all"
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const form = new FormData();
      Object.entries(formData).forEach(([key, value]) => {
        form.append(key, String(value));
      });
      selectedFiles.forEach((file) => {
        form.append("documents", file);
      });

      const res = await fetch("/api/projects", {
        method: "POST",
        body: form,
      });

      const data = await res.json();
      if (res.ok) {
        router.push(`/projects/${data.id}`);
      } else {
        alert(data.error || "Failed to create project shell");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const formattedContractValue = formData.contractValue
    ? Number(formData.contractValue).toLocaleString("en-IN")
    : "";

  return (
    <div className="space-y-8 w-full font-sans">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#e3e8ee] p-6 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-[#533afd]/10 text-[#533afd] text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border border-[#533afd]/20">
              Admin & Nodal Officer Portal
            </span>
            <span className="text-xs text-[#64748d]">JKSPDC Award of Work & Project Shell Setup</span>
          </div>
          <h1 className="text-xl font-bold text-[#0d253d] mt-1 flex items-center gap-2">
            <FolderPlus className="w-6 h-6 text-[#533afd]" />
            Initiate New Project Shell
          </h1>
          <p className="text-xs text-[#64748d] mt-0.5">
            Step 1: Record LOA Tender details, contract value, contractor specifications, and initial tender documents
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/projects"
            className="bg-slate-100 hover:bg-slate-200 text-[#0d253d] text-xs font-semibold px-4 py-2.5 rounded-xl border border-slate-300 transition-all flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4 text-[#533afd]" /> Back to Projects
          </Link>
        </div>
      </div>

      {/* Stepper Process Card */}
      <div className="bg-white border border-[#e3e8ee] p-4 rounded-2xl shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-center gap-3 p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl">
            <div className="w-8 h-8 rounded-full bg-[#533afd] text-white flex items-center justify-center font-bold text-xs">
              1
            </div>
            <div>
              <p className="text-xs font-bold text-[#0d253d]">LOA & Project Shell</p>
              <p className="text-[10px] text-[#64748d]">Register LOA and Award Details</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl opacity-75">
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-xs">
              2
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700">WBS & Default Phases</p>
              <p className="text-[10px] text-slate-500">Auto-created on Project Shell Save</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl opacity-75">
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-xs">
              3
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700">PERT Network & Baseline</p>
              <p className="text-[10px] text-slate-500">Lock Baseline & Critical Path</p>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width Form Card */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#e3e8ee] rounded-2xl p-6 sm:p-8 shadow-xs space-y-8 w-full">
        {/* Section 1: Basic Project Identification */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#533afd]" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Basic Project Identification</h2>
              <p className="text-[11px] text-[#64748d]">Project work title, tracking code, and classification scope</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Project Work Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Design, Supply, SITC of Early Warning System at HEP Powerhouse"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-[#533afd] focus:ring-1 focus:ring-[#533afd]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Project Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="e.g. JKSPDC-HEP-2026-01"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-[#533afd]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Project Work Type</label>
              <select
                value={formData.workType}
                onChange={(e) => setFormData({ ...formData, workType: e.target.value })}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold focus:outline-none focus:border-[#533afd]"
              >
                <option value="CAPITAL_WORKS">Capital Works (New Project)</option>
                <option value="OPERATIONS_MAINTENANCE">Operations & Maintenance (O&M)</option>
                <option value="INFRASTRUCTURE">Civil Infrastructure & Modernization</option>
                <option value="ELECTRICAL_SITC">Electrical & SITC Works</option>
              </select>
            </div>

            <div className="flex items-center">
              <label className="flex items-center gap-3 p-3 bg-indigo-50/50 border border-indigo-200 rounded-xl cursor-pointer w-full hover:bg-indigo-50 transition-all">
                <input
                  type="checkbox"
                  checked={formData.isEwsProject}
                  onChange={(e) => setFormData({ ...formData, isEwsProject: e.target.checked })}
                  className="w-4 h-4 rounded text-[#533afd] focus:ring-[#533afd]"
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
            <IndianRupee className="w-5 h-5 text-[#533afd]" />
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
                value={formData.loaNumber}
                onChange={(e) => setFormData({ ...formData, loaNumber: e.target.value })}
                placeholder="e.g. LOA/JKSPDC/2026/884"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-[#533afd]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                LOA Issue Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={formData.loaDate}
                onChange={(e) => setFormData({ ...formData, loaDate: e.target.value })}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-[#533afd]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Awarded Contract Value (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                value={formData.contractValue}
                onChange={(e) => setFormData({ ...formData, contractValue: e.target.value })}
                placeholder="e.g. 25000000"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-[#533afd]"
              />
              {formattedContractValue && (
                <span className="text-[10px] font-mono text-emerald-700 font-bold mt-1 block">
                  Amount: ₹{formattedContractValue}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Contractor & Executing Firm Details */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#533afd]" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Executing Agency & Contractor Specifications</h2>
              <p className="text-[11px] text-[#64748d]">Awardee contractor firm details and official point of contact</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Contractor / Firm Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.contractorName}
                onChange={(e) => setFormData({ ...formData, contractorName: e.target.value })}
                placeholder="e.g. HydroTech Engineering Pvt Ltd"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-[#533afd]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Contractor Contact Email</label>
              <input
                type="email"
                value={formData.contractorEmail}
                onChange={(e) => setFormData({ ...formData, contractorEmail: e.target.value })}
                placeholder="e.g. contact@hydrotech.com"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-[#533afd]"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Scope Summary & LOA Documents Attachment */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-[#533afd]" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Project Scope & Tender Attachments</h2>
              <p className="text-[11px] text-[#64748d]">Scope overview summary and scanned LOA / Corrigendum documents</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Project Description & Scope Summary</label>
            <textarea
              rows={4}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed scope including mandatory field markings, equipment supply, SITC, and testing..."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-3.5 text-xs text-[#0d253d] focus:outline-none focus:border-[#533afd]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
              Upload LOA Documents (Tender, Corrigendum, Agreement)
            </label>
            <div className="relative border-2 border-dashed border-[#a8c3de] bg-[#f6f9fc] hover:bg-indigo-50/30 rounded-2xl p-6 text-center transition-all">
              <input
                type="file"
                multiple
                accept="application/pdf,.pdf,.doc,.docx"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <UploadCloud className="w-8 h-8 text-[#533afd] mx-auto mb-2" />
              <p className="text-xs font-bold text-[#0d253d]">Click or drag & drop files here to upload</p>
              <p className="text-[10px] text-[#64748d]">Supports PDF, DOC, DOCX documents (Tender, LOA, Technical Specs)</p>
            </div>

            {selectedFiles.length > 0 && (
              <div className="mt-3 space-y-2">
                <span className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
                  <FileCode className="w-4 h-4 text-[#533afd]" /> Attached Documents ({selectedFiles.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={`file-${idx}`}
                      className="flex items-center justify-between p-2.5 bg-slate-100 rounded-xl border border-slate-200 text-xs font-mono text-[#0d253d]"
                    >
                      <span className="truncate max-w-[180px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-6 border-t border-[#e3e8ee] flex flex-col sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-semibold text-xs text-[#64748d] hover:bg-slate-100 transition-all text-center"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto bg-[#533afd] hover:bg-[#4434d4] text-white text-xs font-semibold px-8 py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Creating Project Shell...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" /> Create Project & Setup Default Phases
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
