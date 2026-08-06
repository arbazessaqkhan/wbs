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
} from "lucide-react";
import { format } from "date-fns";

interface NodalAdminApprovalPanelProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  onSuccess?: () => void;
}

export function NodalAdminApprovalPanel({
  projectId,
  phases,
  userRole = "NODAL_OFFICER",
  onSuccess,
}: NodalAdminApprovalPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<"PHASES" | "SUB_STAGES">("SUB_STAGES");
  const [loadingAction, setLoadingAction] = useState<{ id: string; type: "APPROVE" | "REJECT" } | null>(null);
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAuthorized = userRole === "NODAL_OFFICER" || userRole === "ADMIN";

  if (!isAuthorized) {
    return (
      <div className="bg-amber-50 border border-amber-200 p-6 rounded-2xl text-xs text-amber-900 flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
        <span>Only Nodal Officers and System Administrators have permission to access the Execution Review & Approval Panel.</span>
      </div>
    );
  }

  // All sub-stage steps flattened across phases
  const allSubStages: Array<{ phase: PhaseDTO; milestone: MilestoneDTO }> = phases.flatMap((p) =>
    (p.milestones || []).map((m) => ({ phase: p, milestone: m }))
  );

  const handleApproveSubStage = async (milestoneId: string) => {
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
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to approve sub-stage step");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleRejectSubStage = async (milestoneId: string) => {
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
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to send disapproval request");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleApprovePhase = async (phaseId: string) => {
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
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to approve phase");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleRejectPhase = async (phaseId: string) => {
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
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to send phase disapproval");
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#e3e8ee] pb-4">
        <div>
          <span className="text-[10px] text-[#533afd] uppercase font-bold tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#533afd]" />
            Nodal Officer & System Admin Execution Sign-Off Gate
          </span>
          <h3 className="text-sm font-bold text-[#0d253d]">Contractor Work Review, Inspection & Approval Panel</h3>
          <p className="text-xs text-[#64748d]">
            Review contractor phase execution and granular sub-stage steps. Check Site Engineer inspection status and issue individual approvals or disapprovals.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-[#f6f9fc] border border-[#e3e8ee] p-1 rounded-xl">
          <button
            onClick={() => setActiveSubTab("SUB_STAGES")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeSubTab === "SUB_STAGES"
                ? "bg-[#533afd] text-white shadow-2xs"
                : "text-[#64748d] hover:text-[#0d253d]"
            }`}
          >
            Sub-Stage Steps ({allSubStages.length})
          </button>
          <button
            onClick={() => setActiveSubTab("PHASES")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeSubTab === "PHASES"
                ? "bg-[#533afd] text-white shadow-2xs"
                : "text-[#64748d] hover:text-[#0d253d]"
            }`}
          >
            Main Phases ({phases.length})
          </button>
        </div>
      </div>

      {/* Status Messages */}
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

      {/* SUB-TAB 1: GRANULAR SUB-STAGE STEPS */}
      {activeSubTab === "SUB_STAGES" && (
        <div className="space-y-4">
          {allSubStages.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748d] italic bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
              No granular sub-stage steps created for this project yet.
            </div>
          ) : (
            allSubStages.map(({ phase, milestone }) => {
              const isApproved = milestone.status === "APPROVED";
              const isRejected = milestone.status === "REJECTED" || milestone.status === "PENDING_REVISION";
              const isCompleted = milestone.status === "COMPLETED";
              const isVerifiedBySite = Boolean(milestone.verifiedBySiteEng);

              const isBusy = loadingAction?.id === milestone.id;
              const isApproving = isBusy && loadingAction?.type === "APPROVE";
              const isRejecting = isBusy && loadingAction?.type === "REJECT";

              return (
                <div
                  key={milestone.id}
                  className={`p-4 rounded-xl border transition-all space-y-3 ${
                    isApproved
                      ? "bg-emerald-50/40 border-emerald-200"
                      : isRejected
                      ? "bg-rose-50/40 border-rose-200"
                      : isCompleted
                      ? "bg-blue-50/40 border-blue-200"
                      : "bg-[#f8fafc] border-[#e2e8f0]"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e2e8f0] pb-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] bg-[#1c1e54] text-white font-mono font-bold px-2 py-0.5 rounded">
                          Phase #{phase.sequenceOrder}: {phase.title}
                        </span>
                        <h4 className="text-xs font-bold text-[#0d253d]">{milestone.title}</h4>
                      </div>
                      {milestone.description && (
                        <p className="text-[11px] text-[#64748d] mt-1">{milestone.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Site Engineer Verification Status Badge */}
                      {isVerifiedBySite ? (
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
                          isApproved
                            ? "bg-emerald-600 text-white"
                            : isRejected
                            ? "bg-rose-600 text-white"
                            : isCompleted
                            ? "bg-amber-500 text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {isCompleted
                          ? "COMPLETED (Awaiting Approval)"
                          : isRejected
                          ? "DISAPPROVED / REVISION REQUESTED"
                          : milestone.status}
                      </span>
                    </div>
                  </div>

                  {/* Site Engineer or Nodal Remarks Display */}
                  {milestone.siteEngRemarks && (
                    <div className="p-2.5 bg-white border border-[#e2e8f0] rounded-lg text-[11px] text-[#334155] flex items-start gap-2 font-mono">
                      <MessageSquare className="w-3.5 h-3.5 text-[#533afd] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[#0d253d]">Inspection & Review Remarks:</strong> {milestone.siteEngRemarks}
                      </div>
                    </div>
                  )}

                  {/* Nodal Officer / Admin Review Actions & Remarks Input */}
                  {!isApproved && (
                    <div className="space-y-3 pt-1">
                      <input
                        type="text"
                        placeholder="Add approval remarks or disapproval reason for contractor..."
                        value={remarks[milestone.id] || ""}
                        onChange={(e) => setRemarks({ ...remarks, [milestone.id]: e.target.value })}
                        className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
                      />

                      <div className="flex flex-wrap items-center justify-end gap-2.5">
                        <button
                          onClick={() => handleRejectSubStage(milestone.id)}
                          disabled={isBusy}
                          className="bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold px-4 py-1.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isRejecting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" /> : <XCircle className="w-3.5 h-3.5 text-rose-600" />}
                          Disapprove / Request Revision
                        </button>

                        <button
                          onClick={() => handleApproveSubStage(milestone.id)}
                          disabled={isBusy}
                          className="bg-[#533afd] hover:bg-[#4434d4] text-white text-xs font-bold px-5 py-1.5 rounded-full transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isApproving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          Approve Sub-Stage Step
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 2: MAIN PROJECT PHASES */}
      {activeSubTab === "PHASES" && (
        <div className="space-y-4">
          {phases.map((phase) => {
            const isApproved = phase.status === "APPROVED";
            const isRejected = phase.status === "REJECTED" || phase.status === "PENDING_REVISION";
            const isCompleted = phase.status === "COMPLETED";
            const milestones = phase.milestones || [];
            const completedCount = milestones.filter(
              (m) => m.status === "COMPLETED" || m.status === "APPROVED"
            ).length;
            const allSubStagesDone = milestones.length === 0 || completedCount === milestones.length;

            const isBusy = loadingAction?.id === phase.id;
            const isApproving = isBusy && loadingAction?.type === "APPROVE";
            const isRejecting = isBusy && loadingAction?.type === "REJECT";

            return (
              <div
                key={phase.id}
                className={`p-4 rounded-xl border transition-all space-y-3 ${
                  isApproved
                    ? "bg-emerald-50/40 border-emerald-200"
                    : isRejected
                    ? "bg-rose-50/40 border-rose-200"
                    : isCompleted
                    ? "bg-blue-50/40 border-blue-200"
                    : "bg-[#f8fafc] border-[#e2e8f0]"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e2e8f0] pb-2.5">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-[#1c1e54] text-white text-xs font-bold flex items-center justify-center shrink-0">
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

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-[9px] text-[#64748d] uppercase font-bold block">Sub-Stages Rollup</span>
                      <span className="text-xs font-mono font-bold text-[#0d253d]">
                        {milestones.length > 0 ? `${completedCount}/${milestones.length}` : "Standalone"}
                      </span>
                    </div>

                    <span
                      className={`text-[10px] font-extrabold px-3 py-0.5 rounded-full uppercase ${
                        isApproved
                          ? "bg-emerald-600 text-white"
                          : isRejected
                          ? "bg-rose-600 text-white"
                          : isCompleted
                          ? "bg-amber-500 text-white"
                          : "bg-slate-200 text-slate-700"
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

                {/* Phase Disapproval / Approval Remarks Display */}
                {phase.remarks && (
                  <div className="p-2.5 bg-white border border-[#e2e8f0] rounded-lg text-[11px] text-[#334155] flex items-start gap-2 font-mono">
                    <MessageSquare className="w-3.5 h-3.5 text-[#533afd] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-[#0d253d]">Phase Remarks:</strong> {phase.remarks}
                    </div>
                  </div>
                )}

                {/* Nodal Officer / Admin Phase Approval & Disapproval Actions */}
                {!isApproved && (
                  <div className="space-y-3 pt-1">
                    <input
                      type="text"
                      placeholder="Enter approval remarks or disapproval reason for contractor..."
                      value={remarks[phase.id] || ""}
                      onChange={(e) => setRemarks({ ...remarks, [phase.id]: e.target.value })}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
                    />

                    <div className="flex flex-wrap items-center justify-end gap-3">
                      <button
                        onClick={() => handleRejectPhase(phase.id)}
                        disabled={isBusy}
                        className="bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold px-4 py-2 rounded-full transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {isRejecting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" /> : <XCircle className="w-3.5 h-3.5 text-rose-600" />}
                        Disapprove / Request Revision Phase
                      </button>

                      <button
                        onClick={() => handleApprovePhase(phase.id)}
                        disabled={isBusy || !allSubStagesDone}
                        title={
                          !allSubStagesDone
                            ? "All sub-stage steps under this phase must be completed before approving phase."
                            : "Approve Phase Execution & Release Mandatory Gate"
                        }
                        className={`text-xs font-bold px-6 py-2 rounded-full transition-all shadow-xs flex items-center gap-2 ${
                          !allSubStagesDone
                            ? "bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300"
                            : "bg-[#533afd] text-white hover:bg-[#4434d4] cursor-pointer"
                        }`}
                      >
                        {isApproving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                        Approve Main Phase & Release Gate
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
  );
}
