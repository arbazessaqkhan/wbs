"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { can } from "@/lib/rbac";
import { ShieldAlert } from "lucide-react";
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
      <div className="max-w-md mx-auto my-12 bg-amber-50 border border-amber-200 rounded-2xl p-8 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-amber-600 mx-auto" />
        <h2 className="text-lg font-bold text-amber-900">Access Restricted</h2>
        <p className="text-xs text-amber-700">
          Only <strong>Admin</strong> or <strong>Nodal Officer</strong> accounts can initiate new project shells. Your current role is <strong>{userRole.replace("_", " ")}</strong>.
        </p>
        <Link
          href="/projects"
          className="inline-block bg-[#0d253d] text-white text-xs font-medium px-5 py-2 rounded-full hover:bg-[#1c1e54] transition-all"
        >
          Return to Projects Listing
        </Link>
      </div>
    );
  }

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

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-light text-[#0d253d]">
          Initiate <span className="font-semibold text-[#533afd]">New Project Shell</span>
        </h1>
        <p className="text-xs text-[#64748d]">Step 1: Award of Work (LOA Tender + Corrigendums)</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#e3e8ee] rounded-xl p-8 shadow-xs space-y-4">
        {/* Project Title */}
        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Project Work Title</label>
          <input
            type="text"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Design, Supply, SITC of Early Warning System at HEP Powerhouse"
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Project Code</label>
            <input
              type="text"
              required
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              placeholder="JKSPDC-HEP-2026-01"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">LOA Reference Number</label>
            <input
              type="text"
              required
              value={formData.loaNumber}
              onChange={(e) => setFormData({ ...formData, loaNumber: e.target.value })}
              placeholder="LOA/JKSPDC/2026/884"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">LOA Issue Date</label>
            <input
              type="date"
              required
              value={formData.loaDate}
              onChange={(e) => setFormData({ ...formData, loaDate: e.target.value })}
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Awarded Contract Value (₹)</label>
            <input
              type="number"
              required
              value={formData.contractValue}
              onChange={(e) => setFormData({ ...formData, contractValue: e.target.value })}
              placeholder="25000000"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Contractor / Firm Name</label>
            <input
              type="text"
              required
              value={formData.contractorName}
              onChange={(e) => setFormData({ ...formData, contractorName: e.target.value })}
              placeholder="HydroTech Engineering Pvt Ltd"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Contractor Contact Email</label>
            <input
              type="email"
              value={formData.contractorEmail}
              onChange={(e) => setFormData({ ...formData, contractorEmail: e.target.value })}
              placeholder="contact@hydrotech.com"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        {/* LOA Documents Upload */}
        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">
            Upload LOA Documents (Tender, Corrigendum, etc.)
          </label>
          <input
            type="file"
            multiple
            accept="application/pdf,.pdf,.doc,.docx"
            onChange={(e) => {
              if (e.target.files) {
                setSelectedFiles(Array.from(e.target.files));
              }
            }}
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          />
          {selectedFiles.length > 0 && (
            <p className="mt-1 text-xs text-[#533afd]">{selectedFiles.length} file(s) selected</p>
          )}
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Project Description &amp; Scope Summary</label>
          <textarea
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Detailed scope including mandatory field markings, equipment supply, SITC, and testing..."
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          />
        </div>

        {/* EWS Checkbox */}
        <div className="flex items-center gap-2 pt-2">
          <input
            type="checkbox"
            id="ews"
            checked={formData.isEwsProject}
            onChange={(e) => setFormData({ ...formData, isEwsProject: e.target.checked })}
            className="rounded text-[#533afd]"
          />
          <label htmlFor="ews" className="text-xs font-medium text-[#0d253d]">
            This is a Hydro Electric Project (HEP) Early Warning System (EWS) Field Scope
          </label>
        </div>

        {/* Actions */}
        <div className="pt-4 border-t border-[#e3e8ee] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="text-xs text-[#64748d] hover:underline px-4 py-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="bg-[#533afd] text-white text-xs font-medium px-6 py-2.5 rounded-full hover:bg-[#4434d4] transition-all shadow-sm"
          >
            {loading ? "Creating Project..." : "Create Project & Setup Default Phases"}
          </button>
        </div>
      </form>
    </div>
  );
}
