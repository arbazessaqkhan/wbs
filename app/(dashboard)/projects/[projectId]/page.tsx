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
    "pert" | "gantt" | "nodal_review" | "phases" | "payments" | "documents" | "delay" | "actions" | "communications"
  >("phases");
  const [userRole, setUserRole] = useState("NODAL_OFFICER");
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const [userName, setUserName] = useState("User");
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unlockingBaseline, setUnlockingBaseline] = useState(false);

  useEffect(() => {
    const cookies = document.cookie.split(";").reduce((acc: any, cookie) => {
      const [key, val] = cookie.trim().split("=");
      if (key && val) acc[key] = decodeURIComponent(val);
      return acc;
    }, {});
    
    const activeRole = cookies.demo_role || (session?.user as any)?.role || "NODAL_OFFICER";
    const activeUserId = cookies.demo_user_id || (cookies.demo_role ? `demo-${cookies.demo_role}` : session?.user?.id);
    const activeName = cookies.demo_name || session?.user?.name || "User";

    setUserRole(activeRole);
    setUserId(activeUserId);
    setUserName(activeName);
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

  return (
    <div className="space-y-8 pb-28">
      {/* Header Banner */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-xl font-bold text-[#0d253d]">{project.title}</h1>
            <PhaseStatusBadge status={project.status} />
            {project.isEwsProject && (
              <span className="text-[10px] uppercase font-extrabold bg-emerald-700 text-white px-2.5 py-0.5 rounded-full tracking-wider">
                EWS Hydro Project
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748d]">
            Code: <span className="font-mono text-[#0d253d] font-semibold">{project.code}</span> · LOA:{" "}
            <span className="font-medium text-[#0d253d]">{project.loaNumber}</span> · Contractor:{" "}
            <span className="font-medium text-[#0d253d]">{project.contractorName}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {canLock && (
            <Link
              href={`/projects/${project.id}/edit`}
              className="bg-[#f6f9fc] hover:bg-[#edf2f7] border border-[#a8c3de] text-[#0d253d] text-xs font-semibold px-4 py-2 rounded-full transition-all shadow-xs flex items-center gap-1.5"
              title="Edit Project Configuration & Assignments"
            >
              <Edit3 className="w-3.5 h-3.5 text-emerald-700" />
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
              className={`text-xs font-semibold px-5 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-2 ${
                bothPartiesAgreed
                  ? "bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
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
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 px-4 py-2 rounded-full border border-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Baseline Locked ({format(new Date(project.baselineLockedAt!), "MMM dd, yyyy")})
              </div>
              {canLock && (
                <button
                  onClick={handleUnlockBaseline}
                  disabled={unlockingBaseline}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Unlock Baseline to allow adding, editing, or removing phases"
                >
                  {unlockingBaseline ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{unlockingBaseline ? "Unlocking..." : "Unlock Baseline"}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Contract & Financial Overview Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-[#ffffff] border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">Total Contract Value</span>
          <p className="text-lg font-bold font-tabular text-[#0d253d] mt-0.5">
            ₹{project.contractValue.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="bg-[#ffffff] border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">Max LD Percentage Cap</span>
          <p className="text-lg font-bold font-tabular text-[#ea2261] mt-0.5">{project.maxLdPercentage}%</p>
        </div>
        <div className="bg-[#ffffff] border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">Total Phases Tracked</span>
          <p className="text-lg font-bold font-tabular text-emerald-700 mt-0.5">{project.phases?.length || 0}</p>
        </div>
        <div className="bg-[#ffffff] border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">Total Stages Tracked</span>
          <p className="text-lg font-bold font-tabular text-emerald-600 mt-0.5">{totalStagesCount}</p>
        </div>
        <div className="bg-[#ffffff] border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">Active Role Portal Mode</span>
          <p className="text-sm font-bold text-emerald-700 mt-0.5">{userRole.replace("_", " ")}</p>
        </div>
      </div>

      {/* Project Specific Field Implementation Status Bar */}
      {project.isEwsProject && (
        <div className="bg-[#06281e] text-white p-4 rounded-2xl shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold tracking-wide">{project.title} Field Implementation Status</h3>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#e3e8ee] gap-6 overflow-x-auto">
        {[
          { id: "phases", label: "Phase Progress", icon: Activity, roles: ["ALL"] },
          { id: "nodal_review", label: "Nodal WBS Agreement Gate", icon: CheckSquare, roles: ["CONTRACTOR", "ADMIN", "NODAL_OFFICER"] },
          { id: "pert", label: "CPM Network Analysis", icon: Activity, roles: ["ALL"] },
          { id: "documents", label: "Official Documents & Letters", icon: FileText, roles: ["ALL"] },
          { id: "payments", label: "Payments", icon: IndianRupee, roles: ["ALL"] },
          { id: "delay", label: "LD & Time Extension", icon: AlertTriangle, roles: ["ADMIN", "NODAL_OFFICER"] },
          { id: "communications", label: "Logs & Communications", icon: MessageSquare, roles: ["ALL"] },
          { id: "actions", label: "Role Actions & Approvals", icon: Play, roles: ["CONTRACTOR", "SITE_ENGINEER", "FINANCE_OFFICER", "NODAL_OFFICER", "ADMIN"] },
        ]
          .filter((tab) => tab.roles.includes("ALL") || tab.roles.includes(userRole))
          .map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`pb-3 text-xs font-medium flex items-center gap-2 border-b-2 transition-all shrink-0 ${
                  isActive
                    ? "border-emerald-700 text-emerald-800 font-semibold"
                    : "border-transparent text-[#64748d] hover:text-[#0d253d]"
                }`}
              >
                <Icon className="w-4 h-4" /> {tab.label}
              </button>
            );
          })}
      </div>

      {/* Tab Contents */}
      {activeTab === "phases" && (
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

      {activeTab === "nodal_review" && (
        <NodalWbsReviewCard
          project={project}
          userRole={userRole}
          onSuccess={refetch}
          onViewCpm={() => setActiveTab("pert")}
        />
      )}

      {activeTab === "pert" && (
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

      {activeTab === "documents" && (
        <DocumentVersionTable documents={project.documents || []} userRole={userRole} userId={userId} onRefresh={refetch} />
      )}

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

      {activeTab === "delay" && (userRole === "ADMIN" || userRole === "NODAL_OFFICER") && (
        <DelayAnalyticsPanel
          projectId={project.id}
          initialPhases={project.phases}
          contractValue={project.contractValue}
          userRole={userRole}
          onSuccess={() => refetch()}
        />
      )}

      {activeTab === "communications" && (
        <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-700" />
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

      {activeTab === "actions" && (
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
