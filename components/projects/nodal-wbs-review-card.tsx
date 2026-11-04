"use client";

import { useState } from "react";
import { ProjectDTO } from "@/types";
import { ShieldCheck, CheckCircle2, XCircle, AlertTriangle, FileText, Calendar, MessageSquare, Loader2, Unlock, UserCheck, Clock, Activity, ArrowRight } from "lucide-react";
import { format } from "date-fns";

interface NodalWbsReviewCardProps {
  project: ProjectDTO;
  userRole?: string;
  onSuccess?: () => void;
  onViewCpm?: () => void;
}

export function NodalWbsReviewCard({ project, userRole = "NODAL_OFFICER", onSuccess, onViewCpm }: NodalWbsReviewCardProps) {
  const [feedback, setFeedback] = useState("");
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isContractor = userRole === "CONTRACTOR";
  const isNodalOrAdmin = userRole === "NODAL_OFFICER" || userRole === "ADMIN";

  const handleUnlock = async () => {
    if (userRole !== "ADMIN" && userRole !== "NODAL_OFFICER") {
      alert("Only Nodal Officer or System Admin can unlock a locked project baseline.");
      return;
    }
    if (!confirm("Unlock Project Baseline?\n\nThis will restore modification rights to add, edit, reorder, or delete WBS phases.")) return;

    setLoadingAction("unlock");
    setError(null);
    setActionSuccess(null);

    try {
      const res = await fetch(`/api/projects/${project.id}/lock-baseline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unlock" }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to unlock baseline");

      setActionSuccess("🔓 Project baseline unlocked successfully.");
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to unlock baseline");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDecision = async (agreed: boolean, lockBaselineNow: boolean = false) => {
    const actionKey = !agreed ? "disagree" : lockBaselineNow ? "lock" : "agree";
    setLoadingAction(actionKey);
    setError(null);
    setActionSuccess(null);

    try {
      const res = await fetch(`/api/projects/${project.id}/wbs-agree`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agreed, feedback, lockBaselineNow }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process WBS decision");

      setActionSuccess(data.message || "WBS decision recorded successfully.");
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to process WBS decision");
    } finally {
      setLoadingAction(null);
    }
  };

  const isLocked = project.baselineLocked;
  const wbsStatus = project.wbsStatus || (isLocked ? "AGREED_AND_LOCKED" : "NOT_SUBMITTED");

  const contractorHasSigned = Boolean(
    project.wbsContractorAgreed ||
      wbsStatus === "CONTRACTOR_AGREED" ||
      wbsStatus === "BOTH_AGREED" ||
      wbsStatus === "AGREED_AND_LOCKED"
  );
  const contractorHasRequestedRevision = wbsStatus === "CONTRACTOR_REVISION_REQUESTED";

  const nodalHasApproved = Boolean(
    project.wbsNodalAgreed ||
      wbsStatus === "NODAL_AGREED" ||
      wbsStatus === "BOTH_AGREED" ||
      wbsStatus === "AGREED_AND_LOCKED"
  );
  const nodalHasRequestedRevision = wbsStatus === "NODAL_REVISION_REQUESTED";

  const bothPartiesAgreed = contractorHasSigned && nodalHasApproved;

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#e3e8ee] pb-4">
        <div>
          <span className="text-[10px] text-[#047857] uppercase font-bold tracking-wider">
            Bi-Directional WBS Baseline Agreement Gate
          </span>
          <h3 className="text-sm font-semibold text-[#0d253d]">Contractor & Nodal Officer Dual-Agreement Sign-Off</h3>
          <p className="text-xs text-[#64748d]">
            Bi-directional sign-off between Contractor, Nodal Officer, and System Admin before locking project baseline.
          </p>
        </div>

        <div>
          {isLocked ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Both Parties Agreed & Baseline Locked
            </span>
          ) : nodalHasRequestedRevision || contractorHasRequestedRevision ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs">
              <AlertTriangle className="w-4 h-4 text-amber-600" /> Schedule Revision Requested
            </span>
          ) : contractorHasSigned && nodalHasApproved ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
              <UserCheck className="w-4 h-4 text-emerald-600" /> Dual Sign-Off Complete - Ready to Lock
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs">
              <Clock className="w-4 h-4 text-blue-600" /> Bi-Directional Agreement Pending
            </span>
          )}
        </div>
      </div>

      {/* Dual Agreement Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
          contractorHasSigned
            ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
            : contractorHasRequestedRevision
            ? "bg-amber-50/70 border-amber-200 text-amber-900"
            : "bg-amber-50/70 border-amber-200 text-amber-900"
        }`}>
          <div>
            <span className="font-bold block">1. Contractor Sign-Off Status</span>
            <span className="text-[11px] opacity-80">
              {contractorHasSigned
                ? "Contractor has signed & agreed to WBS schedule"
                : contractorHasRequestedRevision
                ? "Contractor requested schedule revisions"
                : "Awaiting Contractor formal agreement & sign-off"}
            </span>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
            contractorHasSigned
              ? "bg-emerald-200 text-emerald-900"
              : contractorHasRequestedRevision
              ? "bg-amber-200 text-amber-900"
              : "bg-amber-200 text-amber-900"
          }`}>
            {contractorHasSigned ? "SIGNED & AGREED" : contractorHasRequestedRevision ? "REVISION REQUESTED" : "PENDING"}
          </span>
        </div>

        <div className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
          nodalHasApproved
            ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
            : nodalHasRequestedRevision
            ? "bg-rose-50/70 border-rose-200 text-rose-900"
            : "bg-blue-50/70 border-blue-200 text-blue-900"
        }`}>
          <div>
            <span className="font-bold block">2. Nodal / Admin Approval Status</span>
            <span className="text-[11px] opacity-80">
              {nodalHasApproved
                ? "Nodal Officer / Admin has approved & agreed"
                : nodalHasRequestedRevision
                ? "Nodal Officer / Admin requested schedule revisions"
                : "Awaiting Nodal Officer / Admin review & approval"}
            </span>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
            nodalHasApproved
              ? "bg-emerald-200 text-emerald-900"
              : nodalHasRequestedRevision
              ? "bg-rose-200 text-rose-900"
              : "bg-blue-200 text-blue-900"
          }`}>
            {nodalHasApproved ? "APPROVED" : nodalHasRequestedRevision ? "REVISION REQUESTED" : "PENDING"}
          </span>
        </div>
      </div>

      {/* Proposed Phases & Timelines Table */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider">Proposed Phase Breakdown</h4>
        <div className="divide-y divide-[#e3e8ee] border border-[#e3e8ee] rounded-lg overflow-hidden">
          {project.phases?.map((phase, idx) => (
            <div key={phase.id} className="p-3 bg-[#f6f9fc] flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-[#06281e] text-white text-[10px] font-bold flex items-center justify-center">
                  {idx + 1}
                </span>
                <div>
                  <span className="font-semibold text-[#0d253d]">{phase.title}</span>
                  <span className="text-[10px] text-[#64748d] block font-mono">Type: {phase.type}</span>
                </div>
              </div>

              <div className="flex items-center gap-4 text-[11px]">
                <div className="bg-white px-2.5 py-1 rounded border border-[#e3e8ee]">
                  <span className="text-[9px] text-[#64748d] block">Planned Start</span>
                  <span className="font-mono text-[#0d253d]">
                    {phase.plannedStart ? format(new Date(phase.plannedStart), "MMM dd, yyyy") : "N/A"}
                  </span>
                </div>
                <div className="bg-white px-2.5 py-1 rounded border border-[#e3e8ee]">
                  <span className="text-[9px] text-[#64748d] block">Planned Completion</span>
                  <span className="font-mono text-[#0d253d]">
                    {phase.plannedEnd ? format(new Date(phase.plannedEnd), "MMM dd, yyyy") : "N/A"}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Uploaded Supporting Documents */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider">Submitted Contract Documents</h4>
        {project.documents && project.documents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {project.documents.map((doc) => (
              <a
                key={doc.id}
                href={doc.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="p-2.5 bg-white border border-[#e3e8ee] hover:border-[#047857] rounded-lg text-xs flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <FileText className="w-4 h-4 text-[#047857] shrink-0" />
                  <span className="font-medium text-[#0d253d] truncate group-hover:text-[#047857]">{doc.title}</span>
                </div>
                <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-[#64748d] font-mono shrink-0">
                  {doc.category}
                </span>
              </a>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#64748d] italic">No submission documents attached yet.</p>
        )}
      </div>

      {/* Dedicated Contractual Remarks & Agreement Log History Box */}
      {(() => {
        const agreementLogs = (project.communications || []).filter((log) => {
          const subject = log.subject || "";
          const text = (subject + " " + (log.message || "")).toLowerCase();

          // Exclude document review logs or document upload correspondence
          if (subject.includes("[Document Review]") || subject.includes("Document") || text.includes("doc uploaded") || text.includes("document review")) {
            return false;
          }

          // Strictly keep WBS schedule agreement and disagreement logs
          return (
            subject.includes("[WBS Agreement]") ||
            text.includes("wbs agreement") ||
            text.includes("wbs schedule") ||
            text.includes("wbs decision") ||
            text.includes("baseline agreement") ||
            text.includes("sign-off wbs") ||
            text.includes("disagree & request revision") ||
            text.includes("schedule revision")
          );
        });

        return (
          <div className="space-y-3 pt-4 border-t border-[#e3e8ee]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#047857]" />
                <h4 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider">
                  Contractual Remarks & Agreement Log History
                </h4>
              </div>
              <span className="text-[10px] bg-slate-100 px-2.5 py-0.5 rounded-full text-[#64748d] font-mono font-bold">
                {agreementLogs.length} Agreement Logs
              </span>
            </div>

            {agreementLogs.length > 0 ? (
              <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {agreementLogs.map((log) => {
                  const role = log.sender?.role || "USER";
                  const isContractorSender = role === "CONTRACTOR";
                  const isNodalSender = role === "NODAL_OFFICER";

                  return (
                    <div
                      key={log.id}
                      className="p-3.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-xs space-y-2 shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              isContractorSender
                                ? "bg-amber-100 text-amber-900 border border-amber-300"
                                : isNodalSender
                                ? "bg-blue-100 text-blue-900 border border-blue-300"
                                : "bg-purple-100 text-purple-900 border border-purple-300"
                            }`}
                          >
                            {log.sender?.name || role} ({role})
                          </span>
                        </div>

                        <span className="text-[10px] font-mono text-[#64748d]">
                          {log.createdAt ? format(new Date(log.createdAt), "MMM dd, yyyy 'at' hh:mm a") : "Just now"}
                        </span>
                      </div>

                      <div className="font-semibold text-[11px] text-[#0f172a]">
                        {log.subject.replace("[WBS Agreement]", "").trim()}
                      </div>

                      <p className="text-xs text-[#334155] bg-white p-2.5 rounded-lg border border-[#e2e8f0] whitespace-pre-wrap leading-relaxed font-sans">
                        {log.message}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 bg-[#f8fafc] border border-dashed border-[#cbd5e1] rounded-xl text-center">
                <p className="text-xs text-[#64748d] italic">
                  No agreement/disagreement remarks recorded yet. Decision remarks submitted below will be logged here automatically.
                </p>
              </div>
            )}
          </div>
        );
      })()}

      {/* Decision Remarks & Role Action Buttons */}
      {!isLocked && (
        <div className="space-y-4 pt-2 border-t border-[#e3e8ee]">
          <div>
            <label className="text-xs font-semibold text-[#0d253d] flex items-center gap-1.5 mb-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#047857]" />
              {isContractor ? "Contractor Remarks & Compliance Confirmation" : "Nodal Officer / Admin Review Remarks & Feedback"}
            </label>
            <textarea
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={
                isContractor
                  ? "Enter contractor remarks confirming schedule commitment..."
                  : "Enter contractual observations or justification for agreement/revision request..."
              }
              disabled={loadingAction !== null}
              className="w-full bg-white border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d] disabled:opacity-60 disabled:cursor-not-allowed"
            />
          </div>

          {actionSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 font-medium">
              {actionSuccess}
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          {bothPartiesAgreed && (
            <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <CheckCircle2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
                    Bi-Directional Sign-Off Established & WBS Baseline Agreed!
                  </h4>
                  <p className="text-[11px] text-[#64748d]">
                    Both Contractor and Nodal Officer / Admin have signed & agreed to the baseline schedule. You can now analyze the Critical Path Method (CPM / PERT) network.
                  </p>
                </div>
              </div>

              {onViewCpm && (
                <button
                  onClick={onViewCpm}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-5 py-2.5 rounded-full transition-all shadow-xs flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Activity className="w-4 h-4" />
                  Proceed to CPM Analysis
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            {!bothPartiesAgreed && (
              <button
                onClick={() => handleDecision(false)}
                disabled={loadingAction !== null}
                className="bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold px-5 py-2.5 rounded-full transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loadingAction === "disagree" ? <Loader2 className="w-4 h-4 animate-spin text-rose-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                {loadingAction === "disagree" ? "Processing..." : "Disagree & Request Revision"}
              </button>
            )}

            {isContractor && !bothPartiesAgreed && (
              <button
                onClick={() => handleDecision(true)}
                disabled={loadingAction !== null || contractorHasSigned}
                className={`text-xs font-semibold px-6 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-2 ${
                  contractorHasSigned
                    ? "bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300"
                    : "bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                }`}
              >
                {loadingAction === "agree" ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                {loadingAction === "agree"
                  ? "Recording Sign-Off..."
                  : contractorHasSigned
                  ? "Contractor Signed & Agreed"
                  : "Agree & Sign-Off WBS Schedule Baseline"}
              </button>
            )}

            {isNodalOrAdmin && (
              <>
                {!bothPartiesAgreed && (
                  <button
                    onClick={() => handleDecision(true, false)}
                    disabled={loadingAction !== null || nodalHasApproved}
                    className={`text-xs font-semibold px-5 py-2.5 rounded-full transition-all flex items-center gap-2 ${
                      nodalHasApproved
                        ? "bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300"
                        : "bg-emerald-50 border border-emerald-600 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    }`}
                  >
                    {loadingAction === "agree" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    {loadingAction === "agree"
                      ? "Processing..."
                      : nodalHasApproved
                      ? "Nodal Officer / Admin Agreed"
                      : "Approve & Agree to WBS"}
                  </button>
                )}

                <button
                  onClick={() => handleDecision(true, true)}
                  disabled={loadingAction !== null || !bothPartiesAgreed}
                  title={
                    !bothPartiesAgreed
                      ? "Both Contractor and Nodal Officer must sign and agree before baseline can be locked."
                      : "Approve WBS Baseline & Generate CPM/PERT Network"
                  }
                  className={`text-xs font-bold px-6 py-3 rounded-full transition-all flex items-center gap-2 shadow-sm ${
                    bothPartiesAgreed
                      ? "bg-[#047857] text-white hover:bg-[#065f46] cursor-pointer ring-2 ring-[#047857]/30 animate-pulse"
                      : "bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300"
                  }`}
                >
                  {loadingAction === "lock" ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  {loadingAction === "lock" ? "Locking Baseline..." : "Approve WBS & Lock Baseline (Generate PERT)"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Admin / Nodal Unlock Action (ONLY shown when baseline is locked) */}
      {isLocked && isNodalOrAdmin && (
        <div className="pt-4 border-t border-[#e3e8ee] flex flex-col md:flex-row md:items-center justify-between gap-3 bg-amber-50/50 p-4 rounded-xl border border-amber-200">
          <div>
            <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <Unlock className="w-3.5 h-3.5 text-amber-700" /> Baseline Management Rights
            </span>
            <p className="text-[11px] text-amber-800">
              As Nodal Officer or System Admin, you can unlock this project's baseline if phases need to be added, modified, reordered, or removed.
            </p>
          </div>
          <button
            onClick={handleUnlock}
            disabled={loadingAction !== null}
            className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-4 py-2 rounded-full transition-all shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
          >
            {loadingAction === "unlock" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}
            {loadingAction === "unlock" ? "Unlocking..." : "Unlock Project Baseline"}
          </button>
        </div>
      )}
    </div>
  );
}
