"use client";

import { useState } from "react";
import { PhaseDTO, MilestoneDTO } from "@/types";
import { can } from "@/lib/rbac";
import {
  Clock,
  Play,
  CheckCircle2,
  Layers,
  AlertCircle,
  CheckSquare,
  ShieldAlert,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Send,
  RotateCcw,
  UserCheck,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";

interface ProgressUpdateModalProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  isBaselineLocked?: boolean;
  onSuccess?: () => void;
}

export function ProgressUpdateModal({
  projectId,
  phases,
  userRole = "CONTRACTOR",
  isBaselineLocked = false,
  onSuccess,
}: ProgressUpdateModalProps) {
  const canUpdateProgress = can(userRole, "updateProgress");

  // Track expanded phase cards
  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    phases.forEach((p) => {
      initial[p.id] = true; // Default all expanded
    });
    return initial;
  });

  // Per-phase submission form states
  const [phaseFormData, setPhaseFormData] = useState<
    Record<
      string,
      {
        status: string;
        actualStart: string;
        actualEnd: string;
        remarks: string;
      }
    >
  >({});

  // Per-substage submission form states
  const [subStageFormData, setSubStageFormData] = useState<
    Record<
      string,
      {
        status: string;
        remarks: string;
      }
    >
  >({});

  const [loadingId, setLoadingId] = useState<string | null>(null);

  const toggleExpand = (phaseId: string) => {
    setExpandedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  const getPhaseForm = (phase: PhaseDTO) => {
    return (
      phaseFormData[phase.id] || {
        status: phase.status === "APPROVED" ? "APPROVED" : phase.status === "COMPLETED" ? "COMPLETED" : "IN_PROGRESS",
        actualStart: phase.actualStart ? new Date(phase.actualStart).toISOString().split("T")[0] : "",
        actualEnd: phase.actualEnd ? new Date(phase.actualEnd).toISOString().split("T")[0] : "",
        remarks: "",
      }
    );
  };

  const setPhaseForm = (phaseId: string, updates: Partial<{ status: string; actualStart: string; actualEnd: string; remarks: string }>) => {
    setPhaseFormData((prev) => {
      const current = prev[phaseId] || {
        status: "IN_PROGRESS",
        actualStart: "",
        actualEnd: "",
        remarks: "",
      };
      return { ...prev, [phaseId]: { ...current, ...updates } };
    });
  };

  const getSubStageForm = (milestone: MilestoneDTO) => {
    return (
      subStageFormData[milestone.id] || {
        status: milestone.status === "APPROVED" ? "APPROVED" : "COMPLETED",
        remarks: "",
      }
    );
  };

  const setSubStageForm = (milestoneId: string, updates: Partial<{ status: string; remarks: string }>) => {
    setSubStageFormData((prev) => {
      const current = prev[milestoneId] || {
        status: "COMPLETED",
        remarks: "",
      };
      return { ...prev, [milestoneId]: { ...current, ...updates } };
    });
  };

  // Submit Phase
  const handlePhaseSubmit = async (phase: PhaseDTO, e: React.FormEvent) => {
    e.preventDefault();
    if (!isBaselineLocked) {
      alert(
        "🔒 Baseline Schedule Not Locked!\n\nPhase progress cannot be submitted for approval until the project baseline schedule has been mutually agreed and locked by the Nodal Officer / Admin."
      );
      return;
    }
    const form = getPhaseForm(phase);

    const phaseMilestones = phase.milestones || [];
    const completedCount = phaseMilestones.filter((m) => m.status === "COMPLETED" || m.status === "APPROVED").length;
    const hasIncomplete = phaseMilestones.length > 0 && completedCount < phaseMilestones.length;

    if ((form.status === "COMPLETED" || form.status === "SUBMITTED") && hasIncomplete) {
      const proceed = confirm(
        `⚠️ Phase "${phase.title}" has ${phaseMilestones.length - completedCount} incomplete sub-stage step(s).\n\nSubmitting the phase will automatically mark all remaining sub-stages as COMPLETED for Nodal Officer review.\n\nDo you want to proceed?`
      );
      if (!proceed) return;
    }

    setLoadingId(phase.id);
    try {
      const res = await fetch(`/api/projects/${projectId}/phases/${phase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: form.status,
          actualStart: form.actualStart || undefined,
          actualEnd: form.actualEnd || undefined,
          remarks: form.remarks || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        const actionWord = phase.status === "REJECTED" || phase.status === "PENDING_REVISION" ? "resubmitted" : "submitted";
        alert(`✅ Phase "${phase.title}" ${actionWord} successfully for approval!`);
        setPhaseForm(phase.id, { remarks: "" });
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to update phase."));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoadingId(null);
    }
  };

  // Submit Sub-Stage (Milestone)
  const handleSubStageSubmit = async (phase: PhaseDTO, milestone: MilestoneDTO, e: React.FormEvent) => {
    e.preventDefault();
    if (!isBaselineLocked) {
      alert(
        "🔒 Baseline Schedule Not Locked!\n\nSub-stage steps cannot be submitted for approval until the project baseline schedule has been mutually agreed and locked by the Nodal Officer / Admin."
      );
      return;
    }
    const form = getSubStageForm(milestone);

    setLoadingId(milestone.id);
    try {
      const isRevision = milestone.status === "REJECTED" || milestone.status === "PENDING_REVISION";
      const currentNotes = milestone.siteEngRemarks || "";
      const newRemarks = form.remarks.trim()
        ? `[Contractor ${isRevision ? "Resubmission" : "Submission"}]: ${form.remarks.trim()}${currentNotes ? ` | Prior Notes: ${currentNotes}` : ""}`
        : currentNotes;

      const res = await fetch(`/api/projects/${projectId}/milestones/${milestone.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: form.status,
          siteEngRemarks: newRemarks || undefined,
          actualDate: form.status === "COMPLETED" || form.status === "APPROVED" ? new Date().toISOString() : undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        const actionWord = isRevision ? "resubmitted" : "submitted";
        alert(`✅ Sub-stage "${milestone.title}" ${actionWord} successfully for approval!`);
        setSubStageForm(milestone.id, { remarks: "" });
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to update sub-stage."));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoadingId(null);
    }
  };

  if (!canUpdateProgress) {
    return null;
  }

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
      {/* Header Banner */}
      <div className="border-b border-[#e3e8ee] pb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] text-[#047857] uppercase font-bold tracking-wider flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#047857]" />
            Contractor Execution Progress & Submission Gate
          </span>
          <h3 className="text-base font-bold text-[#0d253d]">Unified Project Phases & Sub-Stages Control</h3>
          <p className="text-xs text-[#64748d]">
            View and submit execution progress for main phases and granular sub-stages in one single place. Submit individual sub-stages or entire phases for Nodal Officer approval.
          </p>
        </div>
      </div>

      {!isBaselineLocked && (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-3 shadow-2xs">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-amber-950">🔒 Baseline Schedule Pending Agreement & Lock</h4>
            <p className="text-amber-800 leading-relaxed">
              Progress submissions and execution updates are disabled because the project baseline schedule has not yet been mutually agreed and locked. Contractors cannot send works for approval until the baseline schedule is finalized and locked by the Nodal Officer / Admin.
            </p>
          </div>
        </div>
      )}

      {phases.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#64748d] italic bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
          No phases created for this project yet.
        </div>
      ) : (
        <div className="space-y-6">
          {phases.map((phase) => {
            const isPhaseApproved = phase.status === "APPROVED";
            const isPhaseRejected = phase.status === "REJECTED" || phase.status === "PENDING_REVISION";
            const isPhaseCompleted = phase.status === "COMPLETED" || phase.status === "SUBMITTED";
            const isExpanded = expandedPhases[phase.id] !== false;

            const milestones = phase.milestones || [];
            const completedCount = milestones.filter(
              (m) => m.status === "COMPLETED" || m.status === "APPROVED"
            ).length;

            const phaseForm = getPhaseForm(phase);
            const isPhaseLoading = loadingId === phase.id;

            return (
              <div
                key={phase.id}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isPhaseApproved
                    ? "bg-emerald-50/30 border-emerald-200"
                    : isPhaseRejected
                    ? "bg-rose-50/30 border-rose-300"
                    : isPhaseCompleted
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
                      </div>
                      <p className="text-[10px] text-[#64748d] font-mono mt-0.5">
                        Planned: {phase.plannedStart ? format(new Date(phase.plannedStart), "MMM dd, yyyy") : "N/A"} →{" "}
                        {phase.plannedEnd ? format(new Date(phase.plannedEnd), "MMM dd, yyyy") : "N/A"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Sub-stages summary pill */}
                    {milestones.length > 0 && (
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                        {completedCount}/{milestones.length} Sub-stages Done
                      </span>
                    )}

                    {/* Phase Status Badge */}
                    <span
                      className={`text-[10px] font-extrabold px-3 py-1 rounded-full uppercase border ${
                        isPhaseApproved
                          ? "bg-emerald-600 text-white border-emerald-700"
                          : isPhaseRejected
                          ? "bg-rose-600 text-white border-rose-700"
                          : isPhaseCompleted
                          ? "bg-blue-600 text-white border-blue-700"
                          : "bg-amber-100 text-amber-900 border-amber-300"
                      }`}
                    >
                      {isPhaseRejected ? "REVISION REQUESTED" : isPhaseCompleted ? "SUBMITTED FOR REVIEW" : phase.status}
                    </span>
                  </div>
                </div>

                {/* Phase Body */}
                {isExpanded && (
                  <div className="p-5 space-y-6">
                    {/* Disapproval Feedback Alert if phase was rejected */}
                    {isPhaseRejected && (
                      <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-rose-800">
                          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                          Nodal Officer / Admin Disapproval Remarks & Revision Instructions:
                        </div>
                        <p className="font-mono bg-white p-2.5 rounded-lg border border-rose-200 text-[11px] text-[#334155]">
                          {phase.remarks || "Phase was returned for revision by Nodal Officer."}
                        </p>
                      </div>
                    )}

                    {/* SECTION A: NESTED SUB-STAGES / MILESTONES */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <h5 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
                          <CheckSquare className="w-4 h-4 text-[#047857]" />
                          Sub-Stage Steps in Phase #{phase.sequenceOrder} ({milestones.length})
                        </h5>
                        <span className="text-[10px] text-[#64748d]">
                          Contractors can submit sub-stages individually or the full phase.
                        </span>
                      </div>

                      {milestones.length === 0 ? (
                        <div className="p-4 text-center text-xs text-[#64748d] bg-slate-50 rounded-xl border border-dashed border-slate-200">
                          No sub-stage steps defined for this phase.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {milestones.map((m) => {
                            const isSubApproved = m.status === "APPROVED";
                            const isSubRejected = m.status === "REJECTED" || m.status === "PENDING_REVISION";
                            const isSubCompleted = m.status === "COMPLETED";

                            const subForm = getSubStageForm(m);
                            const isSubLoading = loadingId === m.id;

                            return (
                              <div
                                key={m.id}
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
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h6 className="text-xs font-bold text-[#0d253d]">{m.title}</h6>
                                      {m.plannedDate && (
                                        <span className="text-[10px] text-[#64748d] font-mono">
                                          Target: {format(new Date(m.plannedDate), "MMM dd, yyyy")}
                                        </span>
                                      )}
                                    </div>
                                    {m.description && (
                                      <p className="text-[11px] text-[#64748d] mt-0.5">{m.description}</p>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {/* Site Engineer Verification Badge */}
                                    {m.verifiedBySiteEng ? (
                                      <span className="text-[9px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                                        <UserCheck className="w-3 h-3 text-emerald-600" /> Site Verified
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-amber-600" /> Site Check Pending
                                      </span>
                                    )}

                                    {/* Sub-Stage Status Badge */}
                                    <span
                                      className={`text-[9px] font-extrabold px-2.5 py-0.5 rounded-full uppercase border ${
                                        isSubApproved
                                          ? "bg-emerald-600 text-white border-emerald-700"
                                          : isSubRejected
                                          ? "bg-rose-600 text-white border-rose-700"
                                          : isSubCompleted
                                          ? "bg-blue-600 text-white border-blue-700"
                                          : "bg-slate-100 text-slate-700 border-slate-300"
                                      }`}
                                    >
                                      {isSubRejected ? "REVISION REQUESTED" : isSubCompleted ? "SUBMITTED FOR APPROVAL" : m.status}
                                    </span>
                                  </div>
                                </div>

                                {/* Rejection / Revision Notes if any */}
                                {m.siteEngRemarks && (
                                  <div className="p-2 bg-white border border-slate-200 rounded-lg text-[11px] text-[#334155] font-mono flex items-start gap-1.5">
                                    <MessageSquare className="w-3.5 h-3.5 text-[#047857] shrink-0 mt-0.5" />
                                    <span>
                                      <strong>Notes / Remarks:</strong> {m.siteEngRemarks}
                                    </span>
                                  </div>
                                )}

                                {/* Sub-stage Form Action (Only if not already approved) */}
                                {!isSubApproved && (
                                  <form onSubmit={(e) => handleSubStageSubmit(phase, m, e)}>
                                    <fieldset
                                      disabled={isSubLoading}
                                      className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 border-0 p-0 m-0 min-w-0"
                                    >
                                      <div className="w-full sm:w-44 shrink-0">
                                        <Select
                                          value={subForm.status}
                                          onChange={(e) => setSubStageForm(m.id, { status: e.target.value })}
                                          className="w-full"
                                          triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-2.5 py-1.5 text-xs text-[#0d253d] font-semibold"
                                        >
                                          <option value="IN_PROGRESS">IN_PROGRESS (Working)</option>
                                          <option value="COMPLETED">
                                            {isSubRejected ? "COMPLETED (Resubmit)" : "COMPLETED (Submit)"}
                                          </option>
                                        </Select>
                                      </div>

                                      <div className="flex-1">
                                        <input
                                          type="text"
                                          value={subForm.remarks}
                                          onChange={(e) => setSubStageForm(m.id, { remarks: e.target.value })}
                                          placeholder={
                                            isSubRejected
                                              ? "Explain corrections made for Nodal Officer resubmission..."
                                              : "Add execution notes or site submission remarks..."
                                          }
                                          className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
                                        />
                                      </div>

                                      <button
                                        type="submit"
                                        disabled={isSubLoading}
                                        className={`text-xs font-bold px-4 py-1.5 rounded-full transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                          isSubRejected
                                            ? "bg-rose-600 hover:bg-rose-700 text-white"
                                            : "bg-[#047857] hover:bg-[#065f46] text-white"
                                        }`}
                                      >
                                        {isSubLoading ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                        ) : isSubRejected ? (
                                          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                        ) : (
                                          <Send className="w-3.5 h-3.5 shrink-0" />
                                        )}
                                        <span>
                                          {isSubLoading
                                            ? isSubRejected
                                              ? "Resubmitting..."
                                              : "Submitting..."
                                            : isSubRejected
                                            ? "Resubmit Sub-Stage for Approval"
                                            : "Submit Sub-Stage for Approval"}
                                        </span>
                                      </button>
                                    </fieldset>
                                  </form>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* SECTION B: MAIN PHASE EXECUTION SUBMISSION FORM */}
                    {!isPhaseApproved && (
                      <div className="p-4 bg-[#f8fafc] border border-slate-200 rounded-xl space-y-3">
                        <h5 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-[#047857]" />
                          Submit / Update Main Phase #{phase.sequenceOrder} Execution
                        </h5>

                        <form onSubmit={(e) => handlePhaseSubmit(phase, e)}>
                          <fieldset disabled={isPhaseLoading} className="space-y-3 border-0 p-0 m-0 min-w-0">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#64748d] mb-1">Target Phase Status</label>
                              <Select
                                value={phaseForm.status}
                                onChange={(e) => setPhaseForm(phase.id, { status: e.target.value })}
                                className="w-full"
                                triggerClassName="bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d] font-semibold"
                              >
                                <option value="STARTED">STARTED</option>
                                <option value="IN_PROGRESS">IN_PROGRESS</option>
                                <option value="COMPLETED">
                                  {isPhaseRejected ? "COMPLETED (Resubmit for Approval)" : "COMPLETED (Submit for Approval)"}
                                </option>
                              </Select>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-[#64748d] mb-1">Actual Start Date</label>
                              <input
                                type="date"
                                value={phaseForm.actualStart}
                                onChange={(e) => setPhaseForm(phase.id, { actualStart: e.target.value })}
                                className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-[#64748d] mb-1">Actual Completion Date</label>
                              <input
                                type="date"
                                value={phaseForm.actualEnd}
                                onChange={(e) => setPhaseForm(phase.id, { actualEnd: e.target.value })}
                                className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-[#64748d] mb-1">
                              Phase Execution Remarks / Site Notes
                            </label>
                            <input
                              type="text"
                              value={phaseForm.remarks}
                              onChange={(e) => setPhaseForm(phase.id, { remarks: e.target.value })}
                              placeholder={
                                isPhaseRejected
                                  ? "Explain corrections made for Nodal Officer phase resubmission..."
                                  : "Field implementation notes, work completion summary..."
                              }
                              className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
                            />
                          </div>

                          <div className="flex justify-end pt-1">
                            <button
                              type="submit"
                              disabled={isPhaseLoading}
                              className={`text-xs font-bold px-6 py-2 rounded-full transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs ${
                                isPhaseRejected
                                  ? "bg-rose-600 hover:bg-rose-700 text-white"
                                  : "bg-[#047857] hover:bg-[#065f46] text-white"
                              }`}
                            >
                              {isPhaseLoading ? (
                                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                              ) : isPhaseRejected ? (
                                <RotateCcw className="w-4 h-4 shrink-0" />
                              ) : (
                                <Send className="w-4 h-4 shrink-0" />
                              )}
                              <span>
                                {isPhaseLoading
                                  ? isPhaseRejected
                                    ? "Resubmitting Phase..."
                                    : "Submitting Phase..."
                                  : isPhaseRejected
                                  ? "Resubmit Phase for Approval"
                                  : "Submit Phase for Approval"}
                              </span>
                            </button>
                          </div>
                          </fieldset>
                        </form>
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
