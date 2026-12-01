"use client";

import { use, useEffect, useState } from "react";
import { useProjectDetail, useLockBaseline } from "@/hooks/use-projects";
import { PertChart } from "@/components/projects/pert-chart";
import { GanttChart } from "@/components/projects/gantt-chart";
import { NodalWbsReviewCard } from "@/components/projects/nodal-wbs-review-card";
import { PhaseTimeline } from "@/components/phases/phase-timeline";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";
import { DelayAnalyticsPanel } from "@/components/delay/delay-analytics-panel";
import { DocumentVersionTable } from "@/components/documents/document-version-table";
import { PaymentEligibilityCard } from "@/components/payments/payment-eligibility-card";
import { WbsProposalForm } from "@/components/projects/wbs-proposal-form";
import { ProgressUpdateModal } from "@/components/phases/progress-update-modal";
import { SiteInspectionModal } from "@/components/site/site-inspection-modal";
import { NodalAdminApprovalPanel } from "@/components/phases/nodal-admin-approval-panel";
import { ProjectChatPanel } from "@/components/chat/project-chat-panel";
import { ChatBubbleButton } from "@/components/chat/chat-bubble-button";
import { ContractScopeWorkspace } from "@/components/contracts/contract-scope-workspace";
import { ContractAdministrationWorkspace } from "@/components/contracts/contract-administration-workspace";
import { ExecutionMonitoringWorkspace } from "@/components/execution/execution-monitoring-workspace";
import { CompletionWorkspace } from "@/components/completion/completion-workspace";
import { useSession } from "@/lib/auth-client";
import { can } from "@/lib/rbac";

import {
  ShieldCheck,
  Lock,
  Unlock,
  FileText,
  IndianRupee,
  AlertTriangle,
  Play,
  Loader2,
  BarChart3,
  CheckSquare,
  Activity,
  MessageSquare,
  Edit3,
  Layers,
  RefreshCw,
  TrendingUp,
  Building2,
  Clock,
  CheckCircle2,
  Award,
} from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

export default function ProjectDetailPage({ params }: { params: Promise<{ projectId: string }> }) {
  const resolvedParams = use(params);
  const projectId = resolvedParams.projectId;
  const { data: project, isLoading, refetch } = useProjectDetail(projectId);
  const lockBaselineMutation = useLockBaseline(projectId);
  const { data: session } = useSession();

  const [activeTab, setActiveTab] = useState<
    "contract" | "contract_admin" | "execution" | "completion" | "pert" | "gantt" | "nodal_review" | "phases" | "payments" | "documents" | "delay" | "actions" | "communications" | "documents_comm"
  >("contract");
  const [executionSubTab, setExecutionSubTab] = useState<"workspace" | "phases" | "nodal_review" | "pert">("workspace");
  const [contractAdminSubTab, setContractAdminSubTab] = useState<"admin" | "delay">("admin");
  const [documentsSubTab, setDocumentsSubTab] = useState<"documents" | "communications" | "actions">("documents");
  const [userRole, setUserRole] = useState("NODAL_OFFICER");
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const [userName, setUserName] = useState("User");
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unlockingBaseline, setUnlockingBaseline] = useState(false);

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
      setUserId(session.user.id);
      setUserName(session.user.name || "User");
    }
  }, [session]);

  if (isLoading || !project) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
      </div>
    );
  }

  const handleLockBaseline = () => {
    if (confirm("Are you sure you want to approve the WBS schedule and lock the Baseline? This will generate the official PERT network.")) {
      lockBaselineMutation.mutate();
    }
  };

  const handleUnlockBaseline = async () => {
    if (confirm("Are you sure you want to unlock the project baseline? This will allow adding, editing, reordering, or removing WBS phases.")) {
      setUnlockingBaseline(true);
      try {
        const res = await fetch(`/api/projects/${project.id}/lock-baseline`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "unlock" }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to unlock baseline");
        alert("🔓 " + (data.message || "Project baseline unlocked successfully!"));
        refetch();
      } catch (err: any) {
        alert("Error unlocking baseline: " + err.message);
      } finally {
        setUnlockingBaseline(false);
      }
    }
  };

  const canLock = can(userRole, "lockBaseline");
  const canPropose = can(userRole, "proposeWbs");
  const canUpdateProgress = can(userRole, "updatePhase");
  const canUploadDoc = can(userRole, "uploadDocument");
  const canVerifySite = can(userRole, "verifySite");
  const canAttributeDelay = can(userRole, "attributeDelay");
  const canRelease = can(userRole, "releasePayment");
  const isManagement = userRole === "MANAGEMENT";

  const isAdmin = userRole === "ADMIN" || userRole === "MANAGEMENT";
  const hasAssignedUsers = (project.assignedUsers?.length || 0) > 0;
  const isAssignedNodal = userRole === "NODAL_OFFICER" && project.assignedUsers?.some(
    (au: any) => au.userId === userId && (au.role === "NODAL_OFFICER" || au.role.includes("NODAL"))
  );
  // Only the assigned Nodal Officer of this project or Admin can manage phases
  const canManagePhases = isAdmin || isAssignedNodal || (!hasAssignedUsers && userRole === "NODAL_OFFICER");

  const contractorHasSigned = Boolean(
    project.wbsContractorAgreed ||
      project.wbsStatus === "CONTRACTOR_AGREED" ||
      project.wbsStatus === "BOTH_AGREED" ||
      project.wbsStatus === "AGREED_AND_LOCKED"
  );
  const nodalHasApproved = Boolean(
    project.wbsNodalAgreed ||
      project.wbsStatus === "NODAL_AGREED" ||
      project.wbsStatus === "BOTH_AGREED" ||
      project.wbsStatus === "AGREED_AND_LOCKED"
  );
  const bothPartiesAgreed = contractorHasSigned && nodalHasApproved;
  const delayRecordsMap = new Map<string, any>();
  (project.delayAnalytics || []).forEach((r: any) => {
    if (r.id) delayRecordsMap.set(r.id, r);
  });
  (project.phases || []).forEach((p: any) => {
    (p.delayAnalytics || []).forEach((r: any) => {
      if (r.id) delayRecordsMap.set(r.id, r);
    });
  });
  const allDelayRecords = Array.from(delayRecordsMap.values());
  const totalLdAmount = (() => {
    let sum = 0;
    (project.phases || []).forEach((phase: any) => {
      const thisPhaseDelayRecords = allDelayRecords.filter(
        (r: any) => r.phaseId === phase.id || r.phase?.id === phase.id
      );
      const thisPhaseEotDays = thisPhaseDelayRecords.reduce(
        (s: number, r: any) => s + (r.extensionDaysGranted || 0),
        0
      );
      const isPhaseCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";
      const manualLdRecords = thisPhaseDelayRecords.filter(
        (r: any) =>
          (r.ldApplied || r.requestStatus === "APPROVED_WITH_LD") &&
          r.requestStatus !== "WAIVED" &&
          r.requestStatus !== "REJECTED" &&
          ((r.ldAmount || 0) > 0 || (r.ldPercentage || 0) > 0)
      );
      const manualLdTotal = manualLdRecords.reduce((s: number, r: any) => s + (r.ldAmount || 0), 0);
      const activePhaseLdRecord = manualLdRecords[0];
      const isLdExplicitlyDisabled = phase.customLdPercentage === 0;
      const ldRatePct = isLdExplicitlyDisabled
        ? 0
        : typeof phase.customLdPercentage === "number" && phase.customLdPercentage > 0
        ? phase.customLdPercentage
        : activePhaseLdRecord?.ldPercentage ?? 0.5;
      const basisKey = phase.ldCalculationBasis || activePhaseLdRecord?.ldCalculationBasis || "TOTAL_CONTRACT_VALUE";
      const isPhaseBasis = basisKey === "PHASE_VALUE" || basisKey === "MILESTONE_VALUE";
      const projContractVal = project.contractValue || 0;
      const calculatedPhaseVal =
        phase.phaseValue ||
        activePhaseLdRecord?.phaseValue ||
        (phase.milestones ? phase.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0) : 0);
      const baseAmount = isPhaseBasis && calculatedPhaseVal > 0 ? calculatedPhaseVal : projContractVal;
      const perDayRate = baseAmount > 0 && ldRatePct > 0 ? (baseAmount * (ldRatePct / 100)) / 7 : 0;
      const today = new Date();
      const adjustedPlannedEnd = phase.plannedEnd
        ? new Date(new Date(phase.plannedEnd).getTime() + thisPhaseEotDays * 86400000)
        : null;
      const isOverdue = !isPhaseCompleted && adjustedPlannedEnd && today.getTime() > adjustedPlannedEnd.getTime();
      const autoOverdueDays =
        isOverdue && adjustedPlannedEnd
          ? Math.ceil((today.getTime() - adjustedPlannedEnd.getTime()) / (1000 * 60 * 60 * 24))
          : 0;
      const autoOverdueLdAmount = isOverdue && ldRatePct > 0 ? Math.round(autoOverdueDays * perDayRate) : 0;
      sum += manualLdTotal > 0 ? manualLdTotal : autoOverdueLdAmount;
    });

    const projDelayRecords = allDelayRecords.filter(
      (r: any) =>
        !r.phaseId &&
        r.ldApplied &&
        r.requestStatus !== "WAIVED" &&
        r.requestStatus !== "REJECTED"
    );
    projDelayRecords.forEach((r: any) => {
      sum += r.ldAmount || 0;
    });
    return sum;
  })();
  const additionalEotDays = allDelayRecords.reduce(
    (sum: number, r: any) => sum + (r.extensionDaysGranted || 0),
    0
  );
  const totalStagesCount = (project.phases || []).reduce(
    (sum: number, p: any) => sum + (p.milestones?.length || 0),
    0
  );

  const totalPhasesCount = project.phases?.length || 0;
  const avgProgress = totalPhasesCount > 0 && project.phases
    ? Math.round(project.phases.reduce((acc: number, p: any) => acc + (p.progress || 0), 0) / totalPhasesCount)
    : 0;

  return (
    <div className="space-y-6 pb-28">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{project.title}</h1>
              <PhaseStatusBadge status={project.status} />
              {project.isEwsProject && (
                <span className="text-[10px] uppercase font-extrabold bg-[#0077b6] text-white px-2.5 py-0.5 rounded-full tracking-wider shadow-xs">
                  EWS Hydro Project
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
              <span>Code: <strong className="text-slate-800 font-mono">{project.code}</strong></span>
              <span>•</span>
              <span>LOA: <strong className="text-slate-800">{project.loaNumber}</strong></span>
              <span>•</span>
              <span>Contractor: <strong className="text-slate-800">{project.contractorName}</strong></span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Health Pill matching Image 2 */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-50 text-[#0077b6] border border-sky-200/80 shadow-xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#0077b6]" />
            <span>Project Health: Good</span>
          </div>

          {canLock && (
            <Link
              href={`/projects/${project.id}/edit`}
              className="border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all shadow-xs flex items-center gap-1.5"
              title="Edit Project Configuration & Assignments"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#0077b6]" />
              <span>Edit Project</span>
            </Link>
          )}

          {canLock && !project.baselineLocked && (
            <button
              onClick={handleLockBaseline}
              disabled={lockBaselineMutation.isPending || !bothPartiesAgreed}
              title={
                !bothPartiesAgreed
                  ? "Both Contractor and Nodal Officer must sign and agree to the WBS schedule before baseline can be locked."
                  : "Approve WBS schedule and lock baseline"
              }
              className={`text-xs font-semibold px-4 py-2 rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer ${
                bothPartiesAgreed
                  ? "bg-[#0077b6] hover:bg-[#00669e] text-white shadow-blue-500/25"
                  : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-75"
              } disabled:cursor-not-allowed`}
            >
              {lockBaselineMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Lock className="w-4 h-4 shrink-0" />
              )}
              <span>{lockBaselineMutation.isPending ? "Locking Baseline..." : "Approve WBS & Lock Baseline"}</span>
            </button>
          )}

          {project.baselineLocked && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 shadow-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  Baseline Locked{" "}
                  {project.baselineLockedAt && !isNaN(new Date(project.baselineLockedAt).getTime()) && new Date(project.baselineLockedAt).getTime() > 0
                    ? `(${format(new Date(project.baselineLockedAt), "MMM dd, yyyy")})`
                    : "(Lock date not recorded)"}
                </span>
              </div>
              {canLock && (
                <button
                  onClick={handleUnlockBaseline}
                  disabled={unlockingBaseline}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Unlock Baseline to allow adding, editing, or removing phases"
                >
                  {unlockingBaseline ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{unlockingBaseline ? "Unlocking..." : "Unlock"}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Navigation Tabs - Consolidated 6 Lifecycle Sections per Section 5 */}
      <div className="flex border-b border-slate-200/80 flex-wrap gap-2 pt-1 text-xs">
        {[
          { id: "contract", label: "Contract & Scope", icon: Layers },
          { id: "execution", label: "Execution & Monitoring", icon: CheckSquare },
          { id: "contract_admin", label: "Contract Administration", icon: ShieldCheck },
          { id: "payments", label: "Bill Management & Payments", icon: IndianRupee },
          { id: "completion", label: "Completion & Closeout", icon: Award },
          { id: "documents_comm", label: "Documents & Communications", icon: FileText },
        ].map((sec) => {
          const Icon = sec.icon;
          const isCurrent =
            sec.id === "contract"
              ? activeTab === "contract"
              : sec.id === "execution"
              ? activeTab === "execution" || activeTab === "phases" || activeTab === "nodal_review" || activeTab === "pert"
              : sec.id === "contract_admin"
              ? activeTab === "contract_admin" || activeTab === "delay"
              : sec.id === "payments"
              ? activeTab === "payments"
              : sec.id === "completion"
              ? activeTab === "completion"
              : activeTab === "documents_comm" || activeTab === "documents" || activeTab === "communications" || activeTab === "actions";

          return (
            <button
              key={sec.id}
              onClick={() => {
                if (sec.id === "contract") {
                  setActiveTab("contract");
                } else if (sec.id === "execution") {
                  setActiveTab("execution");
                  setExecutionSubTab("workspace");
                } else if (sec.id === "contract_admin") {
                  setActiveTab("contract_admin");
                  setContractAdminSubTab("admin");
                } else if (sec.id === "payments") {
                  setActiveTab("payments");
                } else if (sec.id === "completion") {
                  setActiveTab("completion");
                } else if (sec.id === "documents_comm") {
                  setActiveTab("documents_comm");
                  setDocumentsSubTab("documents");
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

      {/* 4 Stat KPI Cards Row matching Image 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Progress */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              On Track
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight">{avgProgress}%</div>
            <div className="text-xs text-slate-500 mt-0.5">Overall Progress</div>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-4">
            <div
              className="bg-[#0077b6] h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, avgProgress))}%` }}
            />
          </div>
        </div>

        {/* Card 2: Cost / Contract Value */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              under
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight">
              ₹{(project.contractValue || 0).toLocaleString("en-IN")}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Forecast Final Cost</div>
          </div>
          <div className="text-[11px] text-slate-500 mt-4 flex items-center justify-between">
            <span>Max LD Cap: <strong>{project.maxLdPercentage}%</strong></span>
            {totalLdAmount > 0 && <span className="text-rose-600 font-semibold">₹{totalLdAmount.toLocaleString("en-IN")} LD</span>}
          </div>
        </div>

        {/* Card 3: Completion Date */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/70">
              on-track
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight">
              {project.phases && project.phases.length > 0 && project.phases[project.phases.length - 1]?.plannedEnd
                ? format(new Date(project.phases[project.phases.length - 1].plannedEnd!), "dd MMM yyyy")
                : "Active Schedule"}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Forecast Completion</div>
          </div>
          <div className="text-[11px] text-slate-500 mt-4">
            {additionalEotDays > 0 ? (
              <span className="text-amber-600 font-medium">+{additionalEotDays} days approved extension</span>
            ) : (
              <span className="text-emerald-600 font-medium">Baseline schedule on-track</span>
            )}
          </div>
        </div>

        {/* Card 4: Safety / Compliance */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-[#0077b6] border border-sky-200/70">
              active
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight">
              {totalPhasesCount} <span className="text-base font-normal text-slate-500">Phases</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">{totalStagesCount} Stages Tracked</div>
          </div>
          <div className="text-[11px] text-slate-500 mt-4 flex items-center justify-between">
            <span>Role: <strong className="text-slate-800">{userRole.replace("_", " ")}</strong></span>
            {project.isEwsProject && <span className="text-[#0077b6] font-semibold">EWS Hydro</span>}
          </div>
        </div>
      </div>

      {/* Section 1: Contract & Scope */}
      {activeTab === "contract" && (
        <ContractScopeWorkspace
          project={project}
          userRole={userRole}
          onRefresh={refetch}
        />
      )}

      {/* Section 2: Execution & Monitoring (incorporating WBS Phases, Nodal Gate & CPM/PERT) */}
      {(activeTab === "execution" || activeTab === "phases" || activeTab === "nodal_review" || activeTab === "pert") && (
        <div className="space-y-4">
          {/* Secondary Sub-Navigation Pills */}
          <div className="flex flex-wrap items-center gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                setExecutionSubTab("workspace");
                setActiveTab("execution");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                executionSubTab === "workspace" && activeTab !== "phases" && activeTab !== "nodal_review" && activeTab !== "pert"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Execution Workspace
            </button>
            <button
              type="button"
              onClick={() => {
                setExecutionSubTab("phases");
                setActiveTab("phases");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                executionSubTab === "phases" || activeTab === "phases"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Phase Progress ({project.phases?.length || 0})
            </button>
            {(userRole === "CONTRACTOR" || userRole === "ADMIN" || userRole === "NODAL_OFFICER") && (
              <button
                type="button"
                onClick={() => {
                  setExecutionSubTab("nodal_review");
                  setActiveTab("nodal_review");
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  executionSubTab === "nodal_review" || activeTab === "nodal_review"
                    ? "bg-[#0077b6] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Nodal WBS Gate
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setExecutionSubTab("pert");
                setActiveTab("pert");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                executionSubTab === "pert" || activeTab === "pert"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              CPM / PERT Network
            </button>
          </div>

          {(executionSubTab === "workspace" && activeTab !== "phases" && activeTab !== "nodal_review" && activeTab !== "pert") && (
            <ExecutionMonitoringWorkspace
              project={project}
              userRole={userRole}
              onRefresh={refetch}
            />
          )}

          {(executionSubTab === "phases" || activeTab === "phases") && (
            <PhaseTimeline
              projectId={project.id}
              phases={project.phases || []}
              userRole={userRole}
              userName={userName}
              workType={project.workType}
              contractValue={project.contractValue || 0}
              isBaselineLocked={Boolean(project.baselineLocked)}
              canManagePhases={canManagePhases}
              onRefresh={refetch}
            />
          )}

          {(executionSubTab === "nodal_review" || activeTab === "nodal_review") && (
            <NodalWbsReviewCard
              project={project}
              userRole={userRole}
              onSuccess={refetch}
              onViewCpm={() => {
                setExecutionSubTab("pert");
                setActiveTab("pert");
              }}
            />
          )}

          {(executionSubTab === "pert" || activeTab === "pert") && (
            <PertChart
              nodes={project.pertNodes || []}
              projectId={project.id}
              userRole={userRole}
              isBaselineLocked={Boolean(project.baselineLocked)}
              additionalEotDays={additionalEotDays}
              totalLdAmount={totalLdAmount}
              onRefresh={refetch}
            />
          )}
        </div>
      )}

      {/* Section 3: Contract Administration (incorporating Delays, EOTs, LD & Variations) */}
      {(activeTab === "contract_admin" || activeTab === "delay") && (
        <div className="space-y-4">
          {(userRole === "ADMIN" || userRole === "NODAL_OFFICER") && (
            <div className="flex items-center gap-2 pb-1">
              <button
                type="button"
                onClick={() => {
                  setContractAdminSubTab("admin");
                  setActiveTab("contract_admin");
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  contractAdminSubTab === "admin" && activeTab !== "delay"
                    ? "bg-[#0077b6] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Administration Workspace
              </button>
              <button
                type="button"
                onClick={() => {
                  setContractAdminSubTab("delay");
                  setActiveTab("delay");
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  contractAdminSubTab === "delay" || activeTab === "delay"
                    ? "bg-[#0077b6] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Delay & LD Analytics
              </button>
            </div>
          )}

          {(contractAdminSubTab === "admin" && activeTab !== "delay") ? (
            <ContractAdministrationWorkspace
              project={project}
              userRole={userRole}
              onRefresh={refetch}
            />
          ) : (
            <DelayAnalyticsPanel
              projectId={project.id}
              initialPhases={project.phases}
              contractValue={project.contractValue}
              userRole={userRole}
              onSuccess={() => refetch()}
            />
          )}
        </div>
      )}

      {/* Section 4: Bill Management & Payments */}
      {activeTab === "payments" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {project.payments?.length === 0 ? (
            <div className="col-span-2 p-8 text-center bg-white border border-[#e3e8ee] rounded-xl text-xs text-[#64748d]">
              No payment milestones created for this project yet.
            </div>
          ) : (
            project.payments?.map((payment) => (
              <PaymentEligibilityCard key={payment.id} payment={payment} canRelease={canRelease} />
            ))
          )}
        </div>
      )}

      {/* Section 5: Completion & Closeout */}
      {activeTab === "completion" && (
        <CompletionWorkspace
          project={project}
          userRole={userRole}
          onRefresh={refetch}
        />
      )}

      {/* Section 6: Documents & Communications (incorporating Letters, Chat & Role Actions) */}
      {(activeTab === "documents_comm" || activeTab === "documents" || activeTab === "communications" || activeTab === "actions") && (
        <div className="space-y-4">
          {/* Secondary Sub-Navigation Pills */}
          <div className="flex flex-wrap items-center gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                setDocumentsSubTab("documents");
                setActiveTab("documents_comm");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                (documentsSubTab === "documents" && activeTab !== "communications" && activeTab !== "actions") || activeTab === "documents"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Official Documents ({project.documents?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setDocumentsSubTab("communications");
                setActiveTab("communications");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                documentsSubTab === "communications" || activeTab === "communications"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Communications & Logs ({project.communications?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setDocumentsSubTab("actions");
                setActiveTab("actions");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                documentsSubTab === "actions" || activeTab === "actions"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Role Actions & Approvals
            </button>
          </div>

          {((documentsSubTab === "documents" && activeTab !== "communications" && activeTab !== "actions") || activeTab === "documents") && (
            <DocumentVersionTable documents={project.documents || []} userRole={userRole} userId={userId} onRefresh={refetch} />
          )}

          {(documentsSubTab === "communications" || activeTab === "communications") && (
            <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#0077b6]" />
                    Official Project Communication & Audit Logs ({project.communications?.length || 0})
                  </h3>
                  <p className="text-xs text-[#64748d]">
                    Complete audit trail of all correspondence, contractual remarks, and WBS decision history for this project.
                  </p>
                </div>
              </div>

              {!project.communications || project.communications.length === 0 ? (
                <div className="p-12 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-xl border border-dashed border-[#e3e8ee]">
                  No official correspondence or audit remarks logged yet for this project.
                </div>
              ) : (
                <div className="space-y-3">
                  {project.communications.map((c: any) => {
                    const role = c.sender?.role || "SYSTEM";
                    const isAgreementLog = c.subject?.includes("[WBS Agreement]") || c.subject?.includes("Agreement");

                    return (
                      <div key={c.id} className="p-4 border border-[#e3e8ee] rounded-xl bg-[#f8fafc] space-y-2 shadow-2xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-[#0d253d]">{c.subject}</span>
                            {isAgreementLog ? (
                              <span className="text-[9px] font-extrabold bg-blue-100 text-blue-900 border border-blue-200 px-2 py-0.5 rounded-full uppercase">
                                WBS Agreement Log
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold bg-slate-100 text-slate-700 border border-slate-300 px-2 py-0.5 rounded-full uppercase">
                                Contract Remark
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-[#64748d] font-mono">
                            {c.createdAt ? format(new Date(c.createdAt), "MMM dd, yyyy 'at' hh:mm a") : "N/A"}
                          </span>
                        </div>

                        <p className="text-xs text-[#1e293b] font-sans leading-relaxed bg-white p-3 rounded-lg border border-slate-200 whitespace-pre-wrap">
                          {c.message}
                        </p>

                        <div className="text-[10px] text-[#64748d] flex items-center justify-between pt-1">
                          <span>Sender: <strong className="text-[#0d253d]">{c.sender?.name || role}</strong> ({role})</span>
                          <span className="font-mono">Ref ID: {c.id.slice(0, 8)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(documentsSubTab === "actions" || activeTab === "actions") && (
            <div className="space-y-6">
              {/* Contractor Specific Actions */}
              {userRole === "CONTRACTOR" && canPropose && !project.baselineLocked && (
                <WbsProposalForm projectId={project.id} phases={project.phases || []} onSuccess={refetch} />
              )}

              {userRole === "CONTRACTOR" && canUpdateProgress && (
                <ProgressUpdateModal
                  projectId={project.id}
                  phases={project.phases || []}
                  userRole={userRole}
                  isBaselineLocked={Boolean(project.baselineLocked)}
                  onSuccess={refetch}
                />
              )}

              {/* Site Engineer Specific Actions */}
              {userRole === "SITE_ENGINEER" && canVerifySite && (
                <SiteInspectionModal
                  projectId={project.id}
                  phases={project.phases || []}
                  milestones={(project.phases || []).flatMap((p) => p.milestones || [])}
                  isBaselineLocked={Boolean(project.baselineLocked)}
                  onSuccess={refetch}
                />
              )}

              {/* Nodal Officer & System Admin Specific Review & Approval Panel */}
              {(userRole === "NODAL_OFFICER" || userRole === "ADMIN") && (
                <NodalAdminApprovalPanel
                  projectId={project.id}
                  phases={project.phases || []}
                  contractValue={project.contractValue || 0}
                  userRole={userRole}
                  isBaselineLocked={Boolean(project.baselineLocked)}
                  onSuccess={refetch}
                />
              )}

              {/* Finance Officer Actions */}
              {userRole === "FINANCE_OFFICER" && canRelease && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {project.payments?.map((p) => (
                    <PaymentEligibilityCard key={p.id} payment={p} canRelease={true} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Floating Chat Overlay — always visible regardless of active tab */}
      <ChatBubbleButton
        onClick={() => { setChatOpen((o) => !o); setUnreadCount(0); }}
        unreadCount={unreadCount}
        isOpen={chatOpen}
      />

      {chatOpen && (
        <ProjectChatPanel
          projectId={project.id}
          currentUserId={userId || `demo-${userRole}`}
          currentUserName={userName}
          currentUserRole={userRole}
          onClose={() => setChatOpen(false)}
          onUnreadChange={(n) => setUnreadCount((prev) => prev + n)}
        />
      )}
    </div>
  );
}
