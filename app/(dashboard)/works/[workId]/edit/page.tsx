"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";
import { Select } from "@/components/ui/select";
import { SearchableEmployeeMultiSelect } from "@/components/projects/searchable-employee-multiselect";
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  FolderPlus,
  Loader2,
  MapPin,
  Plus,
  Users,
  X,
  FileCheck2,
  AlertCircle,
  Calendar,
} from "lucide-react";

export default function EditWorkPage({ params }: { params: Promise<{ workId: string }> }) {
  const { workId } = use(params);
  const router = useRouter();
  const { data: session } = useSession();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [orgUnits, setOrgUnits] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  // Form State matching works/new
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

  const [workReference, setWorkReference] = useState("");
  const [primaryEmployeeId, setPrimaryEmployeeId] = useState("");
  const [primaryRole, setPrimaryRole] = useState("RESPONSIBLE_OFFICER");
  const [additionalEmployeeIds, setAdditionalEmployeeIds] = useState<string[]>([]);

  // Locations state
  const [locations, setLocations] = useState<Array<{ name: string; district: string; description: string }>>([
    { name: "", district: "", description: "" },
  ]);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [orgRes, empRes, workRes] = await Promise.all([
          fetch("/api/organization-units"),
          fetch("/api/employees"),
          fetch(`/api/works/${workId}`),
        ]);

        if (orgRes.ok) {
          const orgData = await orgRes.json();
          if (Array.isArray(orgData)) setOrgUnits(orgData);
        }

        if (empRes.ok) {
          const empData = await empRes.json();
          if (Array.isArray(empData)) {
            const internalOnly = empData.filter(
              (u: any) => u.userType !== "EXTERNAL_CONTRACTOR" && u.role !== "CONTRACTOR"
            );
            setEmployees(internalOnly);
          }
        }

        if (!workRes.ok) {
          const errData = await workRes.json();
          throw new Error(errData.error || "Failed to load work details");
        }

        const work = await workRes.json();
        setWorkReference(work.workReference || "");

        // Pre-fill form fields
        setFormData({
          title: work.title || "",
          officialReference: work.officialReference || "",
          workType: work.workType || "CAPITAL_WORKS",
          description: work.description || "",
          owningUnitId: work.owningUnitId || "",
          priority: work.priority || "MEDIUM",
          plannedStartDate: work.plannedStartDate
            ? new Date(work.plannedStartDate).toISOString().split("T")[0]
            : "",
          plannedEndDate: work.plannedEndDate
            ? new Date(work.plannedEndDate).toISOString().split("T")[0]
            : "",
          adminApprovalRef: work.adminApprovalRef || "",
          adminApprovalDate: work.adminApprovalDate
            ? new Date(work.adminApprovalDate).toISOString().split("T")[0]
            : "",
          adminApprovalRemarks: work.adminApprovalRemarks || "",
          techSanctionRef: work.techSanctionRef || "",
          techSanctionDate: work.techSanctionDate
            ? new Date(work.techSanctionDate).toISOString().split("T")[0]
            : "",
          techSanctionRemarks: work.techSanctionRemarks || "",
          approvedEstimate:
            work.approvedEstimate !== null && work.approvedEstimate !== undefined
              ? String(work.approvedEstimate)
              : "",
        });

        // Pre-fill assignments
        if (Array.isArray(work.assignments) && work.assignments.length > 0) {
          const activeAssignments = work.assignments.filter((a: any) => a.isActive !== false);
          const primary = activeAssignments.find((a: any) => a.isPrimary);
          if (primary) {
            setPrimaryEmployeeId(primary.userId || primary.user?.id || "");
            setPrimaryRole(primary.assignmentRole || "RESPONSIBLE_OFFICER");
          }

          const additionals = activeAssignments
            .filter((a: any) => !a.isPrimary)
            .map((a: any) => a.userId || a.user?.id)
            .filter(Boolean);
          setAdditionalEmployeeIds(additionals);
        }

        // Pre-fill locations
        if (Array.isArray(work.locations) && work.locations.length > 0) {
          setLocations(
            work.locations.map((loc: any) => ({
              name: loc.name || "",
              district: loc.district || "",
              description: loc.description || loc.coordinates || "",
            }))
          );
        } else {
          setLocations([{ name: "", district: "", description: "" }]);
        }
      } catch (err: any) {
        console.error("Failed to load work for editing", err);
        setError(err.message || "Failed to load work details");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [workId]);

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
    setSaving(true);

    try {
      const validLocations = locations.filter((l) => l.name.trim().length > 0);
      const additionalAssignments = additionalEmployeeIds
        .filter((id) => id !== primaryEmployeeId)
        .map((userId) => ({
          userId,
          assignmentRole: "TEAM_MEMBER",
        }));

      const payload = {
        title: formData.title.trim(),
        officialReference: formData.officialReference.trim() || null,
        workType: formData.workType,
        owningUnitId: formData.owningUnitId || null,
        priority: formData.priority,
        description: formData.description.trim() || null,
        adminApprovalRef: formData.adminApprovalRef.trim() || null,
        adminApprovalDate: formData.adminApprovalDate ? formData.adminApprovalDate : null,
        adminApprovalRemarks: formData.adminApprovalRemarks.trim() || null,
        approvedEstimate: formData.approvedEstimate ? parseFloat(formData.approvedEstimate) : null,
        techSanctionRef: formData.techSanctionRef.trim() || null,
        techSanctionDate: formData.techSanctionDate ? formData.techSanctionDate : null,
        techSanctionRemarks: formData.techSanctionRemarks.trim() || null,
        plannedStartDate: formData.plannedStartDate ? formData.plannedStartDate : null,
        plannedEndDate: formData.plannedEndDate ? formData.plannedEndDate : null,
        primaryEmployeeId: primaryEmployeeId || null,
        primaryRole,
        locations: validLocations,
        additionalAssignments,
      };

      const res = await fetch(`/api/works/${workId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update Work record");
      }

      router.push(`/works/${workId}`);
      router.refresh();
    } catch (err: any) {
      alert("Error updating Work: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#0077b6]" />
        <span className="text-xs font-semibold text-slate-600">Loading work record and team assignments...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-xl mx-auto my-12 bg-rose-50 border border-rose-200 rounded-2xl p-8 text-center space-y-4 font-sans shadow-xs">
        <AlertCircle className="w-12 h-12 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-rose-900">Failed to Load Work</h2>
        <p className="text-xs text-rose-700">{error}</p>
        <Link
          href={`/works/${workId}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Work Details
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 w-full font-sans pb-40">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href={`/works/${workId}`}
            className="p-2 border border-[#a8c3de] rounded-xl hover:bg-[#f6f9fc] transition-all text-[#0d253d]"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-light text-[#0d253d]">
                Edit Work Undertaking: <span className="font-semibold font-mono text-[#0077b6]">{workReference}</span>
              </h1>
            </div>
            <p className="text-xs text-[#64748d]">
              Update work identification, classification, sanctions, schedule dates, site locations, and responsible team assignments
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
                disabled={saving}
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Renovation & Modernization of BHEP-I Drainage and Dewatering System"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Official / External Reference (File No.)
              </label>
              <input
                type="text"
                disabled={saving}
                value={formData.officialReference}
                onChange={(e) => setFormData({ ...formData, officialReference: e.target.value })}
                placeholder="e.g. JKSPDC/P&M/2026/F-88"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">
                Work Category / Discipline <span className="text-rose-500">*</span>
              </label>
              <Select
                value={formData.workType}
                disabled={saving}
                onValueChange={(val) => setFormData({ ...formData, workType: val })}
                options={[
                  { value: "CAPITAL_WORKS", label: "Capital Works (Hydropower & Power Stations)" },
                  { value: "OPERATIONS_MAINTENANCE", label: "Operations & Maintenance (O&M / AMC)" },
                  { value: "INFRASTRUCTURE", label: "Civil Infrastructure & Repairs" },
                  { value: "ELECTRICAL_SITC", label: "Electrical & Mechanical (SITC)" },
                  { value: "DEPARTMENTAL", label: "Departmental / Internal Work (No Contractor)" },
                  { value: "HYDRO_EWS", label: "Hydro Early Warning System (EWS)" },
                  { value: "IT_TELECOM", label: "IT, Networking & Telecom" },
                  { value: "CAPITAL_PROJECT", label: "Capital Project" },
                  { value: "RENOVATION_MODERNISATION", label: "Renovation & Modernisation (R&M)" },
                  { value: "OPERATION_MAINTENANCE", label: "Operation & Maintenance" },
                  { value: "EMERGENCY_RESTORATION", label: "Emergency Restoration Works" },
                  { value: "SURVEY_INVESTIGATION", label: "Survey & Investigation" },
                  { value: "IT_DIGITAL_INITIATIVE", label: "IT & Digital Initiatives" },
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
                disabled={saving}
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
                disabled={saving}
                onValueChange={(val) => setFormData({ ...formData, priority: val })}
                options={[
                  { value: "URGENT", label: "Urgent Priority / Critical" },
                  { value: "HIGH", label: "High Priority / Urgent" },
                  { value: "MEDIUM", label: "Medium / Scheduled" },
                  { value: "NORMAL", label: "Normal Priority" },
                  { value: "LOW", label: "Low / Routine" },
                ]}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Work Description & Objectives</label>
              <textarea
                rows={3}
                disabled={saving}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Comprehensive description of what is to be done, technical context, and intended outcomes..."
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-3.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Approvals, Sanctions & Schedule */}
        <div className="space-y-4">
          <div className="border-b border-[#e3e8ee] pb-3 flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">Approvals, Sanctions & Schedule</h2>
              <p className="text-[11px] text-[#64748d]">
                Administrative approvals, technical sanctions, sanctioned budget, and planned schedule
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Administrative Approval (AA) Ref</label>
              <input
                type="text"
                disabled={saving}
                value={formData.adminApprovalRef}
                onChange={(e) => setFormData({ ...formData, adminApprovalRef: e.target.value })}
                placeholder="e.g. AA/JKSPDC/2026/12"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">AA Sanction Date</label>
              <input
                type="date"
                disabled={saving}
                value={formData.adminApprovalDate}
                onChange={(e) => setFormData({ ...formData, adminApprovalDate: e.target.value })}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Approved Estimate Amount (₹)</label>
              <input
                type="number"
                disabled={saving}
                value={formData.approvedEstimate}
                onChange={(e) => setFormData({ ...formData, approvedEstimate: e.target.value })}
                placeholder="e.g. 5000000"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Admin Approval Remarks</label>
              <input
                type="text"
                disabled={saving}
                value={formData.adminApprovalRemarks}
                onChange={(e) => setFormData({ ...formData, adminApprovalRemarks: e.target.value })}
                placeholder="e.g. Accorded under Managing Director Delegation Order 44"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Technical Sanction (TS) Ref</label>
              <input
                type="text"
                disabled={saving}
                value={formData.techSanctionRef}
                onChange={(e) => setFormData({ ...formData, techSanctionRef: e.target.value })}
                placeholder="e.g. TS/CE/2026/04"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-mono focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">TS Sanction Date</label>
              <input
                type="date"
                disabled={saving}
                value={formData.techSanctionDate}
                onChange={(e) => setFormData({ ...formData, techSanctionDate: e.target.value })}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">TS Remarks</label>
              <input
                type="text"
                disabled={saving}
                value={formData.techSanctionRemarks}
                onChange={(e) => setFormData({ ...formData, techSanctionRemarks: e.target.value })}
                placeholder="e.g. Technical vetting completed"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Planned Commencement Date</label>
              <input
                type="date"
                disabled={saving}
                value={formData.plannedStartDate}
                onChange={(e) => setFormData({ ...formData, plannedStartDate: e.target.value })}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0d253d] mb-1.5">Target Completion Date</label>
              <input
                type="date"
                disabled={saving}
                value={formData.plannedEndDate}
                onChange={(e) => setFormData({ ...formData, plannedEndDate: e.target.value })}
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
                  Assign primary lead responsible officer and additional team members for execution governance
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
                disabled={saving}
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
                disabled={saving}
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
                disabled={saving}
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
                <p className="text-[11px] text-[#64748d]">Manage sites/locations where this Work is executed</p>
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
                    className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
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
            href={`/works/${workId}`}
            className="px-5 py-2.5 rounded-xl border border-[#a8c3de] text-xs font-semibold text-[#0d253d] hover:bg-[#f6f9fc] transition-all"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="bg-[#0077b6] text-white px-6 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#00669e] transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Saving Changes...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Save Work Changes</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

