"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";
import { Select } from "@/components/ui/select";
import { SearchableEmployeeMultiSelect, EmployeeOption } from "@/components/projects/searchable-employee-multiselect";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  FolderPlus,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Users,
  X,
  FileCheck2,
} from "lucide-react";

export default function CreateWorkPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [loading, setLoading] = useState(false);
  const [userRole, setUserRole] = useState("NODAL_OFFICER");

  const [orgUnits, setOrgUnits] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  // Form State
  const [formData, setFormData] = useState({
    title: "",
    officialReference: "",
    workType: "CAPITAL_WORKS",
    description: "",
    owningUnitId: "",
    priority: "MEDIUM",
    plannedStartDate: "",
    plannedEndDate: "",
    adminApprovalRef: "",
    adminApprovalDate: "",
    adminApprovalRemarks: "",
    techSanctionRef: "",
    techSanctionDate: "",
    techSanctionRemarks: "",
    approvedEstimate: "",
  });

  const [primaryEmployeeId, setPrimaryEmployeeId] = useState("");
  const [primaryRole, setPrimaryRole] = useState("RESPONSIBLE_OFFICER");

  const [additionalEmployeeIds, setAdditionalEmployeeIds] = useState<string[]>([]);

  // Locations state
  const [locations, setLocations] = useState<Array<{ name: string; district: string; description: string }>>([
    { name: "", district: "", description: "" },
  ]);

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
  }, [session]);

  useEffect(() => {
    // Fetch Organization Units
    fetch("/api/organization-units")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setOrgUnits(data);
          if (data.length > 0 && !formData.owningUnitId) {
            setFormData((prev) => ({ ...prev, owningUnitId: data[0].id }));
          }
        }
      })
      .catch((err) => console.error("Failed to load org units", err));

    // Fetch Employees
    fetch("/api/employees")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const internalOnly = data.filter((u: any) => u.userType !== "EXTERNAL_CONTRACTOR" && u.role !== "CONTRACTOR");
          setEmployees(internalOnly);
        }
      })
      .catch((err) => console.error("Failed to load employees", err));
  }, []);

  const handleAddLocation = () => {
    setLocations([...locations, { name: "", district: "", description: "" }]);
  };

  const handleRemoveLocation = (index: number) => {
    setLocations(locations.filter((_, i) => i !== index));
  };

  const handleLocationChange = (index: number, field: string, value: string) => {
    const updated = [...locations];
    (updated[index] as any)[field] = value;
    setLocations(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const validLocations = locations.filter((l) => l.name.trim().length > 0);
      const additionalAssignments = additionalEmployeeIds
        .filter((id) => id !== primaryEmployeeId)
        .map((userId) => ({
          userId,
          assignmentRole: "TEAM_MEMBER",
        }));

      const payload = {
        ...formData,
        primaryEmployeeId: primaryEmployeeId || null,
        primaryRole,
        locations: validLocations,
        additionalAssignments,
      };

      const res = await fetch("/api/works", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        alert("✅ Work record created successfully!");
        router.push(`/works/${data.id}`);
      } else {
        alert(data.error || "Failed to create Work record");
      }
    } catch (err: any) {
      alert("Error creating Work: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 w-full font-sans pb-40">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/works"
            className="p-2 border border-[#a8c3de] rounded-xl hover:bg-[#f6f9fc] transition-all text-[#0d253d]"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-light text-[#0d253d]">
              Register New <span className="font-semibold text-emerald-700">Work Undertaking</span>
            </h1>
            <p className="text-xs text-[#64748d]">
              Work identification, classification, owning organisation unit, locations, and responsible team
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#e3e8ee] rounded-2xl p-6 md:p-8 space-y-8 shadow-xs">
        {/* Section 1: Work Identity & Classification */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Work Identity & Business Undertaking</h2>
              <p className="text-[11px] text-[#64748d]">Work title, official reference, category, and owning unit</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Work Undertaking Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled={loading}
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Renovation & Modernization of BHEP-I Drainage and Dewatering System"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Official / External Reference (if known)
              </label>
              <input
                type="text"
                disabled={loading}
                value={formData.officialReference}
                onChange={(e) => setFormData({ ...formData, officialReference: e.target.value })}
                placeholder="e.g. JKSPDC/P&M/2026/F-88"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">
                Internal reference (e.g. JKSPDC-WRK-2026-001) will be generated automatically.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Work Category / Discipline <span className="text-rose-500">*</span>
              </label>
              <Select
                value={formData.workType}
                disabled={loading}
                onValueChange={(val) => setFormData({ ...formData, workType: val })}
                options={[
                  { value: "CAPITAL_WORKS", label: "Capital Works (Hydropower & Power Stations)" },
                  { value: "OPERATIONS_MAINTENANCE", label: "Operations & Maintenance (O&M / AMC)" },
                  { value: "INFRASTRUCTURE", label: "Civil Infrastructure & Repairs" },
                  { value: "ELECTRICAL_SITC", label: "Electrical & Mechanical (SITC)" },
                  { value: "DEPARTMENTAL", label: "Departmental / Internal Work (No Contractor)" },
                  { value: "HYDRO_EWS", label: "Hydro Early Warning System (EWS)" },
                  { value: "IT_TELECOM", label: "IT, Networking & Telecom" },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Owning Organisation Unit <span className="text-rose-500">*</span>
              </label>
              <Select
                required
                value={formData.owningUnitId}
                disabled={loading}
                onValueChange={(val) => setFormData({ ...formData, owningUnitId: val })}
                options={orgUnits.map((u) => ({
                  value: u.id,
                  label: `${u.name} (${u.code}) · ${u.type}`,
                }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Priority Classification</label>
              <Select
                value={formData.priority}
                disabled={loading}
                onValueChange={(val) => setFormData({ ...formData, priority: val })}
                options={[
                  { value: "HIGH", label: "High Priority / Urgent" },
                  { value: "MEDIUM", label: "Medium / Scheduled" },
                  { value: "LOW", label: "Low / Routine" },
                ]}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Work Description & Objectives</label>
              <textarea
                rows={3}
                disabled={loading}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Comprehensive description of what is to be done, technical context, and intended outcomes..."
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-3.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Administrative Approval & Technical Sanction (Optional Metadata) */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Approvals, Sanctions & Estimates (Optional)</h2>
              <p className="text-[11px] text-[#64748d]">
                Record references and dates if already accorded. No uploads required at initiation.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Administrative Approval (AA) Ref</label>
              <input
                type="text"
                disabled={loading}
                value={formData.adminApprovalRef}
                onChange={(e) => setFormData({ ...formData, adminApprovalRef: e.target.value })}
                placeholder="e.g. AA/JKSPDC/2026/12"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">AA Date</label>
              <input
                type="date"
                disabled={loading}
                value={formData.adminApprovalDate}
                onChange={(e) => setFormData({ ...formData, adminApprovalDate: e.target.value })}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Approved Estimate Amount (₹)</label>
              <input
                type="number"
                disabled={loading}
                value={formData.approvedEstimate}
                onChange={(e) => setFormData({ ...formData, approvedEstimate: e.target.value })}
                placeholder="e.g. 5000000"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Technical Sanction (TS) Ref</label>
              <input
                type="text"
                disabled={loading}
                value={formData.techSanctionRef}
                onChange={(e) => setFormData({ ...formData, techSanctionRef: e.target.value })}
                placeholder="e.g. TS/CE/2026/04"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">TS Date</label>
              <input
                type="date"
                disabled={loading}
                value={formData.techSanctionDate}
                onChange={(e) => setFormData({ ...formData, techSanctionDate: e.target.value })}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Responsible JKSPDC Personnel & Team */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-700" />
              <div>
                <h2 className="text-sm font-bold text-[#0d253d]">Responsible JKSPDC Officers & Team</h2>
                <p className="text-[11px] text-[#64748d]">
                  Assign primary responsible officer and team members. Posting unit is displayed separately.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Primary Responsible Officer (Lead)
              </label>
              <Select
                value={primaryEmployeeId}
                disabled={loading}
                placeholder="-- Select Lead Responsible Officer --"
                onValueChange={(val) => setPrimaryEmployeeId(val)}
                options={[
                  { value: "", label: "-- Select Lead Responsible Officer --" },
                  ...employees.map((emp) => ({
                    value: emp.id,
                    label: `${emp.name} (${emp.designation || emp.role}) — ${emp.email}`,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Assignment Role Title</label>
              <input
                type="text"
                disabled={loading}
                value={primaryRole}
                onChange={(e) => setPrimaryRole(e.target.value)}
                placeholder="e.g. RESPONSIBLE_OFFICER or NODAL_HEAD"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Additional Assigned Team Members
              </label>
              <SearchableEmployeeMultiSelect
                value={additionalEmployeeIds}
                onChange={(ids) => setAdditionalEmployeeIds(ids)}
                disabled={loading}
              />
            </div>
          </div>
        </div>

        {/* Section 4: Work-Specific Locations */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-700" />
              <div>
                <h2 className="text-sm font-bold text-[#0d253d]">Work Locations / Site Placements</h2>
                <p className="text-[11px] text-[#64748d]">Add one or multiple sites/locations where this Work is executed</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddLocation}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Location
            </button>
          </div>

          <div className="space-y-3">
            {locations.map((loc, idx) => (
              <div key={idx} className="p-3 bg-[#f6f9fc] border border-[#a8c3de] rounded-xl flex items-center gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                  <div>
                    <input
                      type="text"
                      placeholder="Location / Facility Name (e.g. BHEP Stage-I Dam Site)"
                      value={loc.name}
                      onChange={(e) => handleLocationChange(idx, "name", e.target.value)}
                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-2.5 py-1.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="District (e.g. Ramban, Kishtwar, Baramulla)"
                      value={loc.district}
                      onChange={(e) => handleLocationChange(idx, "district", e.target.value)}
                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-2.5 py-1.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="Coordinates or description (e.g. 33.15N, 75.29E)"
                      value={loc.description}
                      onChange={(e) => handleLocationChange(idx, "description", e.target.value)}
                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-2.5 py-1.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>
                {locations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveLocation(idx)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-4 pt-4 border-t border-[#e3e8ee]">
          <Link
            href="/works"
            className="px-5 py-2.5 rounded-xl border border-[#a8c3de] text-xs font-semibold text-[#0d253d] hover:bg-[#f6f9fc] transition-all"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="bg-emerald-700 text-white px-6 py-2.5 rounded-xl text-xs font-semibold hover:bg-emerald-800 transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Registering Work Undertaking...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Register Work Undertaking</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

