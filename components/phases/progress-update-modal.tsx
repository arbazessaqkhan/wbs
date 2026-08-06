"use client";

import { useState } from "react";
import { PhaseDTO, MilestoneDTO } from "@/types";
import { can } from "@/lib/rbac";
import { Clock, Play, CheckCircle2, Layers, AlertCircle, CheckSquare, ShieldAlert, MessageSquare } from "lucide-react";

interface ProgressUpdateModalProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  onSuccess?: () => void;
}

export function ProgressUpdateModal({
  projectId,
  phases,
  userRole = "CONTRACTOR",
  onSuccess,
}: ProgressUpdateModalProps) {
  const [updateTarget, setUpdateTarget] = useState<"PHASE" | "SUB_STAGE">("PHASE");

  const canUpdateProgress = can(userRole, "updateProgress");

  // Phase level update state
  const [selectedPhaseId, setSelectedPhaseId] = useState(phases[0]?.id || "");
  const [status, setStatus] = useState("IN_PROGRESS");
  const [actualStart, setActualStart] = useState("");
  const [actualEnd, setActualEnd] = useState("");
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);

  // Sub-stage step level update state
  const allSubStages: Array<{ phase: PhaseDTO; milestone: MilestoneDTO }> = phases.flatMap((p) =>
    (p.milestones || []).map((m) => ({ phase: p, milestone: m }))
  );
  const [selectedMilestoneId, setSelectedMilestoneId] = useState(allSubStages[0]?.milestone.id || "");
  const [subStageStatus, setSubStageStatus] = useState("COMPLETED");
  const [subStageRemarks, setSubStageRemarks] = useState("");

  const selectedPhase = phases.find((p) => p.id === selectedPhaseId);
  const phaseMilestones = selectedPhase?.milestones || [];
  const completedMilestonesCount = phaseMilestones.filter(
    (m) => m.status === "COMPLETED" || m.status === "APPROVED"
  ).length;
  const hasIncompleteSubStages =
    phaseMilestones.length > 0 && completedMilestonesCount < phaseMilestones.length;

  const selectedSubStageObj = allSubStages.find((s) => s.milestone.id === selectedMilestoneId);

  const handlePhaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (status === "COMPLETED" && hasIncompleteSubStages) {
      alert(
        `⚠️ Cannot mark phase "${selectedPhase?.title}" as COMPLETED.\n\nThere are ${
          phaseMilestones.length - completedMilestonesCount
        } incomplete sub-stage step(s) in this phase. You must complete all sub-stage steps first!`
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/phases/${selectedPhaseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          actualStart: actualStart || undefined,
          actualEnd: actualEnd || undefined,
          remarks: remarks || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert("✅ Phase execution progress updated successfully!");
        setRemarks("");
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to update phase progress."));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubStageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMilestoneId) return;

    setLoading(true);
    try {
      const currentNotes = selectedSubStageObj?.milestone.siteEngRemarks || "";
      const newRemarks = subStageRemarks.trim()
        ? `[Contractor Resubmission]: ${subStageRemarks.trim()}${currentNotes ? ` | Prior Notes: ${currentNotes}` : ""}`
        : currentNotes;

      const res = await fetch(`/api/projects/${projectId}/milestones/${selectedMilestoneId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: subStageStatus,
          siteEngRemarks: newRemarks || undefined,
          actualDate: subStageStatus === "COMPLETED" || subStageStatus === "APPROVED" ? new Date().toISOString() : undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert("✅ Sub-stage step status updated & resubmitted successfully!");
        setSubStageRemarks("");
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to update sub-stage step."));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-5">
      <div>
        <span className="text-[10px] text-[#533afd] uppercase font-bold tracking-wider">
          Contractor Execution Action
        </span>
        <h3 className="text-sm font-semibold text-[#0d253d]">Update Execution Progress & Resubmit Disapproved Steps</h3>
        <p className="text-xs text-[#64748d]">
          Record actual execution status for main project phases and granular sub-stage steps. Resubmit items returned for revision.
        </p>
      </div>

      {/* Target Selector Tabs */}
      <div className="flex border-b border-[#e3e8ee] gap-4">
        <button
          type="button"
          onClick={() => setUpdateTarget("PHASE")}
          className={`pb-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all ${
            updateTarget === "PHASE"
              ? "border-[#533afd] text-[#533afd]"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <Layers className="w-3.5 h-3.5" /> Update Main Phase Status
        </button>
        <button
          type="button"
          onClick={() => setUpdateTarget("SUB_STAGE")}
          className={`pb-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all ${
            updateTarget === "SUB_STAGE"
              ? "border-[#533afd] text-[#533afd]"
              : "border-transparent text-[#64748d] hover:text-[#0d253d]"
          }`}
        >
          <CheckSquare className="w-3.5 h-3.5" /> Update Sub-Stage Step Status ({allSubStages.length})
        </button>
      </div>

      {/* Form 1: Main Phase Progress Update */}
      {updateTarget === "PHASE" && (
        <form onSubmit={handlePhaseSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Target Phase</label>
            <select
              value={selectedPhaseId}
              onChange={(e) => setSelectedPhaseId(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-semibold"
            >
              {phases.map((p) => (
                <option key={p.id} value={p.id}>
                  Phase #{p.sequenceOrder}: {p.title} ({p.status})
                </option>
              ))}
            </select>
          </div>

          {/* Phase Disapproval / Revision Box */}
          {selectedPhase && (selectedPhase.status === "REJECTED" || selectedPhase.status === "PENDING_REVISION" || selectedPhase.remarks) && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-rose-800">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                Nodal Officer / Admin Phase Remarks & Revision Feedback:
              </div>
              <p className="font-mono bg-white p-2.5 rounded-lg border border-rose-200 text-[11px] text-[#334155]">
                {selectedPhase.remarks || "Phase returned for revision by Nodal Officer."}
              </p>
            </div>
          )}

          {/* Sub-stages status summary box if sub-stages exist */}
          {phaseMilestones.length > 0 && (
            <div className="p-3.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#0d253d] flex items-center gap-1.5">
                  <CheckSquare className="w-3.5 h-3.5 text-[#533afd]" />
                  Sub-stage Step Breakdown
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    hasIncompleteSubStages
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  {completedMilestonesCount} of {phaseMilestones.length} Sub-stages Completed
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                {phaseMilestones.map((m) => {
                  const mDone = m.status === "COMPLETED" || m.status === "APPROVED";
                  const mRejected = m.status === "REJECTED" || m.status === "PENDING_REVISION";
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between text-[11px] p-2 bg-white border rounded-lg ${
                        mRejected ? "border-rose-300 bg-rose-50/30" : "border-slate-200"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-[#0d253d] font-medium">
                        {mDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : mRejected ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        )}
                        {m.title}
                      </span>
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                          mDone
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : mRejected
                            ? "bg-rose-100 text-rose-800 border-rose-300 font-extrabold"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                  );
                })}
              </div>

              {hasIncompleteSubStages && (
                <p className="text-[10px] text-amber-800 flex items-center gap-1 font-medium pt-1">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  All sub-stage steps must be marked COMPLETED before this main phase can be completed. Switch to the "Update Sub-Stage Step Status" tab above to update or resubmit individual sub-stages.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#64748d] mb-1">Phase Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
              >
                <option value="STARTED">STARTED</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="SUBMITTED">SUBMITTED FOR REVIEW</option>
                <option value="COMPLETED">COMPLETED (All Sub-stages Required)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748d] mb-1">Actual Start Date</label>
              <input
                type="date"
                value={actualStart}
                onChange={(e) => setActualStart(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748d] mb-1">Actual Completion Date</label>
              <input
                type="date"
                value={actualEnd}
                onChange={(e) => setActualEnd(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">
              Execution Remarks / Field Resubmission Notes
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Field installation status, work completion details, site notes..."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="bg-[#533afd] text-white text-xs font-semibold px-6 py-2 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {loading ? "Submitting..." : "Submit Phase Progress Update"}
            </button>
          </div>
        </form>
      )}

      {/* Form 2: Granular Sub-Stage Step Progress Update */}
      {updateTarget === "SUB_STAGE" && (
        <form onSubmit={handleSubStageSubmit} className="space-y-4">
          {allSubStages.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-xl border border-dashed border-[#e3e8ee]">
              No sub-stage steps created for this project yet. Add sub-stage steps under phases in the Phase Progress tab.
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Select Sub-Stage Step to Update / Resubmit</label>
                <select
                  value={selectedMilestoneId}
                  onChange={(e) => {
                    setSelectedMilestoneId(e.target.value);
                    const sub = allSubStages.find((s) => s.milestone.id === e.target.value);
                    if (sub) {
                      setSubStageStatus(sub.milestone.status === "APPROVED" ? "APPROVED" : "COMPLETED");
                    }
                  }}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-semibold"
                >
                  {allSubStages.map(({ phase, milestone }) => (
                    <option key={milestone.id} value={milestone.id}>
                      [Phase #{phase.sequenceOrder}: {phase.title}] → {milestone.title} ({milestone.status})
                    </option>
                  ))}
                </select>
              </div>

              {/* Sub-stage Disapproval / Revision Notes Banner */}
              {selectedSubStageObj && (selectedSubStageObj.milestone.status === "REJECTED" || selectedSubStageObj.milestone.status === "PENDING_REVISION" || selectedSubStageObj.milestone.siteEngRemarks) && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-rose-800">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                    Nodal Officer / Admin Disapproval Remarks & Revision Instructions:
                  </div>
                  <p className="font-mono bg-white p-2.5 rounded-lg border border-rose-200 text-[11px] text-[#334155]">
                    {selectedSubStageObj.milestone.siteEngRemarks || "Returned for revision by Nodal Officer."}
                  </p>
                  <p className="text-[10px] text-rose-700 italic font-medium">
                    💡 Please perform the requested revisions, then set status to "COMPLETED" below and click "Resubmit Sub-Stage Step for Approval".
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">Set Sub-Stage Status</label>
                <select
                  value={subStageStatus}
                  onChange={(e) => setSubStageStatus(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-semibold"
                >
                  <option value="IN_PROGRESS">IN_PROGRESS (Under Revision)</option>
                  <option value="COMPLETED">COMPLETED (Resubmit for Nodal Officer Approval)</option>
                  {(userRole === "NODAL_OFFICER" || userRole === "ADMIN") && (
                    <option value="APPROVED">APPROVED (Verified & Approved)</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">
                  Contractor Resubmission Remarks / Revision Notes
                </label>
                <textarea
                  rows={2}
                  value={subStageRemarks}
                  onChange={(e) => setSubStageRemarks(e.target.value)}
                  placeholder="Explain corrections made or site updates for Nodal Officer review..."
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-[#533afd] text-white text-xs font-bold px-6 py-2 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  {loading ? "Submitting..." : "Resubmit Sub-Stage Step for Approval"}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}
