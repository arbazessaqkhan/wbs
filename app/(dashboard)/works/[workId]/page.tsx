"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWorkDetail } from "@/hooks/use-works";
import { WorkStatusBadge } from "@/components/works/work-status-badge";
import { useSession } from "@/lib/auth-client";
import {
  Briefcase,
  Building2,
  Calendar,
  FileCheck2,
  FileText,
  IndianRupee,
  Layers,
  MapPin,
  Plus,
  ShieldCheck,
  Users,
  ExternalLink,
  History,
  AlertCircle,
  Loader2,
  ArrowRight,
  Clock,
  Send,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Link as LinkIcon,
  Activity,
  Award,
  Check,
  ShieldAlert,
  X,
  Pencil,
  Archive,
  UserPlus,
  UserMinus,
} from "lucide-react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export default function WorkDetailPage({ params }: { params: Promise<{ workId: string }> }) {
  const router = useRouter();
  const resolvedParams = use(params);
  const workId = resolvedParams.workId;

  const { data: work, isLoading, error, refetch } = useWorkDetail(workId);
  const { data: session } = useSession();

  const [userRole, setUserRole] = useState("NODAL_OFFICER");
  const [activeTab, setActiveTab] = useState<
    "overview" | "approvals" | "procurement" | "packages" | "contract_admin" | "completion" | "people" | "audit" | "governance"
  >("overview");
  const [overviewSubTab, setOverviewSubTab] = useState<"scope" | "people">("scope");
  const [governanceSubTab, setGovernanceSubTab] = useState<"approvals" | "audit">("approvals");

  // Contract Administration summary state
  const [contractAdminData, setContractAdminData] = useState<any>(null);
  const [loadingContractAdmin, setLoadingContractAdmin] = useState(false);

  // Delivery C: Work Completion & Closure state
  const [completionData, setCompletionData] = useState<any>(null);
  const [loadingCompletion, setLoadingCompletion] = useState(false);
  const [workClosureModalOpen, setWorkClosureModalOpen] = useState(false);
  const [closureOrderNumber, setClosureOrderNumber] = useState("");
  const [closureSanctionDate, setClosureSanctionDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [closureAuthority, setClosureAuthority] = useState("MANAGING_DIRECTOR");
  const [closureInternalCleared, setClosureInternalCleared] = useState(true);
  const [closureRemarks, setClosureRemarks] = useState("");
  const [closureNotes, setClosureNotes] = useState("");
  const [submittingWorkClosure, setSubmittingWorkClosure] = useState(false);

  // Status transition state
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState("");
  const [statusReason, setStatusReason] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Link existing Project state
  const [linkProjectModalOpen, setLinkProjectModalOpen] = useState(false);
  const [unlinkedProjects, setUnlinkedProjects] = useState<any[]>([]);
  const [allOtherProjects, setAllOtherProjects] = useState<any[]>([]);
  const [linkPackageMode, setLinkPackageMode] = useState<"UNLINKED" | "ALL">("UNLINKED");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [linkingProject, setLinkingProject] = useState(false);

  // Link Tender state
  const [tenderModalOpen, setTenderModalOpen] = useState(false);
  const [availableTenders, setAvailableTenders] = useState<any[]>([]);
  const [loadingTenders, setLoadingTenders] = useState(false);
  const [selectedTenderId, setSelectedTenderId] = useState("");
  const [tenderRemarks, setTenderRemarks] = useState("");
  const [linkingTender, setLinkingTender] = useState(false);

  // Archive Work Dialog state
  const [archiveWorkDialogOpen, setArchiveWorkDialogOpen] = useState(false);
  const [archivingWork, setArchivingWork] = useState(false);

  // Assignment states
  const [assignMemberModalOpen, setAssignMemberModalOpen] = useState(false);
  const [availableEmployees, setAvailableEmployees] = useState<any[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [newAssignment, setNewAssignment] = useState({
    userId: "",
    assignmentRole: "Nodal Officer",
    isPrimary: false,
    remarks: "",
  });
  const [savingAssignment, setSavingAssignment] = useState(false);

  // Edit Assignment Modal state
  const [editingAssignment, setEditingAssignment] = useState<any>(null);
  const [editAssignmentData, setEditAssignmentData] = useState({
    assignmentRole: "",
    isPrimary: false,
    remarks: "",
  });
  const [savingEditAssignment, setSavingEditAssignment] = useState(false);

  // End Assignment Confirmation state
  const [endingAssignment, setEndingAssignment] = useState<any>(null);
  const [endingAssignmentLoading, setEndingAssignmentLoading] = useState(false);

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
  }, [session]);

  const loadContractAdminData = async () => {
    setLoadingContractAdmin(true);
    try {
      const res = await fetch(`/api/works/${workId}/contract-admin`);
      if (res.ok) {
        setContractAdminData(await res.json());
      }
    } catch (err) {
      console.error("Failed to load work contract admin", err);
    } finally {
      setLoadingContractAdmin(false);
    }
  };

  const loadCompletionData = async () => {
    setLoadingCompletion(true);
    try {
      const res = await fetch(`/api/works/${workId}/completion`);
      if (res.ok) {
        setCompletionData(await res.json());
      }
    } catch (err) {
      console.error("Failed to load work completion data", err);
    } finally {
      setLoadingCompletion(false);
    }
  };

  useEffect(() => {
    if (activeTab === "contract_admin") {
      loadContractAdminData();
    } else if (activeTab === "completion") {
      loadCompletionData();
    }
  }, [activeTab, workId]);

  // Global escape key listener to dismiss all modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLinkProjectModalOpen(false);
        setStatusModalOpen(false);
        setTenderModalOpen(false);
        setWorkClosureModalOpen(false);
        setArchiveWorkDialogOpen(false);
        setAssignMemberModalOpen(false);
        setEditingAssignment(null);
        setEndingAssignment(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleWorkClosureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closureOrderNumber.trim()) return;
    setSubmittingWorkClosure(true);
    try {
      const res = await fetch(`/api/works/${workId}/completion/closure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: closureOrderNumber,
          sanctionDate: closureSanctionDate,
          competentAuthority: closureAuthority,
          internalWorksCleared: closureInternalCleared,
          departmentalWorksRemarks: closureRemarks,
          notes: closureNotes,
        }),
      });

      if (res.ok) {
        toast.success("Work undertaking formally closed successfully");
        setWorkClosureModalOpen(false);
        await Promise.all([refetch(), loadCompletionData()]);
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to formally close work");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error while submitting formal closure");
    } finally {
      setSubmittingWorkClosure(false);
    }
  };

  const loadProjectsForLinking = async () => {
    try {
      const [resUnlinked, resAll] = await Promise.all([
        fetch("/api/works/unlinked-projects"),
        fetch("/api/projects"),
      ]);
      let unlinked: any[] = [];
      if (resUnlinked.ok) {
        unlinked = await resUnlinked.json();
        setUnlinkedProjects(unlinked);
      }
      if (resAll.ok) {
        const data = await resAll.json();
        const items = Array.isArray(data) ? data : data.projects || [];
        const others = items.filter((p: any) => p.workId !== workId);
        setAllOtherProjects(others);

        if (unlinked.length > 0) {
          setLinkPackageMode("UNLINKED");
          setSelectedProjectId(unlinked[0].id);
        } else if (others.length > 0) {
          setLinkPackageMode("ALL");
          setSelectedProjectId(others[0].id);
        } else {
          setSelectedProjectId("");
        }
      }
    } catch (err) {
      console.error("Failed to load projects for linking", err);
    }
  };

  const handleOpenLinkProjectModal = () => {
    loadProjectsForLinking();
    setLinkProjectModalOpen(true);
  };

  const handleLinkProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setLinkingProject(true);
    try {
      const res = await fetch(`/api/works/${workId}/packages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProjectId,
          action: "LINK",
          allowReassign: linkPackageMode === "ALL",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to link package");
      toast.success(
        linkPackageMode === "ALL"
          ? "Package reassigned successfully to this Work"
          : "Awarded Package linked successfully to this Work"
      );
      setLinkProjectModalOpen(false);
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to link package");
    } finally {
      setLinkingProject(false);
    }
  };

  const loadAvailableTenders = async () => {
    setLoadingTenders(true);
    try {
      const res = await fetch("/api/tenders");
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.tenders || [];
        // Prevent duplicate linking by excluding tenders already linked to this work
        const linkedTenderIds = new Set((work?.tenderLinks || []).map((tl: any) => tl.tenderId || tl.tender?.id));
        const unlinked = list.filter((t: any) => !linkedTenderIds.has(t.id));
        setAvailableTenders(unlinked);
        if (unlinked.length > 0) {
          setSelectedTenderId(unlinked[0].id);
        } else {
          setSelectedTenderId("");
        }
      }
    } catch (err) {
      console.error("Failed to load tenders", err);
    } finally {
      setLoadingTenders(false);
    }
  };

  const handleOpenTenderModal = () => {
    loadAvailableTenders();
    setTenderModalOpen(true);
  };

  const handleTenderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenderId) {
      toast.warning("Please select an existing procurement tender");
      return;
    }
    setLinkingTender(true);
    try {
      const res = await fetch(`/api/works/${workId}/tenders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenderId: selectedTenderId,
          allocationRemarks: tenderRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to link tender");
      toast.success("Procurement Tender linked successfully to this Work");
      setTenderModalOpen(false);
      setTenderRemarks("");
      setSelectedTenderId("");
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to link tender");
    } finally {
      setLinkingTender(false);
    }
  };

  const handleStatusTransition = async () => {
    if (!targetStatus) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/works/${workId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetStatus, reason: statusReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to change status");
      toast.success(`Work status successfully transitioned to ${targetStatus}`);
      setStatusModalOpen(false);
      setStatusReason("");
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to update work status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Work Archival handler
  const handleArchiveWork = async () => {
    setArchivingWork(true);
    try {
      const res = await fetch(`/api/works/${workId}/archive`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to archive work");
      toast.success("Work record moved to Archive Vault successfully");
      setArchiveWorkDialogOpen(false);
      router.push("/works");
    } catch (err: any) {
      toast.error(err.message || "Failed to archive work");
    } finally {
      setArchivingWork(false);
    }
  };

  // Assignment handlers
  const loadEmployeesForAssignment = async () => {
    setLoadingEmployees(true);
    try {
      const res = await fetch("/api/employees?role=ALL");
      if (res.ok) {
        const data = await res.json();
        const rawList = Array.isArray(data) ? data : data.employees || [];
        const activeEmps = rawList.filter((emp: any) => !emp.isArchived && emp.role !== "CONTRACTOR");
        setAvailableEmployees(activeEmps);
        if (activeEmps.length > 0 && !newAssignment.userId) {
          setNewAssignment((prev) => ({ ...prev, userId: activeEmps[0].id }));
        }
      }
    } catch (err) {
      console.error("Failed to load employees for assignment", err);
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleOpenAssignMemberModal = () => {
    loadEmployeesForAssignment();
    setNewAssignment({
      userId: "",
      assignmentRole: "Nodal Officer",
      isPrimary: false,
      remarks: "",
    });
    setAssignMemberModalOpen(true);
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssignment.userId) {
      toast.warning("Please select an officer to assign");
      return;
    }
    setSavingAssignment(true);
    try {
      const res = await fetch(`/api/works/${workId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAssignment),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create assignment");
      toast.success("Officer assigned to Work successfully");
      setAssignMemberModalOpen(false);
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to assign officer");
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleOpenEditAssignmentModal = (assignment: any) => {
    setEditingAssignment(assignment);
    setEditAssignmentData({
      assignmentRole: assignment.assignmentRole || "TEAM_MEMBER",
      isPrimary: assignment.isPrimary || false,
      remarks: assignment.remarks || "",
    });
  };

  const handleSaveEditAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAssignment) return;
    setSavingEditAssignment(true);
    try {
      const res = await fetch(`/api/works/${workId}/assignments/${editingAssignment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editAssignmentData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update assignment");
      toast.success("Officer responsibility updated successfully");
      setEditingAssignment(null);
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to update assignment");
    } finally {
      setSavingEditAssignment(false);
    }
  };

  const handleEndAssignment = async () => {
    if (!endingAssignment) return;
    setEndingAssignmentLoading(true);
    try {
      const res = await fetch(`/api/works/${workId}/assignments/${endingAssignment.id}/end`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to end assignment");
      toast.success("Assignment ended successfully (historical record preserved)");
      setEndingAssignment(null);
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to end assignment");
    } finally {
      setEndingAssignmentLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
      </div>
    );
  }

  if (error || !work) {
    return (
      <div className="p-12 text-center bg-white border border-rose-200 rounded-2xl max-w-lg mx-auto my-12 space-y-3">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-[#0d253d]">Unable to Load Work Detail</h3>
        <p className="text-xs text-[#64748d]">
          {(error as any)?.message || "The requested work record could not be found or access is restricted."}
        </p>
        <Link
          href="/works"
          className="inline-block bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-full"
        >
          Return to Works Register
        </Link>
      </div>
    );
  }

  const isAuthorizedToManage = userRole === "ADMIN" || userRole === "NODAL_OFFICER";
  const primaryAssignment = work.assignments?.find((a) => a.isPrimary && a.isActive);

  // Status transitions available from Blueprint transition table
  const statusTransitions: Record<string, string[]> = {
    DRAFT: ["PROPOSED", "CANCELLED"],
    PROPOSED: ["UNDER_REVIEW", "DRAFT", "CANCELLED"],
    UNDER_REVIEW: ["APPROVED", "PROPOSED", "CANCELLED"],
    APPROVED: ["ACTIVE", "ON_HOLD", "CANCELLED"],
    ACTIVE: ["ON_HOLD", "COMPLETED", "CANCELLED"],
    ON_HOLD: ["ACTIVE", "COMPLETED", "CANCELLED"],
    COMPLETED: ["CLOSED"],
    CLOSED: [],
    CANCELLED: [],
  };
  const availableTransitions = statusTransitions[work.status] || [];

  // SAFEGUARD (Matter 1): Isolate legacy test packages (PDC-38) from operational counts and summaries
  const isLegacyTestPackage = (p: any) =>
    (p.contractValue || 0) <= 1000 ||
    /test/i.test(p.title) ||
    /test/i.test(p.contractorName || "") ||
    p.code === "PDC-38";

  const operationalProjects = (work.projects || []).filter((p: any) => !isLegacyTestPackage(p));
  const legacyTestProjects = (work.projects || []).filter((p: any) => isLegacyTestPackage(p));
  const operationalContractValue = operationalProjects.reduce((s: number, p: any) => s + (p.contractValue || 0), 0);

  return (
    <div className="space-y-6 pb-32 font-sans">
      {/* Persistent Feature Header matching Image 2 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{work.title}</h1>
              <WorkStatusBadge status={work.status} />
              <span className="text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full">
                {work.workType.replace(/_/g, " ")}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
              <span>Ref: <strong className="text-slate-800 font-mono">{work.workReference}</strong></span>
              <span>•</span>
              <span>Unit: <strong className="text-slate-800">{work.owningUnit?.name} ({work.owningUnit?.code})</strong></span>
              {primaryAssignment && (
                <>
                  <span>•</span>
                  <span>Lead: <strong className="text-slate-800">{primaryAssignment.user.name}</strong></span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {isAuthorizedToManage && (
            <Link
              href={`/works/${work.id}/edit`}
              className="border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Edit Work Details, Sanctions & Team"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-600" />
              <span>Edit Work</span>
            </Link>
          )}

          {isAuthorizedToManage && availableTransitions.length > 0 && (
            <button
              onClick={() => {
                setTargetStatus(availableTransitions[0]);
                setStatusModalOpen(true);
              }}
              className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all shadow-sm shadow-blue-500/20 flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Advance Status</span>
            </button>
          )}

          {userRole === "ADMIN" && (
            <button
              onClick={() => setArchiveWorkDialogOpen(true)}
              className="border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold px-3.5 py-2 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Move Work to Archive Vault"
            >
              <Archive className="w-3.5 h-3.5 text-rose-600" />
              <span>Archive Work</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Stat KPI Cards matching Image 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Sanctioned Estimate */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              Sanctioned
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight">
              {work.approvedEstimate ? `₹${work.approvedEstimate.toLocaleString("en-IN")}` : "Under Scrutiny"}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Approved Budget Estimate</div>
          </div>
          <div className="text-[11px] text-slate-500 mt-4">
            <span>Admin Sanction: <strong>{work.adminApprovalRef || "Pending"}</strong></span>
          </div>
        </div>

        {/* Card 2: Awarded Packages */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-[#0077b6] border border-sky-200/70">
              Execution
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight">
              {operationalProjects.length} <span className="text-base font-normal text-slate-500">Operational Packages</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Awarded Operational Packages
              {legacyTestProjects.length > 0 && (
                <span className="ml-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                  +{legacyTestProjects.length} legacy test isolated
                </span>
              )}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 mt-4 flex flex-col gap-0.5">
            <div>
              <span>Operational Total: <strong className="text-slate-900 font-mono font-bold">₹{operationalContractValue.toLocaleString("en-IN")}</strong></span>
            </div>
            {legacyTestProjects.length > 0 && (
              <span className="text-[10px] text-slate-400 italic">
                (₹100 PDC-38 test package excluded from operational totals)
              </span>
            )}
          </div>
        </div>

        {/* Card 3: Procurement Tenders */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/70">
              Procurement
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight">
              {work.tenderLinks?.length || 0} <span className="text-base font-normal text-slate-500">Tenders</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Linked Procurement NITs</div>
          </div>
          <div className="text-[11px] text-slate-500 mt-4">
            <span>Allocated: <strong>₹{(work.tenderLinks || []).reduce((s, t: any) => s + (t.allocatedValue || t.tender?.estimatedValue || 0), 0).toLocaleString("en-IN")}</strong></span>
          </div>
        </div>

        {/* Card 4: Governance Lifecycle */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              {work.priority || "Normal"}
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight">
              {work.status.replace(/_/g, " ")}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Workflow Lifecycle Stage</div>
          </div>
          <div className="text-[11px] text-slate-500 mt-4">
            <span>Next Transitions: <strong>{availableTransitions.join(", ") || "Terminal State"}</strong></span>
          </div>
        </div>
      </div>

      {/* Linked Packages Quick Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-700">
            Linked Packages ({operationalProjects.length} Operational{legacyTestProjects.length > 0 ? ` · ${legacyTestProjects.length} Legacy Test` : ""}):
          </span>
          {(!work.projects || work.projects.length === 0) ? (
            <span className="text-xs text-slate-400 italic">No awarded packages linked yet</span>
          ) : (
            <>
              {operationalProjects.map((pkg: any) => (
                <Link
                  key={pkg.id}
                  href={`/projects/${pkg.id}`}
                  className="bg-[#f8fafc] border border-slate-200/80 hover:border-[#0077b6] text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-2 shadow-xs transition-all group"
                >
                  <span className="font-mono text-[10px] text-[#0077b6] bg-sky-50 px-1.5 py-0.5 rounded font-bold">
                    {pkg.code}
                  </span>
                  <span className="truncate max-w-[140px]">{pkg.contractorName}</span>
                  <span className="font-mono text-slate-600 font-bold">
                    ₹{pkg.contractValue?.toLocaleString("en-IN")}
                  </span>
                  <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-[#0077b6]" />
                </Link>
              ))}
              {legacyTestProjects.map((pkg: any) => (
                <Link
                  key={pkg.id}
                  href={`/projects/${pkg.id}`}
                  className="bg-amber-50/50 border border-amber-200 hover:border-amber-400 text-amber-900 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-2 shadow-xs transition-all group"
                  title="Legacy / Demonstration Package — Excluded from operational aggregates & closeout gate"
                >
                  <span className="font-mono text-[10px] text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded font-bold">
                    {pkg.code}
                  </span>
                  <span className="truncate max-w-[110px]">{pkg.title}</span>
                  <span className="text-[9px] bg-amber-200/80 text-amber-800 px-1.5 py-0.2 rounded font-bold uppercase tracking-tight">
                    Legacy Test
                  </span>
                  <span className="font-mono text-amber-700 font-bold">
                    ₹{pkg.contractValue?.toLocaleString("en-IN")}
                  </span>
                  <ExternalLink className="w-3 h-3 text-amber-400 group-hover:text-amber-700" />
                </Link>
              ))}
            </>
          )}
        </div>

        {isAuthorizedToManage && (
          <Link
            href={`/projects/new?workId=${work.id}&workType=${work.workType}&title=${encodeURIComponent(
              work.title
            )}`}
            className="text-xs font-semibold text-[#0077b6] hover:text-[#00669e] flex items-center gap-1 hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Award New Package Under This Work
          </Link>
        )}
      </div>

      {/* Navigation Tabs - 6 Logical Sections per Section 4 */}
      <div className="flex border-b border-slate-200/80 flex-wrap gap-2 pt-1 text-xs">
        {[
          { id: "overview", label: "Overview & Scope", icon: Briefcase },
          { id: "procurement", label: "Procurement & Tenders", icon: FileText },
          { id: "packages", label: "Awarded Packages", icon: Layers },
          { id: "contract_admin", label: "Contract Administration", icon: ShieldCheck },
          { id: "completion", label: "Completion & Handover", icon: Award },
          { id: "governance", label: "Governance & Audit", icon: FileCheck2 },
        ].map((sec) => {
          const Icon = sec.icon;
          const isCurrent =
            sec.id === "overview"
              ? activeTab === "overview" || activeTab === "people"
              : sec.id === "governance"
              ? activeTab === "governance" || activeTab === "approvals" || activeTab === "audit"
              : activeTab === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => {
                if (sec.id === "overview") {
                  setActiveTab("overview");
                  setOverviewSubTab("scope");
                } else if (sec.id === "governance") {
                  setActiveTab("governance");
                  setGovernanceSubTab("approvals");
                } else {
                  setActiveTab(sec.id as any);
                }
              }}
              className={`pb-2.5 px-3 font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
                isCurrent
                  ? "border-[#0077b6] text-[#0077b6]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" /> {sec.label}
            </button>
          );
        })}
      </div>

      {/* Section 1: Overview & Scope (incorporating People & Responsibilities per Section 4) */}
      {(activeTab === "overview" || activeTab === "people") && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                setOverviewSubTab("scope");
                setActiveTab("overview");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                overviewSubTab === "scope" && activeTab !== "people"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Scope & Locations
            </button>
            <button
              type="button"
              onClick={() => {
                setOverviewSubTab("people");
                setActiveTab("people");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                overviewSubTab === "people" || activeTab === "people"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              People & Responsibilities ({work.assignments?.length || 0})
            </button>
          </div>

          {overviewSubTab === "scope" && activeTab !== "people" ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-[#0d253d]">Work Scope & Objectives</h3>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap bg-[#f8fafc] p-4 rounded-xl border border-slate-200">
                    {work.description || "No detailed description entered for this work record."}
                  </p>
                </div>

                <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-[#0d253d]">Work Execution Locations</h3>
                  {(!work.locations || work.locations.length === 0) ? (
                    <p className="text-xs text-slate-400 italic">No specific site locations recorded.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {work.locations.map((loc) => (
                        <div key={loc.id} className="p-3 bg-[#f8fafc] border border-slate-200 rounded-xl space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0d253d]">
                            <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                            {loc.name}
                          </div>
                          {loc.district && (
                            <p className="text-[11px] text-slate-500">District: {loc.district}</p>
                          )}
                          {loc.coordinates && (
                            <p className="text-[10px] text-slate-400 font-mono">Coords: {loc.coordinates}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Sidebar Metadata */}
              <div className="space-y-6">
                <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-[#0d253d]">Classification & Ownership</h3>
                  <div className="space-y-3 text-xs divide-y divide-slate-100">
                    <div className="pt-2 flex justify-between">
                      <span className="text-slate-500">Work Category:</span>
                      <span className="font-semibold text-[#0d253d]">{work.workType.replace(/_/g, " ")}</span>
                    </div>
                    <div className="pt-2 flex justify-between">
                      <span className="text-slate-500">Owning Unit:</span>
                      <span className="font-semibold text-[#0d253d]">{work.owningUnit?.name}</span>
                    </div>
                    <div className="pt-2 flex justify-between">
                      <span className="text-slate-500">Unit Discipline:</span>
                      <span className="font-semibold text-[#0d253d]">{work.owningUnit?.discipline || "GENERAL"}</span>
                    </div>
                    <div className="pt-2 flex justify-between">
                      <span className="text-slate-500">Created By:</span>
                      <span className="font-semibold text-[#0d253d]">{work.createdBy?.name}</span>
                    </div>
                    <div className="pt-2 flex justify-between">
                      <span className="text-slate-500">Created At:</span>
                      <span className="font-semibold text-[#0d253d]">
                        {work.createdAt ? format(new Date(work.createdAt), "MMM dd, yyyy") : "N/A"}
                      </span>
                    </div>
                  </div>
                </div>

                {work.approvedEstimate && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 shadow-xs space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Approved Estimate
                    </span>
                    <p className="text-2xl font-bold font-mono text-emerald-950">
                      ₹{work.approvedEstimate.toLocaleString("en-IN")}
                    </p>
                    <span className="text-[10px] text-emerald-700">Sanctioned under technical sanction</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e3e8ee] pb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#0077b6]" />
                    Assigned JKSPDC Officers & Team ({work.assignments?.length || 0})
                  </h3>
                  <p className="text-xs text-[#64748d]">
                    Distinguishes official employee posting from work-specific responsibility roles.
                  </p>
                </div>
                {isAuthorizedToManage && (
                  <button
                    type="button"
                    onClick={handleOpenAssignMemberModal}
                    className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Assign Officer</span>
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
                    <tr>
                      <th className="p-3">Employee Name</th>
                      <th className="p-3">Work Assignment Role</th>
                      <th className="p-3">Official Posting (HR Order)</th>
                      <th className="p-3">Designation / Role</th>
                      <th className="p-3">Assignment Status</th>
                      {isAuthorizedToManage && <th className="p-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(!work.assignments || work.assignments.length === 0) ? (
                      <tr>
                        <td colSpan={isAuthorizedToManage ? 6 : 5} className="p-6 text-center text-xs text-slate-400 italic">
                          No officers assigned to this Work yet. Click &quot;Assign Officer&quot; to assign departmental responsibilities.
                        </td>
                      </tr>
                    ) : (
                      work.assignments.map((a) => {
                        const currentPosting = a.user?.postings && a.user.postings.length > 0 ? a.user.postings[0] : null;

                        return (
                          <tr key={a.id} className="hover:bg-[#f6f9fc]/50">
                            <td className="p-3">
                              <p className="font-bold text-[#0d253d]">{a.user?.name}</p>
                              <span className="text-[10px] text-slate-500">{a.user?.email}</span>
                            </td>

                            <td className="p-3">
                              <span className="font-semibold text-[#0d253d]">{a.assignmentRole}</span>
                              {a.isPrimary && (
                                <span className="ml-2 text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full">
                                  Lead / Nodal
                                </span>
                              )}
                              {a.remarks && (
                                <p className="text-[10px] text-slate-400 mt-0.5 italic">{a.remarks}</p>
                              )}
                            </td>

                            <td className="p-3 text-slate-600">
                              {currentPosting ? (
                                <div>
                                  <span className="font-medium text-[#0d253d]">
                                    {currentPosting.orgUnit?.name || (currentPosting as any).division?.name || "Official Unit"}
                                  </span>
                                  {(currentPosting as any).orderNumber ? (
                                    <span className="text-[10px] text-slate-400 block font-mono">
                                      Order: {(currentPosting as any).orderNumber}
                                    </span>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-slate-400 italic">No posting order linked</span>
                              )}
                            </td>

                            <td className="p-3 text-slate-600">
                              {a.user?.designation || a.user?.role?.replace(/_/g, " ")}
                            </td>

                            <td className="p-3">
                              {a.isActive ? (
                                <div>
                                  <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
                                    Active
                                  </span>
                                  {a.assignedAt && (
                                    <span className="block text-[9px] text-slate-400 mt-0.5">
                                      Since {format(new Date(a.assignedAt), "MMM dd, yyyy")}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div>
                                  <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                                    Ended
                                  </span>
                                  {a.endedAt && (
                                    <span className="block text-[9px] text-slate-400 mt-0.5">
                                      {format(new Date(a.assignedAt), "MMM yyyy")} – {format(new Date(a.endedAt), "MMM yyyy")}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            {isAuthorizedToManage && (
                              <td className="p-3 text-right">
                                {a.isActive ? (
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditAssignmentModal(a)}
                                      className="p-1.5 text-slate-500 hover:text-[#0077b6] hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
                                      title="Edit Responsibility / Lead Status"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEndingAssignment(a)}
                                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                      title="Relieve / End Assignment"
                                    >
                                      <UserMinus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic">Archived</span>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Section 6: Governance & Audit (incorporating Approvals, Sanctions & Audit History per Section 4) */}
      {(activeTab === "governance" || activeTab === "approvals" || activeTab === "audit") && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                setGovernanceSubTab("approvals");
                setActiveTab("governance");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                governanceSubTab === "approvals" && activeTab !== "audit"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Approvals & Sanctions
            </button>
            <button
              type="button"
              onClick={() => {
                setGovernanceSubTab("audit");
                setActiveTab("audit");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                governanceSubTab === "audit" || activeTab === "audit"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Activity & Audit History ({work.auditEvents?.length || 0})
            </button>
          </div>

          {(governanceSubTab === "approvals" && activeTab !== "audit") ? (
            <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
              <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-[#0077b6]" />
                    Administrative Approvals & Technical Sanctions
                  </h3>
                  <p className="text-xs text-[#64748d]">
                    Official references, accord dates, and sanctioned budget recorded for this business undertaking.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 border border-slate-200 rounded-xl bg-[#f8fafc] space-y-3">
                  <h4 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider">
                    1. Administrative Approval (AA)
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Reference Number:</span>
                      <span className="font-mono font-bold text-[#0d253d]">
                        {work.adminApprovalRef || "Not recorded yet"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Accord Date:</span>
                      <span className="font-semibold text-[#0d253d]">
                        {work.adminApprovalDate ? format(new Date(work.adminApprovalDate), "MMM dd, yyyy") : "N/A"}
                      </span>
                    </div>
                    {work.adminApprovalRemarks && (
                      <p className="text-[11px] text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200 mt-2">
                        {work.adminApprovalRemarks}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-4 border border-slate-200 rounded-xl bg-[#f8fafc] space-y-3">
                  <h4 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider">
                    2. Technical Sanction (TS)
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Sanction Reference:</span>
                      <span className="font-mono font-bold text-[#0d253d]">
                        {work.techSanctionRef || "Not recorded yet"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Sanction Date:</span>
                      <span className="font-semibold text-[#0d253d]">
                        {work.techSanctionDate ? format(new Date(work.techSanctionDate), "MMM dd, yyyy") : "N/A"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Approved Estimate:</span>
                      <span className="font-mono font-bold text-emerald-800">
                        {work.approvedEstimate ? `₹${work.approvedEstimate.toLocaleString("en-IN")}` : "N/A"}
                      </span>
                    </div>
                    {work.techSanctionRemarks && (
                      <p className="text-[11px] text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200 mt-2">
                        {work.techSanctionRemarks}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
              <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                    <History className="w-4 h-4 text-[#0077b6]" />
                    Durable Append-Only Audit History ({work.auditEvents?.length || 0})
                  </h3>
                  <p className="text-xs text-[#64748d]">
                    Chronological ledger of all Work creation, status transitions, team assignments, tenders, and package linkages.
                  </p>
                </div>
              </div>

              {(!work.auditEvents || work.auditEvents.length === 0) ? (
                <div className="p-8 text-center text-xs text-[#64748d]">No audit records found.</div>
              ) : (
                <div className="space-y-3">
                  {work.auditEvents.map((ev) => (
                    <div key={ev.id} className="p-4 border border-slate-200 rounded-xl bg-[#f8fafc] space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            {ev.eventType}
                          </span>
                          <span className="text-xs font-semibold text-[#0d253d]">{ev.summary}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {format(new Date(ev.timestamp), "MMM dd, yyyy 'at' hh:mm a")}
                        </span>
                      </div>

                      {ev.reason && (
                        <p className="text-xs text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200 mt-2">
                          <strong>Recorded Reason:</strong> {ev.reason}
                        </p>
                      )}

                      <div className="text-[10px] text-slate-500 pt-1 flex justify-between">
                        <span>Actor: <strong className="text-slate-700">{ev.actorNameSnapshot}</strong></span>
                        <span className="font-mono">Ref: {ev.id.slice(0, 8)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Procurement (Tenders) */}
      {activeTab === "procurement" && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-700" />
                Procurement & Tenders ({work.tenderLinks?.length || 0})
              </h3>
              <p className="text-xs text-[#64748d]">
                Consolidated and work-specific procurement tenders associated with this Work.
              </p>
            </div>

            {isAuthorizedToManage && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenTenderModal}
                  className="bg-sky-50 border border-sky-300 text-[#0077b6] text-xs font-semibold px-3 py-1.5 rounded-full hover:bg-sky-100 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <LinkIcon className="w-3.5 h-3.5 text-[#0077b6]" />
                  <span>Link Existing Tender</span>
                </button>
                <Link
                  href={`/tenders/new?workId=${work.id}&workTitle=${encodeURIComponent(work.title)}`}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Tender</span>
                </Link>
              </div>
            )}
          </div>

          {(!work.tenderLinks || work.tenderLinks.length === 0) ? (
            <div className="p-12 text-center text-xs text-[#64748d] bg-[#f8fafc] rounded-xl border border-dashed border-slate-200">
              No procurement tenders linked to this Work yet. For departmental works, tendering may be skipped.
            </div>
          ) : (
            <div className="space-y-3">
              {work.tenderLinks.map((tl) => (
                <div key={tl.id} className="p-4 border border-slate-200 rounded-xl hover:bg-[#f8fafc] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold bg-sky-50 text-sky-900 border border-sky-200 px-2.5 py-0.5 rounded-full">
                        {tl.tender.tenderReference}
                      </span>
                      <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full uppercase">
                        {tl.tender.status}
                      </span>
                    </div>
                    <h4 className="font-semibold text-xs text-[#0d253d]">{tl.tender.title}</h4>
                    {tl.allocationRemarks && (
                      <p className="text-[11px] text-slate-500 italic">Scope allocation: {tl.allocationRemarks}</p>
                    )}
                  </div>

                  <div className="flex flex-col md:items-end gap-1 shrink-0">
                    {tl.tender.estimatedValue && (
                      <p className="font-mono font-bold text-slate-800 text-xs">
                        Est: ₹{tl.tender.estimatedValue.toLocaleString("en-IN")}
                      </p>
                    )}
                    <span className="text-[10px] text-slate-400 block font-mono">
                      Linked: {format(new Date(tl.linkedAt), "MMM dd, yyyy")}
                    </span>
                    <Link
                      href={`/tenders/${tl.tender.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0d253d] text-white hover:bg-[#1a365d] rounded text-[11px] font-semibold transition mt-1"
                    >
                      Procurement Details <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Contracts & Packages */}
      {activeTab === "packages" && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-700" />
                Awarded Contracts / Work Packages ({work.projects?.length || 0})
              </h3>
              <p className="text-xs text-[#64748d]">
                Awarded contract packages, LOA references, contractor firms, and individual execution values.
              </p>
            </div>

            {isAuthorizedToManage && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenLinkProjectModal}
                  className="bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold px-3 py-1.5 rounded-full hover:bg-amber-100 transition-all flex items-center gap-1 cursor-pointer"
                >
                  <LinkIcon className="w-3.5 h-3.5 text-amber-700" />
                  <span>Link Existing Package</span>
                </button>
                <Link
                  href={`/projects/new?workId=${work.id}&workType=${work.workType}&title=${encodeURIComponent(
                    work.title
                  )}`}
                  className="bg-emerald-700 text-white text-xs font-medium px-4 py-2 rounded-full hover:bg-emerald-800 transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Award New Package
                </Link>
              </div>
            )}
          </div>

          {/* Work-Level Aggregated Execution Summary */}
          {work.workExecutionSummary && work.workExecutionSummary.totalPackages > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-emerald-700" />
                    Work Progress (Management Indicator: {work.workExecutionSummary.authoritativeProgressPercent ?? work.workExecutionSummary.overallAvgProgress}%)
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Basis: <span className="font-semibold text-slate-700">Contract-Value-Weighted Management Indicator</span>
                    {work.workExecutionSummary.arithmeticMeanReference !== undefined && (
                      <span className="ml-2 text-slate-400 font-mono">(Unweighted arithmetic reference: {work.workExecutionSummary.arithmeticMeanReference}%)</span>
                    )}
                  </p>
                </div>
                <span className="text-xs text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg font-mono font-semibold">
                  {work.workExecutionSummary.totalPackages} Awarded Packages • Total ₹{work.workExecutionSummary.totalWorkPackagesValue?.toLocaleString("en-IN") || "—"}
                </span>
              </div>

              <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-emerald-600 h-2.5 rounded-full transition-all"
                  style={{ width: `${work.workExecutionSummary.authoritativeProgressPercent ?? work.workExecutionSummary.overallAvgProgress}%` }}
                />
              </div>

              {/* Disclosed Calculation Method & Disclaimer */}
              <div className="p-2.5 bg-amber-50/70 border border-amber-200/80 rounded-lg text-[11px] text-amber-950 space-y-1">
                <div>
                  <span className="font-bold">Disclosed Calculation Formula: </span>
                  {work.workExecutionSummary.calculationMethod?.split("Note:")[0]?.trim()}
                </div>
                <div className="text-[10px] text-amber-800 italic">
                  Note: Disclosed management indicator for executive tracking only. Not an automatic bill valuation formula or official physical progress certification. Methodology under departmental review; not a formally confirmed JKSPDC standard.
                </div>
              </div>

              {/* Package Breakdown Disclosing Individual Weights */}
              {work.workExecutionSummary.packageBreakdown && work.workExecutionSummary.packageBreakdown.length > 1 && (
                <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                  <div className="p-2 bg-slate-100/70 border-b border-slate-200 text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                    Package Progress Weighting & Contribution Ledger
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {work.workExecutionSummary.packageBreakdown.map((pb) => (
                      <div key={pb.id} className="p-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-bold mr-1.5">
                            {pb.code}
                          </span>
                          <span className="font-semibold text-slate-800">{pb.title}</span>
                          <span className="text-slate-500 text-[11px] block">{pb.contractorName || "Contractor unassigned"}</span>
                        </div>
                        <div className="flex items-center gap-4 text-right shrink-0 font-mono text-[11px]">
                          <div>
                            <span className="text-slate-400 block text-[9px] uppercase">Package Progress</span>
                            <span className="font-bold text-slate-800">{pb.averageProgressPercent}%</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[9px] uppercase">Award Value</span>
                            <span className="text-slate-700">₹{pb.contractValue?.toLocaleString("en-IN")}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[9px] uppercase">Work Weight</span>
                            <span className="text-sky-700 font-bold">{pb.relativeWeightPercent}%</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[9px] uppercase">Contribution</span>
                            <span className="text-emerald-700 font-bold">+{pb.weightedContributionPercent}%</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1 border-t border-slate-200 text-slate-600 font-mono">
                <div>
                  <span className="text-slate-400 block uppercase text-[9px]">MB Records</span>
                  <span className="font-bold text-slate-800">{work.workExecutionSummary.totalMbEntries} Entries</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[9px]">Quality Audits</span>
                  <span className="font-bold text-slate-800">{work.workExecutionSummary.totalInspections} Inspections</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[9px]">Open NCRs</span>
                  <span className={`font-bold ${work.workExecutionSummary.totalOpenNcrs > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                    {work.workExecutionSummary.totalOpenNcrs} Open
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[9px]">Technical Tests</span>
                  <span className="font-bold text-slate-800">{work.workExecutionSummary.totalTechnicalRecords} Protocols</span>
                </div>
              </div>
            </div>
          )}

          {(!work.projects || work.projects.length === 0) ? (
            <div className="p-12 text-center text-xs text-[#64748d] bg-[#f8fafc] rounded-xl border border-dashed border-slate-200 space-y-2">
              <p>No contract packages linked to this Work yet.</p>
              <p className="text-[11px] text-slate-400">
                A departmental work may proceed without external contract packages, or you can link an existing awarded project above.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {work.projects.map((pkg) => (
                <div
                  key={pkg.id}
                  className="p-5 border border-slate-200 rounded-xl hover:bg-[#f8fafc]/50 transition-all space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        {pkg.code}
                      </span>
                      <h4 className="font-bold text-sm text-[#0d253d]">{pkg.title}</h4>
                      {isLegacyTestPackage(pkg) && (
                        <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full">
                          Legacy / Test Package (Isolated)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-800 px-2 py-0.5 rounded-full">
                        {pkg.status}
                      </span>
                      <Link
                        href={`/projects/${pkg.id}`}
                        className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg flex items-center gap-1 transition-all"
                      >
                        <span>Open Package Workspace</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Contractor Firm</span>
                      <span className="font-semibold text-[#0d253d] truncate block">
                        {pkg.contractorName}{" "}
                        {isLegacyTestPackage(pkg) && (
                          <span className="text-[10px] text-amber-700 font-normal">[Demo/Test Entity]</span>
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Awarded Value</span>
                      <span className="font-mono font-bold text-emerald-800">
                        ₹{pkg.contractValue?.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Agreement No</span>
                      <span className="font-mono text-slate-700 block truncate">
                        {pkg.agreementNumber || "Pending Formal Sign"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Commencement</span>
                      <span className="font-mono text-slate-700">
                        {pkg.commencementDate
                          ? format(new Date(pkg.commencementDate), "MMM dd, yyyy")
                          : pkg.loaDate
                          ? format(new Date(pkg.loaDate), "MMM dd, yyyy")
                          : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Scope Items</span>
                      <span className="font-semibold text-slate-800">
                        {pkg._count?.scopeItems !== undefined ? `${pkg._count.scopeItems} Items` : "Configured"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Securities</span>
                      <span className="font-semibold text-emerald-700">
                        {pkg._count?.bankGuarantees !== undefined ? `${pkg._count.bankGuarantees} Instruments` : "Active"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Contract Administration Multi-Package Summary */}
      {activeTab === "contract_admin" && (
        <div className="space-y-6">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
              <div>
                <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  Work-Level Contract Administration Summary ({contractAdminData?.packages?.length || 0} Packages)
                </h3>
                <p className="text-xs text-[#64748d]">
                  Aggregated contractual governance across all constituent packages: Delay events, Time extensions, LD recoveries, Scope variations, and Bank guarantees.
                </p>
              </div>
            </div>

            {/* Aggregated Metric Cards */}
            {contractAdminData?.workAggregate && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                  <div className="text-[11px] text-slate-500 font-medium">Total Delay Events</div>
                  <div className="text-xl font-bold text-slate-900">{contractAdminData.workAggregate.totalDelaysCount} Events</div>
                  <div className="text-[10px] text-slate-400">Across {contractAdminData.workAggregate.packagesCount} Awarded Packages</div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                  <div className="text-[11px] text-slate-500 font-medium">Approved EOT Granted</div>
                  <div className="text-xl font-bold text-purple-700">+{contractAdminData.workAggregate.totalEotDaysGranted} Days</div>
                  <div className="text-[10px] text-slate-400">Formal Sanctioned Extensions</div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                  <div className="text-[11px] text-slate-500 font-medium">Authorised LD Sanctioned</div>
                  <div className="text-xl font-bold text-rose-600">₹{contractAdminData.workAggregate.totalApprovedLdRecoveries.toLocaleString("en-IN")}</div>
                  <div className="text-[10px] text-amber-700 font-medium">
                    Potential Alert: ₹{contractAdminData.workAggregate.totalPotentialLdExposure.toLocaleString("en-IN")}
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                  <div className="text-[11px] text-slate-500 font-medium">Active Security Guarantee</div>
                  <div className="text-xl font-bold text-emerald-700">₹{contractAdminData.workAggregate.totalActiveSecuritiesAmount.toLocaleString("en-IN")}</div>
                  <div className="text-[10px] text-slate-400">
                    {contractAdminData.workAggregate.totalSecuritiesExpiringSoon > 0 ? (
                      <span className="text-rose-600 font-semibold">{contractAdminData.workAggregate.totalSecuritiesExpiringSoon} Expiring &lt;30d</span>
                    ) : (
                      "All instruments current"
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Package-wise Table */}
            {(!contractAdminData?.packages || contractAdminData.packages.length === 0) ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
                No contract packages linked to this Work yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Package / Contractor</th>
                      <th className="py-2.5 px-3">Contract Value</th>
                      <th className="py-2.5 px-3">Completion & EOT</th>
                      <th className="py-2.5 px-3">Delays Breakdown</th>
                      <th className="py-2.5 px-3">LD Exposure / Recovered</th>
                      <th className="py-2.5 px-3">Securities Active</th>
                      <th className="py-2.5 px-3 text-right">Package Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {contractAdminData.packages.map((pkg: any) => (
                      <tr key={pkg.packageId} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{pkg.packageTitle}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{pkg.packageCode} • {pkg.contractorName}</div>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          ₹{pkg.contractValue.toLocaleString("en-IN")}
                          {pkg.variations.netApprovedFinancialImpact !== 0 && (
                            <div className="text-[10px] text-emerald-700 font-normal">
                              VO: {pkg.variations.netApprovedFinancialImpact > 0 ? "+" : ""}₹{pkg.variations.netApprovedFinancialImpact.toLocaleString("en-IN")}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-900">
                            {pkg.originalCompletionDate ? format(new Date(pkg.originalCompletionDate), "dd MMM yyyy") : "N/A"}
                          </div>
                          <div className="text-[10px] text-purple-700 font-semibold">
                            {pkg.totalApprovedEotDays > 0 ? `+${pkg.totalApprovedEotDays}d EOT Sanctioned` : "On Schedule"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">{pkg.delayAttribution.total} recorded</div>
                          <div className="text-[10px] text-slate-500">
                            {pkg.delayAttribution.contractor} Contractor • {pkg.delayAttribution.jkspdc} JKSPDC
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-rose-600 font-semibold">Sanctioned: ₹{pkg.ld.approvedLdRupees.toLocaleString("en-IN")}</div>
                          <div className="text-[10px] text-slate-400">Potential: ₹{pkg.ld.potentialExposureRupees.toLocaleString("en-IN")}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">₹{pkg.securities.totalActiveAmount.toLocaleString("en-IN")}</div>
                          <div className="text-[10px] text-slate-500">{pkg.securities.activeCount} active instruments</div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <Link
                            href={`/projects/${pkg.packageId}`}
                            className="text-[#0077b6] hover:text-[#005f92] font-semibold text-xs flex items-center gap-1 justify-end"
                          >
                            <span>Open Package</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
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

      {/* Tab: Completion & Closure (Delivery C) */}
      {activeTab === "completion" && (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center font-bold">
                  <Award className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-[#0d253d]">
                  Work Completion & Final Contractual Closure
                </h3>
                {completionData?.work?.formalClosure ? (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Formally Closed
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    Lifecycle Active
                  </span>
                )}
              </div>
              <p className="text-xs text-[#64748d] mt-1">
                Monitors operational package completion, technical commissioning, handover, DLP/warranty obligations, and parent Work formal closure gate.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {isAuthorizedToManage && !completionData?.work?.formalClosure && (
                <button
                  onClick={() => setWorkClosureModalOpen(true)}
                  disabled={!completionData?.closureGate?.readyForClosure}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl text-white flex items-center gap-1.5 transition-all shadow-xs ${
                    completionData?.closureGate?.readyForClosure
                      ? "bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                      : "bg-slate-300 cursor-not-allowed"
                  }`}
                  title={
                    completionData?.closureGate?.readyForClosure
                      ? "All closure gate requirements satisfied"
                      : "Formal closure locked until all operational packages are closed"
                  }
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Formally Close Parent Work</span>
                </button>
              )}
            </div>
          </div>

          {/* Formal Closure Record Banner if Closed */}
          {completionData?.work?.formalClosure && (
            <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-emerald-950">
                    Parent Work Formally Closed Under Order {completionData.work.formalClosure.orderNumber}
                  </h4>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Sanctioned by <strong>{completionData.work.formalClosure.competentAuthority.replace(/_/g, " ")}</strong> on{" "}
                    <strong>{format(new Date(completionData.work.formalClosure.sanctionDate), "MMM dd, yyyy")}</strong>.
                    Internal departmental works confirmed cleared: <strong>{completionData.work.formalClosure.internalWorksCleared ? "Yes" : "No"}</strong>.
                  </p>
                  {completionData.work.formalClosure.departmentalWorksRemarks && (
                    <p className="text-[11px] text-emerald-700 mt-1 italic">
                      “{completionData.work.formalClosure.departmentalWorksRemarks}”
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] font-mono text-emerald-700 bg-white/80 border border-emerald-300 px-2.5 py-1 rounded-lg">
                  Closed on {format(new Date(completionData.work.formalClosure.closedAt), "MMM dd, yyyy 'at' hh:mm a")}
                </span>
              </div>
            </div>
          )}

          {/* 4 KPI Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500 font-medium">Operational Packages</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-[#0077b6]">
                  {completionData?.closureGate?.operationalPackagesCount ?? operationalProjects.length} Operational
                </span>
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {completionData?.closureGate?.closedOperationalPackagesCount || 0} /{" "}
                {completionData?.closureGate?.operationalPackagesCount ?? operationalProjects.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-2">
                Packages formally closed or discharged
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500 font-medium">Completion Certified</span>
                <Award className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {completionData?.packageSummaries?.filter((p: any) => p.isCompletionCertified && !p.isLegacyTestPackage).length || 0}
              </div>
              <div className="text-[11px] text-slate-500 mt-2">
                Operational packages with issued certificates
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500 font-medium">Handover & Defects</span>
                <ShieldCheck className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {completionData?.packageSummaries?.reduce((acc: number, p: any) => acc + (p.openDefectsCount || 0), 0) || 0}
              </div>
              <div className="text-[11px] text-slate-500 mt-2">
                Total open post-completion defects
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500 font-medium">Work Closure Gate</span>
                {completionData?.closureGate?.readyForClosure ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                )}
              </div>
              <div className="text-xl font-bold text-slate-900">
                {completionData?.closureGate?.readyForClosure ? (
                  <span className="text-emerald-600">Gate Unlocked</span>
                ) : (
                  <span className="text-amber-600">Gate Locked</span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 mt-2">
                {completionData?.closureGate?.blockers?.length || 0} pending conditions
              </div>
            </div>
          </div>

          {/* Legacy Test Package Safeguard Callout */}
          {completionData?.closureGate?.legacyTestPackagesCount > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <h5 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <span>Legacy Test Package Safeguard Active</span>
                  <span className="text-[9px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono">
                    {completionData.closureGate.legacyTestPackagesCount} Isolated
                  </span>
                </h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Legacy or demonstration records (including PDC-38) are isolated from parent Work closure gating and financial totals, ensuring test entries cannot stall genuine operational closeout.
                </p>
              </div>
            </div>
          )}

          {/* Packages Completion Register */}
          <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#0d253d]">
                  Package-Level Completion Register
                </h4>
                <p className="text-xs text-[#64748d]">
                  Status of readiness assessment, technical commissioning, completion certificates, taking-over, and contractual closure across all packages.
                </p>
              </div>
            </div>

            {loadingCompletion ? (
              <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#0077b6]" />
                <span>Loading completion records...</span>
              </div>
            ) : !completionData?.packageSummaries || completionData.packageSummaries.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No contract packages linked to this Work.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
                    <tr>
                      <th className="py-2.5 px-3">Package / Contractor</th>
                      <th className="py-2.5 px-3">Contract Value</th>
                      <th className="py-2.5 px-3">Readiness</th>
                      <th className="py-2.5 px-3">Tech Acceptance</th>
                      <th className="py-2.5 px-3">Certificate</th>
                      <th className="py-2.5 px-3">Handover</th>
                      <th className="py-2.5 px-3">Warranty & AMC</th>
                      <th className="py-2.5 px-3">Package Closure</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {completionData.packageSummaries.map((pkg: any) => (
                      <tr key={pkg.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[#0077b6]">{pkg.code}</span>
                            {pkg.isLegacyTestPackage && (
                              <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-semibold">
                                Test / Isolated
                              </span>
                            )}
                          </div>
                          <div className="text-slate-900 font-semibold truncate max-w-[180px]">{pkg.title}</div>
                          <div className="text-[10px] text-slate-500">{pkg.contractorName}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                          ₹{(pkg.contractValue || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              pkg.readinessStatus === "ACCEPTED_FOR_COMPLETION"
                                ? "bg-emerald-50 text-emerald-700"
                                : pkg.readinessStatus === "READY_FOR_INSPECTION"
                                ? "bg-sky-50 text-sky-700"
                                : pkg.readinessStatus === "DEFICIENCIES_IDENTIFIED"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {pkg.readinessStatus.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              pkg.technicalAcceptanceStatus === "ACCEPTED"
                                ? "bg-emerald-50 text-emerald-700"
                                : pkg.technicalAcceptanceStatus === "ACCEPTED_WITH_CONDITIONS"
                                ? "bg-amber-50 text-amber-700"
                                : pkg.technicalAcceptanceStatus === "REJECTED"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {pkg.technicalAcceptanceStatus.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          {pkg.isCompletionCertified ? (
                            <div>
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
                                <Check className="w-2.5 h-2.5" /> Issued
                              </span>
                              <div className="text-[9px] font-mono text-slate-500 mt-0.5 truncate max-w-[120px]">
                                {pkg.completionCertificateNumber}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">Pending</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              pkg.handoverStatus === "ACCEPTED"
                                ? "bg-emerald-50 text-emerald-700"
                                : pkg.handoverStatus === "SCHEDULED" || pkg.handoverStatus === "INSPECTED"
                                ? "bg-sky-50 text-sky-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {pkg.handoverStatus.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-slate-800 font-semibold">
                            {pkg.activeWarrantiesCount} DLP/Warranty
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {pkg.openDefectsCount > 0 ? (
                              <span className="text-rose-600 font-bold">{pkg.openDefectsCount} Open Defects</span>
                            ) : (
                              <span>0 defects</span>
                            )}{" "}
                            • {pkg.activeAmcCount} AMC
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {pkg.isPackageClosed ? (
                            <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                              {pkg.closureStatus.replace(/_/g, " ")}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
                              Open
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <Link
                            href={`/projects/${pkg.id}?tab=completion`}
                            className="text-[#0077b6] hover:text-[#005f92] font-semibold text-xs flex items-center gap-1 justify-end"
                          >
                            <span>Open</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Work Formal Closure Gate Card */}
          <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Parent Work Formal Closure Gate & Prerequisites
            </h4>
            <p className="text-xs text-[#64748d]">
              In accordance with JKSPDC Contract Governance rules, closing an individual package does not automatically close the parent Work. Formal closure of the parent Work requires all operational packages closed, internal departmental works cleared, and an authorized administrative sanction.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  completionData?.closureGate?.allOperationalPackagesClosed
                    ? "bg-emerald-50/60 border-emerald-200"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    completionData?.closureGate?.allOperationalPackagesClosed
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-300 text-slate-600"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-slate-800">
                    1. All Operational Packages Formally Closed
                  </h5>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {completionData?.closureGate?.closedOperationalPackagesCount || 0} of{" "}
                    {completionData?.closureGate?.operationalPackagesCount || 0} operational packages closed.
                  </p>
                </div>
              </div>

              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  completionData?.work?.formalClosure
                    ? "bg-emerald-50/60 border-emerald-200"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    completionData?.work?.formalClosure
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-300 text-slate-600"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-slate-800">
                    2. Internal Departmental Works & Formal Sanction
                  </h5>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Requires executive clearance of departmental scope and Competent Authority order.
                  </p>
                </div>
              </div>
            </div>

            {/* Blockers list if not ready */}
            {!completionData?.closureGate?.readyForClosure && !completionData?.work?.formalClosure && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs space-y-1.5">
                <span className="font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  Prerequisites Pending Before Parent Work Can Be Formally Closed:
                </span>
                <ul className="list-disc pl-5 text-amber-800 space-y-0.5">
                  {(completionData?.closureGate?.blockers || []).map((b: string, idx: number) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Advance Status Modal */}
      {statusModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="status-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setStatusModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="status-modal-title" className="text-base font-bold text-[#0d253d]">Advance Work Status</h3>
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                aria-label="Close dialog"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Current Status: <strong>{work.status}</strong>. Choose the next validated status per Blueprint v1.1.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Status</label>
                <Select
                  value={targetStatus}
                  onValueChange={(val) => setTargetStatus(val)}
                  triggerClassName="py-2 text-xs font-semibold rounded-xl"
                  options={availableTransitions.map((st) => ({
                    value: st,
                    label: st.replace(/_/g, " "),
                  }))}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason / Remarks {targetStatus === "CANCELLED" && <span className="text-rose-500">* (Mandatory)</span>}
                </label>
                <textarea
                  rows={3}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="Official justification for this lifecycle transition..."
                  className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updatingStatus}
                onClick={handleStatusTransition}
                className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {updatingStatus ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Confirm Transition
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Link Existing Package Modal (With Unlinked & Reassign Modes + Direct Register Option) */}
      {linkProjectModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="link-project-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLinkProjectModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="link-project-modal-title" className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <LinkIcon className="w-5 h-5 text-amber-600" />
                Link Existing Awarded Project
              </h3>
              <button
                type="button"
                onClick={() => setLinkProjectModalOpen(false)}
                aria-label="Close dialog"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Associate an awarded contract package with this Work without typing IDs manually.
            </p>

            {/* Segmented Mode Selector */}
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setLinkPackageMode("UNLINKED");
                  if (unlinkedProjects.length > 0) setSelectedProjectId(unlinkedProjects[0].id);
                }}
                className={`flex-1 py-1.5 rounded-lg transition-all text-center cursor-pointer ${
                  linkPackageMode === "UNLINKED"
                    ? "bg-white text-slate-900 shadow-xs font-bold"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Unlinked Packages ({unlinkedProjects.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setLinkPackageMode("ALL");
                  if (allOtherProjects.length > 0) setSelectedProjectId(allOtherProjects[0].id);
                }}
                className={`flex-1 py-1.5 rounded-lg transition-all text-center cursor-pointer ${
                  linkPackageMode === "ALL"
                    ? "bg-white text-slate-900 shadow-xs font-bold"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Reassign Package ({allOtherProjects.length})
              </button>
            </div>

            {linkPackageMode === "UNLINKED" && unlinkedProjects.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="p-5 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <p className="font-semibold text-slate-700">No unlinked Packages in queue</p>
                  <p className="text-[11px] text-slate-500">
                    All currently active projects are already linked to Works. You can reassign an existing package from another Work or register a new package directly.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-end pt-2 border-t border-slate-100">
                  {allOtherProjects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setLinkPackageMode("ALL");
                        setSelectedProjectId(allOtherProjects[0].id);
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      View All Packages ({allOtherProjects.length})
                    </button>
                  )}
                  <Link
                    href={`/projects/new?workId=${work.id}&workType=${work.workType}&title=${encodeURIComponent(work.title)}`}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Award New Package
                  </Link>
                </div>
              </div>
            ) : linkPackageMode === "ALL" && allOtherProjects.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="p-5 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  No other contract packages available to reassign.
                </div>
                <div className="flex justify-end pt-2 border-t border-slate-100">
                  <Link
                    href={`/projects/new?workId=${work.id}&workType=${work.workType}&title=${encodeURIComponent(work.title)}`}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Award New Package
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLinkProjectSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Contract Package <span className="text-rose-500">*</span>
                  </label>
                  <Select
                    value={selectedProjectId}
                    onValueChange={(val) => setSelectedProjectId(val)}
                    searchable={true}
                    searchPlaceholder="Search by package code, title, or contractor..."
                    placeholder="Search and select package..."
                    triggerClassName="py-2.5 text-xs font-semibold rounded-xl bg-white border-slate-300"
                    options={(linkPackageMode === "UNLINKED" ? unlinkedProjects : allOtherProjects).map((p) => ({
                      value: p.id,
                      label: `${p.code} — ${p.title}`,
                      subLabel: `${p.contractorName || "No contractor"} • ₹${(p.contractValue || 0).toLocaleString("en-IN")}${linkPackageMode === "ALL" && p.workId ? " • Currently linked" : ""}`,
                      badge: p.status || "AWARDED",
                      searchKeywords: `${p.code} ${p.title} ${p.contractorName || ""} ${p.status || ""}`,
                    }))}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Type to search by package code, title, or contractor name.
                  </p>
                </div>

                {linkPackageMode === "ALL" && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
                    <span className="font-bold">Note:</span> Confirming will transfer this package to this Work and update the organizational audit ledger.
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <Link
                    href={`/projects/new?workId=${work.id}&workType=${work.workType}&title=${encodeURIComponent(work.title)}`}
                    className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Or Register New Package
                  </Link>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setLinkProjectModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={linkingProject || !selectedProjectId}
                      className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
                    >
                      {linkingProject ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LinkIcon className="w-3.5 h-3.5" />}
                      {linkPackageMode === "ALL" ? "Confirm Reassign" : "Confirm Link"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Link / Add Tender Modal (With Searchable Existing Tender Selection) */}
      {tenderModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tender-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTenderModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="tender-modal-title" className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-700" />
                Link Procurement Tender to Work
              </h3>
              <button
                type="button"
                onClick={() => setTenderModalOpen(false)}
                aria-label="Close dialog"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Associate an existing procurement tender with Work Ref:{" "}
              <strong className="text-slate-700 font-mono">{work.workReference}</strong>.
            </p>

            <form onSubmit={handleTenderSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Procurement Tender <span className="text-rose-500">*</span>
                </label>
                {loadingTenders ? (
                  <div className="py-3 text-xs text-slate-500 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0077b6]" /> Loading available tenders...
                  </div>
                ) : availableTenders.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <p className="font-medium text-slate-700">
                      No unlinked tenders available.
                    </p>
                    <p className="text-[11px] text-slate-500">
                      All existing tenders are already linked to this Work, or none have been initiated yet.
                    </p>
                    <div className="pt-1">
                      <Link
                        href={`/tenders/new?workId=${work.id}&workTitle=${encodeURIComponent(work.title)}`}
                        onClick={() => setTenderModalOpen(false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0077b6] text-white text-xs font-semibold hover:bg-[#005f92] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Create New Tender
                      </Link>
                    </div>
                  </div>
                ) : (
                  <Select
                    value={selectedTenderId}
                    onValueChange={(val) => setSelectedTenderId(val)}
                    searchable={true}
                    searchPlaceholder="Search by e-NIT number, reference or tender title..."
                    placeholder="Search and select existing tender..."
                    triggerClassName="py-2.5 text-xs font-semibold rounded-xl bg-white border-slate-300"
                    options={availableTenders.map((t) => ({
                      value: t.id,
                      label: `${t.nitNumber || t.tenderReference} — ${t.title}`,
                      subLabel: `${(t.stage || t.status || "DRAFT").replace(/_/g, " ")} • Est: ₹${(t.estimatedValue || 0).toLocaleString("en-IN")}`,
                      badge: t.procurementCategory || "WORKS",
                      searchKeywords: `${t.tenderReference} ${t.nitNumber || ""} ${t.title} ${t.stage || ""}`,
                    }))}
                  />
                )}
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Search by e-NIT number, tender title or reference code.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Scope Allocation Remarks</label>
                <textarea
                  rows={2}
                  value={tenderRemarks}
                  onChange={(e) => setTenderRemarks(e.target.value)}
                  placeholder="e.g. Package 1 of consolidated procurement for Northern circle facilities"
                  className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setTenderModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={linkingTender || !selectedTenderId}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {linkingTender ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Link Selected Tender
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Work Formal Closure Modal (Delivery C) */}
      {workClosureModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="closure-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setWorkClosureModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="closure-modal-title" className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-600" />
                Formally Close Parent Work Undertaking
              </h3>
              <button
                type="button"
                onClick={() => setWorkClosureModalOpen(false)}
                aria-label="Close dialog"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Execute final administrative and contractual closure for Work Ref:{" "}
              <strong className="text-slate-700 font-mono">{work.workReference}</strong>. All operational packages must be closed.
            </p>

            <form onSubmit={handleWorkClosureSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Administrative Closure Order Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={closureOrderNumber}
                  onChange={(e) => setClosureOrderNumber(e.target.value)}
                  placeholder="e.g. JKSPDC/MD/CLO/2026/88"
                  className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sanction Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={closureSanctionDate}
                    onChange={(e) => setClosureSanctionDate(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Competent Authority <span className="text-rose-500">*</span>
                  </label>
                  <Select
                    value={closureAuthority}
                    onValueChange={(val) => setClosureAuthority(val)}
                    triggerClassName="py-2 text-xs font-semibold rounded-xl"
                    options={[
                      { value: "MANAGING_DIRECTOR", label: "Managing Director (MD)" },
                      { value: "BOARD_OF_DIRECTORS", label: "Board of Directors (BOD)" },
                      { value: "CHIEF_ENGINEER", label: "Chief Engineer (CE)" },
                      { value: "EXECUTIVE_DIRECTOR", label: "Executive Director (ED)" },
                    ]}
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={closureInternalCleared}
                    onChange={(e) => setClosureInternalCleared(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    All Internal Departmental Works & Responsibilities Cleared
                  </span>
                </label>
                <p className="text-[11px] text-slate-500 mt-1">
                  Confirms no unresolved departmental commitments, inter-agency obligations, or pending land/environmental clearances remain.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Departmental Works Clearance Remarks
                </label>
                <input
                  type="text"
                  value={closureRemarks}
                  onChange={(e) => setClosureRemarks(e.target.value)}
                  placeholder="e.g. Site restoration complete; forest dept NOC received; all punch items cleared."
                  className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Additional Closeout Notes
                </label>
                <textarea
                  rows={2}
                  value={closureNotes}
                  onChange={(e) => setClosureNotes(e.target.value)}
                  placeholder="e.g. Asset successfully capitalized and transferred to Generation Wing."
                  className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setWorkClosureModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingWorkClosure}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60"
                >
                  {submittingWorkClosure ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  Execute Formal Work Closure
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* Assign Member Modal */}
      {assignMemberModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-member-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAssignMemberModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="assign-member-modal-title" className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0077b6]" />
                Assign JKSPDC Officer to Work
              </h3>
              <button
                type="button"
                onClick={() => setAssignMemberModalOpen(false)}
                aria-label="Close dialog"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Assign an internal officer to lead or participate in Work Ref:{" "}
              <strong className="text-slate-700 font-mono">{work.workReference}</strong>.
            </p>

            <form onSubmit={handleCreateAssignment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Employee <span className="text-rose-500">*</span>
                </label>
                {loadingEmployees ? (
                  <div className="py-2 text-xs text-slate-500 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading officers directory...
                  </div>
                ) : (
                  <Select
                    value={newAssignment.userId}
                    onValueChange={(val) => setNewAssignment({ ...newAssignment, userId: val })}
                    searchable={true}
                    searchPlaceholder="Search officer by name, designation, or email..."
                    placeholder="Search and choose officer..."
                    triggerClassName="py-2.5 text-xs font-semibold rounded-xl bg-white border-slate-300"
                    options={availableEmployees.map((emp) => ({
                      value: emp.id,
                      label: emp.name,
                      subLabel: `${emp.designation || emp.role} • ${emp.email}`,
                      badge: emp.department || emp.role,
                      searchKeywords: `${emp.name} ${emp.designation || ""} ${emp.email} ${emp.department || ""}`,
                    }))}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Work Assignment Role <span className="text-rose-500">*</span>
                </label>
                <Select
                  value={newAssignment.assignmentRole}
                  onValueChange={(val) => setNewAssignment({ ...newAssignment, assignmentRole: val })}
                  triggerClassName="py-2 text-xs font-semibold rounded-xl"
                  options={[
                    { value: "Nodal Officer", label: "Nodal Officer (Work In-Charge)" },
                    { value: "Superintending Engineer", label: "Superintending Engineer" },
                    { value: "Executive Engineer", label: "Executive Engineer (XEN)" },
                    { value: "Assistant Executive Engineer", label: "Assistant Executive Engineer (AEE)" },
                    { value: "Junior Engineer", label: "Junior Engineer (JE)" },
                    { value: "Site Engineer", label: "Site Engineer" },
                    { value: "Quality Inspector", label: "Quality / Technical Inspector" },
                    { value: "Finance Lead", label: "Finance & Accounts Lead" },
                    { value: "Team Member", label: "Project Team Member" },
                  ]}
                />
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newAssignment.isPrimary}
                    onChange={(e) => setNewAssignment({ ...newAssignment, isPrimary: e.target.checked })}
                    className="rounded text-[#0077b6] focus:ring-[#0077b6]"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Primary / Lead Nodal Officer
                  </span>
                </label>
                <p className="text-[11px] text-slate-500 mt-1">
                  Marks this officer as the primary departmental point of contact for this Work.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assignment Remarks</label>
                <textarea
                  rows={2}
                  value={newAssignment.remarks}
                  onChange={(e) => setNewAssignment({ ...newAssignment, remarks: e.target.value })}
                  placeholder="Order reference, responsibilities, or handoff notes..."
                  className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAssignMemberModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAssignment || !newAssignment.userId}
                  className="px-5 py-2 rounded-xl bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingAssignment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Assign Officer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Assignment Modal */}
      {editingAssignment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-assignment-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingAssignment(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="edit-assignment-modal-title" className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <Pencil className="w-5 h-5 text-[#0077b6]" />
                Edit Officer Responsibility
              </h3>
              <button
                type="button"
                onClick={() => setEditingAssignment(null)}
                aria-label="Close dialog"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Updating responsibility for <strong>{editingAssignment.user?.name}</strong> on Work Ref:{" "}
              <span className="font-mono">{work.workReference}</span>.
            </p>

            <form onSubmit={handleSaveEditAssignment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Work Assignment Role <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editAssignmentData.assignmentRole}
                  onChange={(e) => setEditAssignmentData({ ...editAssignmentData, assignmentRole: e.target.value })}
                  placeholder="e.g. Nodal Officer, Executive Engineer"
                  className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium text-slate-800"
                />
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editAssignmentData.isPrimary}
                    onChange={(e) => setEditAssignmentData({ ...editAssignmentData, isPrimary: e.target.checked })}
                    className="rounded text-[#0077b6] focus:ring-[#0077b6]"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Lead / Nodal Officer
                  </span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={editAssignmentData.remarks}
                  onChange={(e) => setEditAssignmentData({ ...editAssignmentData, remarks: e.target.value })}
                  placeholder="Role updates or transfer notes..."
                  className="w-full bg-[#f6f9fc] border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingAssignment(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditAssignment}
                  className="px-5 py-2 rounded-xl bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingEditAssignment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Relieve / End Assignment Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(endingAssignment)}
        title="End Officer Assignment"
        description={`Are you sure you want to relieve ${endingAssignment?.user?.name || "this officer"} from active responsibilities on Work Ref: ${work.workReference}?`}
        affectedItemName={endingAssignment?.user?.name}
        recordIdentifier={work.workReference}
        consequences={[
          "Safely terminates the active assignment status without deleting records",
          "Preserves officer's historical tenure, dates, and contribution record",
          "Logs an immutable ASSIGNMENT_ENDED audit trail",
        ]}
        confirmLabel="End Assignment"
        variant="danger"
        isLoading={endingAssignmentLoading}
        onClose={() => setEndingAssignment(null)}
        onConfirm={handleEndAssignment}
      />

      {/* Archive Work Confirm Dialog */}
      <ConfirmDialog
        isOpen={archiveWorkDialogOpen}
        title={`Archive Work: ${work.workReference}`}
        description={`Are you sure you want to archive "${work.title}"? The work record will be moved to the Archive & Recovery Vault and hidden from active registers.`}
        affectedItemName={work.title}
        recordIdentifier={work.workReference}
        consequences={[
          "Moves the Work to the Archive & Recovery Vault",
          "Hides the Work from the active departmental register",
          "Preserves all historical documents, audits, and sanctions for recovery",
          "Blocked if any active operational package is attached",
        ]}
        confirmLabel="Archive Work"
        variant="danger"
        isLoading={archivingWork}
        onClose={() => setArchiveWorkDialogOpen(false)}
        onConfirm={handleArchiveWork}
      />
    </div>
  );
}

