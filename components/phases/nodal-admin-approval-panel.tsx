"use client";

import { useState } from "react";
import { PhaseDTO, MilestoneDTO } from "@/types";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserCheck,
  Clock,
  Loader2,
  MessageSquare,
  ShieldAlert,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Layers,
} from "lucide-react";
import { format } from "date-fns";

interface NodalAdminApprovalPanelProps {
  projectId: string;
  phases: PhaseDTO[];
  contractValue?: number;
  userRole?: string;
  isBaselineLocked?: boolean;
  onSuccess?: () => void;
}

export function NodalAdminApprovalPanel({
  projectId,
  phases,
  contractValue = 0,
  userRole = "NODAL_OFFICER",
  isBaselineLocked = false,
  onSuccess,
}: NodalAdminApprovalPanelProps) {
  const [loadingAction, setLoadingAction] = useState<{ id: string; type: "APPROVE" | "REJECT" } | null>(null);
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Expanded cards state for phase hierarchy
  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    phases.forEach((p) => {
      initial[p.id] = true; // Default expanded
    });
    return initial;
  });

  const toggleExpand = (phaseId: string) => {
    setExpandedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  const isAuthorized = userRole === "NODAL_OFFICER" || userRole === "ADMIN";

  if (!isAuthorized) {
    return (
      <div className="bg-amber-50 border border-amber-200 p-6 rounded-2xl text-xs text-amber-900 flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
        <span>Only Nodal Officers and System Administrators have permission to access the Execution Review & Approval Panel.</span>
      </div>
    );
  }

  const handleApproveSubStage = async (milestoneId: string) => {
    if (!isBaselineLocked) {
      alert(
        "🔒 Baseline Schedule Not Locked!\n\nSub-stage approvals are disabled because the project baseline schedule has not yet been agreed and locked by both parties."
      );
      return;
    }
    setLoadingAction({ id: milestoneId, type: "APPROVE" });
    setSuccessMsg(null);
    setErrorMsg(null);

    const note = remarks[milestoneId] || "";

    try {
      const res = await fetch(`/api/projects/${projectId}/milestones/${milestoneId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "APPROVED",
          siteEngRemarks: note ? `[Approved by ${userRole}]: ${note}` : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to approve sub-stage step");

      setSuccessMsg("✅ Sub-stage step approved successfully!");
      setRemarks({ ...remarks, [milestoneId]: "" });
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to approve sub-stage step");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleRejectSubStage = async (milestoneId: string) => {
    if (!isBaselineLocked) {
      alert(
        "🔒 Baseline Schedule Not Locked!\n\nExecution disapprovals or revisions are disabled because the project baseline schedule has not yet been agreed and locked."
      );
      return;
    }
    const note = remarks[milestoneId];
    if (!note || !note.trim()) {
      alert("Please enter disapproval remarks or revision details for contractor.");
      return;
    }

    setLoadingAction({ id: milestoneId, type: "REJECT" });
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/projects/${projectId}/milestones/${milestoneId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "REJECTED",
          siteEngRemarks: `[Disapproved by ${userRole}]: ${note.trim()}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to disapprove sub-stage step");

      setSuccessMsg("⚠️ Sub-stage step disapproved. Contractor notified with remarks.");
      setRemarks({ ...remarks, [milestoneId]: "" });
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to send disapproval request");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleApprovePhase = async (phaseId: string) => {
    if (!isBaselineLocked) {
      alert(
        "🔒 Baseline Schedule Not Locked!\n\nMain phase approvals are disabled because the project baseline schedule has not yet been agreed and locked."
      );
      return;
    }
    setLoadingAction({ id: phaseId, type: "APPROVE" });
    setSuccessMsg(null);
    setErrorMsg(null);

    const note = remarks[phaseId] || "";

    try {
      const res = await fetch(`/api/projects/${projectId}/phases/${phaseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "APPROVED",
          gateApproved: true,
          remarks: note ? `[Approved by ${userRole}]: ${note}` : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to approve phase");

      setSuccessMsg("✅ Main Phase approved and Mandatory Gate released!");
      setRemarks({ ...remarks, [phaseId]: "" });
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to approve phase");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleRejectPhase = async (phaseId: string) => {
    if (!isBaselineLocked) {
      alert(
        "🔒 Baseline Schedule Not Locked!\n\nPhase disapprovals are disabled because the project baseline schedule has not yet been agreed and locked."
      );
      return;
    }
    const note = remarks[phaseId];
    if (!note || !note.trim()) {
      alert("Please enter disapproval remarks or revision details for contractor.");
      return;
    }

    setLoadingAction({ id: phaseId, type: "REJECT" });
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/projects/${projectId}/phases/${phaseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "REJECTED",
          remarks: `[Disapproved by ${userRole}]: ${note.trim()}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to disapprove phase");

      setSuccessMsg("⚠️ Phase disapproved. Contractor notified with remarks.");
      setRemarks({ ...remarks, [phaseId]: "" });
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to send phase disapproval");
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#e3e8ee] pb-4">
        <div>
          <span className="text-[10px] text-[#047857] uppercase font-bold tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#047857]" />
            Nodal Officer & System Admin Execution Sign-Off Gate
          </span>
          <h3 className="text-base font-bold text-[#0d253d]">Unified Work Review, Inspection & Approval Panel</h3>
          <p className="text-xs text-[#64748d]">
            Review contractor phase execution and granular sub-stage steps in one unified place. Check Site Engineer inspection status and issue individual approvals or disapprovals.
          </p>
        </div>
      </div>

      {!isBaselineLocked && (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-3 shadow-2xs">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-amber-950">🔒 Baseline Schedule Pending Agreement & Lock</h4>
            <p className="text-amber-800 leading-relaxed">
              Execution review and approvals are disabled because the project baseline schedule has not yet been mutually agreed and locked. Please review and lock the baseline schedule under the <strong>WBS Agreement Gate / Nodal Review</strong> tab before approving execution works.
            </p>
          </div>
        </div>
      )}

      {/* Feedback Banner Messages */}
      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-semibold flex items-center gap-2 shadow-2xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* UNIFIED PHASES & SUB-STAGES HIERARCHY */}
      {phases.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#64748d] italic bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
          No phases created for this project yet.
        </div>
      ) : (
        <div className="space-y-6">
          {phases.map((phase) => {
            const isApproved = phase.status === "APPROVED";
            const isRejected = phase.status === "REJECTED" || phase.status === "PENDING_REVISION";
            const isCompleted = phase.status === "COMPLETED" || phase.status === "SUBMITTED";
            const isExpanded = expandedPhases[phase.id] !== false;

            const milestones = phase.milestones || [];
            const completedCount = milestones.filter(
              (m) => m.status === "COMPLETED" || m.status === "APPROVED"
            ).length;

            const isBusy = loadingAction?.id === phase.id;
            const isApproving = isBusy && loadingAction?.type === "APPROVE";
            const isRejecting = isBusy && loadingAction?.type === "REJECT";

            const hasPhaseDefect = Boolean(phase.remarks?.includes("DEFECT FOUND"));
            const isPhaseSiteVerified = milestones.length > 0
              ? milestones.every((m) => m.verifiedBySiteEng || m.status === "APPROVED")
              : Boolean(phase.remarks?.includes("PASSED"));

            return (
              <div
                key={phase.id}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isApproved
                    ? "bg-emerald-50/30 border-emerald-200"
                    : isRejected
                    ? "bg-rose-50/30 border-rose-300"
                    : isCompleted
                    ? "bg-blue-50/30 border-blue-200"
                    : "bg-white border-[#e3e8ee] shadow-2xs"
                }`}
              >
                {/* Phase Header Bar */}
                <div
                  onClick={() => toggleExpand(phase.id)}
                  className="p-4 bg-[#f8fafc] border-b border-[#e2e8f0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <button type="button" className="text-slate-500 hover:text-slate-800">
                      {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                    </button>
                    <span className="w-7 h-7 rounded-xl bg-[#06281e] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      #{phase.sequenceOrder}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-[#0d253d]">{phase.title}</h4>
                        {phase.isGatePhase && (
                          <span className="text-[9px] bg-amber-100 text-amber-900 font-extrabold px-2 py-0.5 rounded border border-amber-300">
                            MANDATORY GATE
                          </span>
                        )}
                        {phase.gateApproved && (
                          <span className="text-[9px] bg-emerald-100 text-emerald-900 font-extrabold px-2 py-0.5 rounded border border-emerald-300">
                            GATE RELEASED
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#64748d] font-mono mt-0.5">
                        Planned: {phase.plannedStart ? format(new Date(phase.plannedStart), "MMM dd, yyyy") : "N/A"} →{" "}
                        {phase.plannedEnd ? format(new Date(phase.plannedEnd), "MMM dd, yyyy") : "N/A"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Sub-stages summary */}
                    <div className="text-right shrink-0">
                      <span className="text-[9px] text-[#64748d] uppercase font-bold block">Sub-Stages Rollup</span>
                      <span className="text-xs font-mono font-bold text-[#0d253d]">
                        {milestones.length > 0 ? `${completedCount}/${milestones.length}` : "Standalone"}
                      </span>
                    </div>

                    {/* Site Verification Badge */}
                    {hasPhaseDefect ? (
                      <span className="text-[10px] font-extrabold bg-rose-100 text-rose-900 border border-rose-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                        DEFECT FOUND
                      </span>
                    ) : isPhaseSiteVerified ? (
                      <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <UserCheck className="w-3 h-3 text-emerald-600" />
                        Verified on Site
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <Clock className="w-3 h-3 text-amber-700" />
                        Pending Site Check
                      </span>
                    )}

                    {/* Phase Status Badge */}
                    <span
                      className={`text-[10px] font-extrabold px-3 py-0.5 rounded-full uppercase border ${
                        isApproved
                          ? "bg-emerald-600 text-white border-emerald-700"
                          : isRejected
                          ? "bg-rose-600 text-white border-rose-700"
                          : isCompleted
                          ? "bg-blue-600 text-white border-blue-700"
                          : "bg-slate-200 text-slate-700 border-slate-300"
                      }`}
                    >
                      {isCompleted
                        ? "COMPLETED (Awaiting Approval)"
                        : isRejected
                        ? "DISAPPROVED / REVISION REQUESTED"
                        : phase.status}
                    </span>
                  </div>
                </div>

                {/* Phase Body */}
                {isExpanded && (
                  <div className="p-5 space-y-6">
                    {/* Per-Phase Liquidated Damages (LD) Policy Banner */}
                    {(() => {
                      const phaseLdRecord = (phase.delayAnalytics || []).find(
                        (r: any) => (r.ldPercentage || 0) > 0 || (r.ldAmount || 0) > 0
                      );

                      const ldRatePct = phaseLdRecord?.ldPercentage ?? phase.customLdPercentage ?? 0;
                      const basisStr = (phaseLdRecord?.ldCalculationBasis || phase.ldCalculationBasis) === "PHASE_VALUE" ? "Phase Value" : "Total Contract Value";
                      const baseAmount = (phaseLdRecord?.ldCalculationBasis || phase.ldCalculationBasis) === "PHASE_VALUE" && (phaseLdRecord?.phaseValue || phase.phaseValue)
                        ? (phaseLdRecord?.phaseValue || phase.phaseValue || 0)
                        : (contractValue || 0);

                      const perWeekRate = baseAmount > 0 && ldRatePct > 0 ? (baseAmount * ldRatePct) / 100 : 0;

                      const plannedEndMs = phase.plannedEnd ? new Date(phase.plannedEnd).getTime() : 0;
                      const actualOrToday = phase.actualEnd ? new Date(phase.actualEnd).getTime() : new Date().getTime();
                      const delayDays = plannedEndMs && actualOrToday > plannedEndMs ? Math.ceil((actualOrToday - plannedEndMs) / (1000 * 60 * 60 * 24)) : 0;
                      const delayWeeks = Math.ceil(delayDays / 7);

                      const phaseImposedLd = phaseLdRecord?.ldAmount && phaseLdRecord.ldAmount > 0
                        ? phaseLdRecord.ldAmount
                        : delayWeeks * perWeekRate;

                      if (ldRatePct === 0 && !phaseLdRecord) {
                        return (
                          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 flex items-center justify-between font-sans">
                            <div className="flex items-center gap-2">
                              <ShieldAlert className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span><strong className="text-slate-800">LD Rate Policy:</strong> Standard contractual schedule tracking.</span>
                            </div>
                            <span className="text-[10px] bg-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded font-mono">
                              No LD Imposed
                            </span>
                          </div>
                        );
                      }

                      return (
                        <div className="p-2.5 bg-amber-50/60 border border-amber-200 rounded-lg text-[11px] text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                            <div>
                              <span className="font-bold text-amber-900">Imposed LD Rate Policy:</span>{" "}
                              <span className="font-mono font-semibold">{ldRatePct}% / week ({basisStr}: ₹{baseAmount.toLocaleString("en-IN")})</span>
                              {perWeekRate > 0 && (
                                <span className="text-[10px] text-amber-800 ml-1.5 font-mono">
                                  (₹{perWeekRate.toLocaleString("en-IN")}/week penalty)
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            {delayDays > 0 && phaseImposedLd > 0 ? (
                              <span className="text-[10px] bg-rose-100 text-rose-900 font-extrabold px-2.5 py-0.5 rounded border border-rose-300 font-mono">
                                Delayed: {delayDays}d ({delayWeeks} wk{delayWeeks > 1 ? "s" : ""}) → Phase Imposed LD: ₹{phaseImposedLd.toLocaleString("en-IN")}
                              </span>
                            ) : (
                              <span className="text-[10px] bg-emerald-100 text-emerald-900 font-extrabold px-2.5 py-0.5 rounded border border-emerald-300 font-mono">
                                On Schedule (₹0 LD Imposed)
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Phase Disapproval / Approval Remarks Display */}
                    {phase.remarks && (
                      <div className="p-2.5 bg-white border border-[#e2e8f0] rounded-lg text-[11px] text-[#334155] flex items-start gap-2 font-mono">
                        <MessageSquare className="w-3.5 h-3.5 text-[#047857] shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-[#0d253d]">Phase Remarks:</strong> {phase.remarks}
                        </div>
                      </div>
                    )}

                    {/* SECTION A: INLINE SUB-STAGE STEPS IN PHASE */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <h5 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
                          <CheckSquare className="w-4 h-4 text-[#047857]" />
                          Sub-Stage Steps Review in Phase #{phase.sequenceOrder} ({milestones.length})
                        </h5>
                        <span className="text-[10px] text-[#64748d]">
                          Approve individual sub-stages or the complete phase below.
                        </span>
                      </div>

                      {milestones.length === 0 ? (
                        <div className="p-4 text-center text-xs text-[#64748d] bg-slate-50 rounded-xl border border-dashed border-slate-200">
                          No sub-stage steps created for this phase.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {milestones.map((milestone) => {
                            const isSubApproved = milestone.status === "APPROVED";
                            const isSubRejected = milestone.status === "REJECTED" || milestone.status === "PENDING_REVISION";
                            const isSubCompleted = milestone.status === "COMPLETED";
                            const hasDefect = milestone.verifiedBySiteEng === false && milestone.siteEngRemarks?.includes("DEFECT");
                            const isVerifiedBySite = Boolean(milestone.verifiedBySiteEng || milestone.status === "APPROVED");

                            const isSubBusy = loadingAction?.id === milestone.id;
                            const isSubApproving = isSubBusy && loadingAction?.type === "APPROVE";
                            const isSubRejecting = isSubBusy && loadingAction?.type === "REJECT";

                            return (
                              <div
                                key={milestone.id}
                                className={`p-4 rounded-xl border transition-all space-y-3 ${
                                  isSubApproved
                                    ? "bg-emerald-50/50 border-emerald-200"
                                    : isSubRejected
                                    ? "bg-rose-50/50 border-rose-300"
                                    : isSubCompleted
                                    ? "bg-blue-50/50 border-blue-200"
                                    : "bg-white border-slate-200 shadow-2xs"
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h6 className="text-xs font-bold text-[#0d253d]">{milestone.title}</h6>
                                      {milestone.plannedDate && (
                                        <span className="text-[10px] text-[#64748d] font-mono">
                                          Planned: {format(new Date(milestone.plannedDate), "MMM dd, yyyy")}
                                        </span>
                                      )}
                                    </div>
                                    {milestone.description && (
                                      <p className="text-[11px] text-[#64748d] mt-0.5">{milestone.description}</p>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    {/* Site Engineer Verification Status Badge */}
                                    {hasDefect ? (
                                      <span className="text-[10px] font-extrabold bg-rose-100 text-rose-900 border border-rose-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                                        DEFECT FOUND (Site Check Failed)
                                      </span>
                                    ) : isVerifiedBySite ? (
                                      <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                        <UserCheck className="w-3 h-3 text-emerald-600" />
                                        Verified on Site {milestone.siteEngVerifiedAt ? `(${format(new Date(milestone.siteEngVerifiedAt), "MMM dd")})` : ""}
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-amber-700" />
                                        Pending Site Eng Inspection
                                      </span>
                                    )}

                                    {/* Milestone Status Badge */}
                                    <span
                                      className={`text-[10px] font-extrabold px-3 py-0.5 rounded-full uppercase ${
                                        isSubApproved
                                          ? "bg-emerald-600 text-white"
                                          : isSubRejected
                                          ? "bg-rose-600 text-white"
                                          : isSubCompleted
                                          ? "bg-amber-500 text-white"
                                          : "bg-slate-200 text-slate-700"
                                      }`}
                                    >
                                      {isSubCompleted
                                        ? "COMPLETED (Awaiting Approval)"
                                        : isSubRejected
                                        ? "DISAPPROVED / REVISION REQUESTED"
                                        : milestone.status}
                                    </span>
                                  </div>
                                </div>

                                {/* Remarks Display */}
                                {milestone.siteEngRemarks && (
                                  <div className="p-2.5 bg-white border border-[#e2e8f0] rounded-lg text-[11px] text-[#334155] flex items-start gap-2 font-mono">
                                    <MessageSquare className="w-3.5 h-3.5 text-[#047857] shrink-0 mt-0.5" />
                                    <div>
                                      <strong className="text-[#0d253d]">Inspection & Review Remarks:</strong> {milestone.siteEngRemarks}
                                    </div>
                                  </div>
                                )}

                                {/* Nodal Officer / Admin Sub-Stage Actions */}
                                {!isSubApproved && (
                                  <div className="space-y-3 pt-1">
                                    <input
                                      type="text"
                                      disabled={isSubBusy || !isBaselineLocked}
                                      placeholder={
                                        !isBaselineLocked
                                          ? "Approvals disabled until project baseline is locked..."
                                          : "Add approval remarks or disapproval reason for contractor..."
                                      }
                                      value={remarks[milestone.id] || ""}
                                      onChange={(e) => setRemarks({ ...remarks, [milestone.id]: e.target.value })}
                                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d] disabled:opacity-60 disabled:cursor-not-allowed"
                                    />

                                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                                      <button
                                        onClick={() => handleRejectSubStage(milestone.id)}
                                        disabled={isSubBusy || !isBaselineLocked}
                                        title={
                                          !isBaselineLocked
                                            ? "Baseline schedule must be agreed and locked before requesting revision"
                                            : undefined
                                        }
                                        className="bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold px-4 py-1.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        {isSubRejecting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" /> : <XCircle className="w-3.5 h-3.5 text-rose-600" />}
                                        Disapprove / Request Revision
                                      </button>

                                      <button
                                        onClick={() => handleApproveSubStage(milestone.id)}
                                        disabled={isSubBusy || !isBaselineLocked}
                                        title={
                                          !isBaselineLocked
                                            ? "Baseline schedule must be agreed and locked before approving works"
                                            : undefined
                                        }
                                        className="bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold px-5 py-1.5 rounded-full transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        {isSubApproving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                                        Approve Sub-Stage Step
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* SECTION B: MAIN PHASE LEVEL APPROVAL ACTIONS */}
                    {!isApproved && (
                      <div className="p-4 bg-[#f8fafc] border border-slate-200 rounded-xl space-y-3">
                        <h5 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-[#047857]" />
                          Sign-Off & Approve Main Phase #{phase.sequenceOrder}
                        </h5>

                        <div className="space-y-3">
                          <input
                            type="text"
                            disabled={isBusy || !isBaselineLocked}
                            placeholder={
                              !isBaselineLocked
                                ? "Phase approvals disabled until project baseline is locked..."
                                : "Enter overall phase approval remarks or disapproval reason for contractor..."
                            }
                            value={remarks[phase.id] || ""}
                            onChange={(e) => setRemarks({ ...remarks, [phase.id]: e.target.value })}
                            className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] disabled:opacity-60 disabled:cursor-not-allowed"
                          />

                          <div className="flex flex-wrap items-center justify-end gap-3">
                            <button
                              onClick={() => handleRejectPhase(phase.id)}
                              disabled={isBusy || !isBaselineLocked}
                              title={
                                !isBaselineLocked
                                  ? "Baseline schedule must be agreed and locked before requesting revision"
                                  : undefined
                              }
                              className="bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold px-4 py-2 rounded-full transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isRejecting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" /> : <XCircle className="w-3.5 h-3.5 text-rose-600" />}
                              Disapprove / Request Revision Phase
                            </button>

                            <button
                              onClick={() => handleApprovePhase(phase.id)}
                              disabled={isBusy || !isBaselineLocked}
                              title={
                                !isBaselineLocked
                                  ? "Baseline schedule must be agreed and locked before approving works"
                                  : "Approve Phase Execution & Release Mandatory Gate"
                              }
                              className="bg-[#047857] text-white hover:bg-[#065f46] cursor-pointer text-xs font-bold px-6 py-2 rounded-full transition-all shadow-xs flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isApproving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                              Approve Main Phase & Release Gate
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
