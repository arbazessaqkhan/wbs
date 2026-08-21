"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import {
  AlertTriangle,
  Clock,
  Calendar,
  CheckCircle2,
  FileText,
  ShieldAlert,
  CloudRain,
  Building2,
  TrendingDown,
  Globe,
  Layers,
  Sparkles,
  Loader2,
  Check,
  X,
} from "lucide-react";

import { ConfigureLdModal } from "@/components/projects/configure-ld-modal";

interface DelayAnalyticsPanelProps {
  projectId: string;
  phaseId?: string;
  contractValue: number;
  userRole?: string;
  onSuccess?: () => void;
}

export function DelayAnalyticsPanel({
  projectId,
  phaseId: initialPhaseId,
  contractValue,
  userRole = "NODAL_OFFICER",
  onSuccess,
}: DelayAnalyticsPanelProps) {
  const isNodalOrAdmin = userRole === "NODAL_OFFICER" || userRole === "ADMIN";
  const isContractor = userRole === "CONTRACTOR";

  const [configuringPhase, setConfiguringPhase] = useState<any | null>(null);

  // Selected Order Classification
  const [orderCategory, setOrderCategory] = useState<
    "FORCE_MAJEURE" | "JKSPDC_NO_LD" | "JKSPDC_WITH_LD" | "CONTRACTOR_LD_ONLY"
  >("JKSPDC_NO_LD");

  const [scope, setScope] = useState<"ENTIRE_PROJECT" | "SPECIFIC_PHASE">("ENTIRE_PROJECT");
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>(initialPhaseId || "");

  const [ldPercentage, setLdPercentage] = useState<string>("0.5");
  const [customLdAmount, setCustomLdAmount] = useState<string>("");
  const [extensionDays, setExtensionDays] = useState<string>("15");
  const [reason, setReason] = useState<string>("");

  const [phases, setPhases] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [auditRecords, setAuditRecords] = useState<any[]>([]);

  const [ldCalculationBasis, setLdCalculationBasis] = useState<"TOTAL_CONTRACT_VALUE" | "PHASE_VALUE">("TOTAL_CONTRACT_VALUE");
  const [phaseValue, setPhaseValue] = useState<string>("");
  const [customProjectLdRate, setCustomProjectLdRate] = useState<string>("0.5");

  // Contractor EOT Request fields
  const [contractorCategory, setContractorCategory] = useState<"FORCE_MAJEURE" | "JKSPDC_DELAY" | "UNFORESEEN_SITE">("JKSPDC_DELAY");
  const [contractorDocUrl, setContractorDocUrl] = useState<string>("");

  // Dispute fields
  const [disputeRecordId, setDisputeRecordId] = useState<string | null>(null);
  const [disputeExplanation, setDisputeExplanation] = useState<string>("");

  // Fetch project phases for dropdown
  const fetchPhases = async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/phases`);
      if (res.ok) {
        const data = await res.json();
        setPhases(data || []);
        if (!selectedPhaseId && data.length > 0) {
          setSelectedPhaseId(data[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to fetch project phases", err);
    }
  };

  // Fetch past LD & Extension audit records
  const fetchAuditRecords = async () => {
    try {
      const res = await fetch(`/api/delay-review?projectId=${projectId}`);
      if (res.ok) {
        const data = await res.json();
        setAuditRecords(data.records || []);
      }
    } catch (err) {
      console.error("Failed to load delay audit records", err);
    }
  };

  useEffect(() => {
    fetchPhases();
    fetchAuditRecords();
  }, [projectId]);

  // When selected phase changes, auto-load its phase value
  useEffect(() => {
    if (selectedPhaseId && phases.length > 0) {
      const p = phases.find((phase) => phase.id === selectedPhaseId);
      if (p) {
        let val = p.phaseValue || 0;
        if (!val && p.milestones && p.milestones.length > 0) {
          val = p.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0);
        }
        setPhaseValue(val > 0 ? String(val) : "");
        if (p.customLdPercentage) setLdPercentage(String(p.customLdPercentage));
      }
    }
  }, [selectedPhaseId, phases]);

  // Selected phase object
  const currentPhaseObj = phases.find((p) => p.id === selectedPhaseId);

  // Computed Base Value for preview
  const effectivePhaseVal = parseFloat(phaseValue || "0") || (currentPhaseObj?.phaseValue || 0);
  const effectiveBaseValue =
    scope === "SPECIFIC_PHASE" && ldCalculationBasis === "PHASE_VALUE" && effectivePhaseVal > 0
      ? effectivePhaseVal
      : contractValue;

  const maxCapAmount = (effectiveBaseValue * 10.0) / 100; // Standard 10% contractual cap

  // Computed LD Amount & Capping Preview
  const computedPreview = (() => {
    const extDaysNum = parseInt(extensionDays || "0", 10) || 0;
    const isLdApplicable = orderCategory === "JKSPDC_WITH_LD" || orderCategory === "CONTRACTOR_LD_ONLY";

    if (!isLdApplicable) {
      return {
        ldAmount: 0,
        isCapped: false,
        weeks: 0,
        weeklyRate: 0,
        maxCapAmount,
        baseValue: effectiveBaseValue,
      };
    }

    const weeks = Math.max(1, Math.ceil((extDaysNum || 7) / 7));
    let rawLd = 0;
    let weeklyRate = 0;

    if (customLdAmount && parseFloat(customLdAmount) > 0) {
      rawLd = parseFloat(customLdAmount);
    } else {
      const pct = parseFloat(ldPercentage || "0.5") || 0.5;
      weeklyRate = (effectiveBaseValue * pct) / 100;
      rawLd = weeks * weeklyRate;
    }

    const isCapped = rawLd > maxCapAmount;
    const finalLd = isCapped ? maxCapAmount : rawLd;

    return {
      ldAmount: Math.round(finalLd * 100) / 100,
      isCapped,
      weeks,
      weeklyRate,
      maxCapAmount,
      baseValue: effectiveBaseValue,
    };
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      alert("Please enter a detailed reason / contractual reference.");
      return;
    }

    const extDaysNum = parseInt(extensionDays || "0", 10);
    if (orderCategory !== "CONTRACTOR_LD_ONLY" && (!extensionDays || extDaysNum <= 0)) {
      alert("Please enter valid extension days granted (EOT Days > 0).");
      return;
    }

    if (orderCategory === "CONTRACTOR_LD_ONLY" && !ldPercentage && !customLdAmount) {
      alert("Please enter LD percentage (%) or custom LD amount (₹).");
      return;
    }

    setLoading(true);
    setSuccessMsg(null);

    // Map UI orderCategory to backend actionType
    let backendActionType = "JKSPDC_DELAY_EOT";
    let applyLd = false;

    if (orderCategory === "FORCE_MAJEURE") {
      backendActionType = "FORCE_MAJEURE_EOT";
      applyLd = false;
    } else if (orderCategory === "JKSPDC_NO_LD") {
      backendActionType = "JKSPDC_DELAY_EOT_WITHOUT_LD";
      applyLd = false;
    } else if (orderCategory === "JKSPDC_WITH_LD") {
      backendActionType = "JKSPDC_DELAY_EOT_WITH_LD";
      applyLd = true;
    } else if (orderCategory === "CONTRACTOR_LD_ONLY") {
      backendActionType = "LD_IMPOSITION";
      applyLd = true;
    }

    try {
      const res = await fetch("/api/delay-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          phaseId: scope === "SPECIFIC_PHASE" ? selectedPhaseId : undefined,
          actionType: isContractor ? "CONTRACTOR_EOT_REQUEST" : backendActionType,
          applyLd,
          scope,
          ldPercentage: parseFloat(ldPercentage) || 0,
          customLdAmount: parseFloat(customLdAmount) || 0,
          extensionDays: orderCategory === "CONTRACTOR_LD_ONLY" ? 0 : extDaysNum,
          reason,
          ldCalculationBasis,
          phaseValue: effectivePhaseVal,
          requestedBy: userRole,
          contractorDocumentUrl: contractorDocUrl || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(data.message || "Delay & Extension order recorded successfully!");
        setReason("");
        setContractorDocUrl("");
        fetchAuditRecords();
        fetchPhases();
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to submit assessment"));
      }
    } catch (err: any) {
      alert("Submission error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTurnOffLd = async (phaseId: string) => {
    if (!confirm("Are you sure you want to turn off Liquidated Damages (LD) for this phase?")) return;
    setLoading(true);
    try {
      const phaseRes = await fetch(`/api/projects/${projectId}/phases/${phaseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customLdPercentage: 0 }),
      });
      if (!phaseRes.ok) {
        const err = await phaseRes.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update phase");
      }

      const activeRecord = auditRecords.find(
        (r) => (r.phaseId === phaseId || r.phase?.id === phaseId) && r.ldApplied && r.requestStatus !== "WAIVED"
      );
      if (activeRecord) {
        await fetch("/api/delay-review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            actionType: "ADMIN_DECISION_ON_EOT_OR_LD",
            recordId: activeRecord.id,
            requestStatus: "WAIVED",
            adminDecisionRemarks: "LD turned off by administrator",
          }),
        });
      }

      setSuccessMsg("Liquidated Damages (LD) turned off for this phase.");
      fetchPhases();
      fetchAuditRecords();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      alert("Error turning off LD: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdminDecision = async (recordId: string, decisionStatus: string, adminRemarks: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/delay-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          actionType: "ADMIN_DECISION_ON_EOT_OR_LD",
          recordId,
          requestStatus: decisionStatus,
          adminDecisionRemarks: adminRemarks,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(`Admin decision processed: ${decisionStatus}`);
        fetchAuditRecords();
        fetchPhases();
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to process decision"));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleContractorDispute = async (recordId: string) => {
    if (!disputeExplanation.trim()) {
      alert("Please enter explanation / justification for the delay.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/delay-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          actionType: "CONTRACTOR_LD_EXPLANATION",
          recordId,
          contractorExplanation: disputeExplanation,
          contractorDocumentUrl: contractorDocUrl || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg("Dispute explanation submitted successfully to company review!");
        setDisputeRecordId(null);
        setDisputeExplanation("");
        setContractorDocUrl("");
        fetchAuditRecords();
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to submit dispute"));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-6">
      <div className="border-b border-[#e3e8ee] pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#533afd]" />
              Liquidated Damages (LD) & Time Extension (EOT) Order Management
            </h3>
            <p className="text-xs text-[#64748d]">
              Grant official Extension of Time (EOT) for department delays & natural disasters, or impose Liquidated Damages (LD) for contractor delays.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#533afd] bg-[#533afd]/10 border border-[#533afd]/20 px-3 py-1 rounded-full">
            Contract Value: ₹{contractValue.toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      {/* 1. PROJECT-WIDE LD POLICY (1-CLICK OVERALL PROJECT LD CONTROL FOR ADMIN / NODAL OFFICER) */}
      {isNodalOrAdmin && (() => {
        const activeProjectLdRec = (auditRecords || []).find(
          (r: any) => (r.scope === "ENTIRE_PROJECT" || !r.phaseId) && (r.ldPercentage || 0) > 0 && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED"
        );
        const lastPhase = phases && phases.length > 0 ? phases[phases.length - 1] : null;
        const projectEndDateStr = lastPhase?.plannedEnd ? format(new Date(lastPhase.plannedEnd), "MMM dd, yyyy") : "N/A";
        const projectLdRate = activeProjectLdRec?.ldPercentage || 0;
        const projectWeeklyCost = projectLdRate > 0 && contractValue > 0 ? (contractValue * projectLdRate) / 100 : 0;

        const handleProjectLdPreset = async (pct: number) => {
          if (!confirm(`Apply ${pct}% / week Project-Wide LD on Total Contract Value (₹${contractValue.toLocaleString("en-IN")})?`)) return;
          setLoading(true);
          try {
            await fetch("/api/delay-review", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                projectId,
                actionType: "LD_IMPOSITION",
                scope: "ENTIRE_PROJECT",
                ldPercentage: pct,
                ldAmount: 0,
                reason: `1-Click Imposed ${pct}% Project-Wide LD on Total Contract Value (₹${contractValue.toLocaleString("en-IN")})`,
                ldCalculationBasis: "TOTAL_CONTRACT_VALUE",
                requestedBy: userRole,
              }),
            });
            setSuccessMsg(`✅ ${pct}% Project-Wide LD successfully imposed on Total Contract Value.`);
            fetchAuditRecords();
            if (onSuccess) onSuccess();
          } catch (err: any) {
            alert("Error: " + err.message);
          } finally {
            setLoading(false);
          }
        };

        const handleTurnOffProjectLd = async () => {
          if (!confirm("Are you sure you want to turn off Project-Wide LD?")) return;
          const activeProjectLdRecs = (auditRecords || []).filter(
            (r: any) => (r.scope === "ENTIRE_PROJECT" || !r.phaseId) && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED"
          );
          if (activeProjectLdRecs.length === 0) return;

          setLoading(true);
          try {
            await Promise.all(
              activeProjectLdRecs.map((rec: any) =>
                fetch("/api/delay-review", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    projectId,
                    actionType: "ADMIN_DECISION_ON_EOT_OR_LD",
                    recordId: rec.id,
                    requestStatus: "WAIVED",
                    adminDecisionRemarks: "Project-Wide LD turned off by administrator",
                  }),
                })
              )
            );
            setSuccessMsg("Liquidated Damages (LD) turned off for entire project.");
            fetchAuditRecords();
            if (onSuccess) onSuccess();
          } catch (err: any) {
            alert("Error turning off Project LD: " + err.message);
          } finally {
            setLoading(false);
          }
        };

        return (
          <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-xl space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-200/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-purple-700 shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-purple-950 uppercase tracking-wider">
                    Project-Wide LD Imposition Policy
                  </h4>
                  <p className="text-[11px] text-purple-800">
                    Calculates weekly LD rate on Total Contract Value (₹{contractValue.toLocaleString("en-IN")}) when overall project completion date ({projectEndDateStr}) is exceeded.
                  </p>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border self-start sm:self-auto font-mono ${
                projectLdRate > 0
                  ? "bg-purple-600 text-white border-purple-700"
                  : "bg-purple-100 text-purple-900 border-purple-300"
              }`}>
                {projectLdRate > 0 ? `Active: ${projectLdRate}% / wk (₹${projectWeeklyCost.toLocaleString("en-IN")}/wk)` : "No Project-Wide LD Configured"}
              </span>
            </div>

            {/* Admin / N.O. Configuration Controls (Hidden for Contractor) */}
            {isNodalOrAdmin ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <label className="text-[11px] font-bold text-purple-950">Imposed LD % / week:</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="100"
                      value={customProjectLdRate}
                      onChange={(e) => setCustomProjectLdRate(e.target.value)}
                      placeholder="e.g. 0.5"
                      className="w-24 px-2.5 py-1 bg-white border border-purple-300 rounded-lg text-xs font-bold text-purple-950 focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono shadow-2xs"
                    />
                    <span className="text-xs font-bold text-purple-900">% / week</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const val = parseFloat(customProjectLdRate);
                      if (!isNaN(val) && val >= 0) handleProjectLdPreset(val);
                      else alert("Please enter a valid percentage rate.");
                    }}
                    disabled={loading}
                    className="px-3.5 py-1 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                  >
                    Impose Project LD
                  </button>

                  <div className="flex items-center gap-1 ml-2 flex-wrap">
                    <span className="text-[10px] font-semibold text-purple-700">Quick Presets:</span>
                    {[0.25, 0.5, 0.75, 1.0, 1.5, 2.0].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setCustomProjectLdRate(String(preset));
                        }}
                        className="px-2 py-0.5 bg-purple-100 hover:bg-purple-200 text-purple-900 text-[10px] font-mono font-bold rounded border border-purple-200 transition-colors cursor-pointer"
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                </div>

                {projectLdRate > 0 && (
                  <button
                    type="button"
                    onClick={handleTurnOffProjectLd}
                    disabled={loading}
                    className="px-3 py-1 bg-slate-200 text-slate-800 hover:bg-slate-300 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Turn Off Project LD
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between text-xs text-purple-900 bg-white/70 p-2.5 rounded-lg border border-purple-200/60">
                <span className="text-[11px] font-medium">
                  <strong>Contractor Notice:</strong> LD parameters and policies are managed by the Nodal Officer / Admin. In case of LD imposition, you can submit a formal clarification and attach supporting evidence below.
                </span>
              </div>
            )}
          </div>
        );
      })()}

      {/* 1. PENDING CONTRACTOR REQUESTS & DISPUTES REVIEW CARD (FOR ADMIN / NODAL OFFICERS) */}
      {isNodalOrAdmin && auditRecords.some((r) => r.requestStatus === "PENDING" || r.requestStatus === "PENDING_ADMIN_REVIEW") && (
        <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-xl space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-amber-200 pb-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              Pending Contractor Time Extension Requests & Dispute Responses ({auditRecords.filter((r) => r.requestStatus === "PENDING" || r.requestStatus === "PENDING_ADMIN_REVIEW").length})
            </h4>
            <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold">
              Action Required
            </span>
          </div>

          <div className="space-y-3">
            {auditRecords
              .filter((r) => r.requestStatus === "PENDING" || r.requestStatus === "PENDING_ADMIN_REVIEW")
              .map((req) => (
                <div key={req.id} className="p-3.5 bg-white border border-amber-200 rounded-lg space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {req.requestedBy === "CONTRACTOR" ? "Contractor-Initiated Request" : "Imposed LD Dispute"}
                      </span>
                      <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded">
                        {req.scope === "ENTIRE_PROJECT" ? "Entire Project" : req.phase?.title ? `Phase: ${req.phase.title}` : "Specific Phase"}
                      </span>
                      {req.extensionDaysGranted > 0 && (
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                          +{req.extensionDaysGranted} Days EOT Requested
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      Submitted: {format(new Date(req.createdAt), "MMM dd, yyyy · HH:mm")}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 italic bg-slate-50 p-2 rounded border border-slate-100">
                    "{req.contractorExplanation || req.reason}"
                  </p>

                  {req.contractorDocumentUrl && (
                    <div className="text-[11px] font-medium text-blue-600 flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      <a href={req.contractorDocumentUrl} target="_blank" rel="noreferrer" className="underline hover:text-blue-800">
                        View Contractor Supporting Document Attachment
                      </a>
                    </div>
                  )}

                  {/* 4 ACTION BUTTONS */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 justify-end">
                    <button
                      onClick={() => handleAdminDecision(req.id, "APPROVED_WITHOUT_LD", "Approved time extension without LD penalty.")}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve Request (No LD)
                    </button>
                    <button
                      onClick={() => handleAdminDecision(req.id, "APPROVED_WITH_LD", "Approved time extension with LD penalty applied.")}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1"
                    >
                      <TrendingDown className="w-3.5 h-3.5" /> Approve Request (With LD)
                    </button>
                    <button
                      onClick={() => handleAdminDecision(req.id, "WAIVED", "Waived LD penalty completely upon review.")}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Waive LD
                    </button>
                    <button
                      onClick={() => handleAdminDecision(req.id, "REJECTED", "Request rejected after review.")}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Reject Request
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 2. PHASE / MILESTONE-LEVEL LD STATUS & BREAKDOWN TABLE */}
      {phases.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-2">
            <h4 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#533afd]" />
              Phase / Milestone-Level LD Status & Calculation Breakdown ({phases.length} Phases)
            </h4>
            <span className="text-[10px] text-[#64748d]">
              Configured per phase • Auto-calculates delays past completion dates
            </span>
          </div>

          <div className="border border-[#e3e8ee] rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8fafc] text-[#64748d] font-bold border-b border-[#e3e8ee]">
                  <tr>
                    <th className="p-2.5">Phase #</th>
                    <th className="p-2.5">Title</th>
                    <th className="p-2.5">Phase Value (₹)</th>
                    <th className="p-2.5">End Date</th>
                    <th className="p-2.5">Execution Status</th>
                    <th className="p-2.5">Configured LD %</th>
                    <th className="p-2.5">Calculation Basis</th>
                    <th className="p-2.5 text-right">Actions (Admin/N.O)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e3e8ee]">
                  {phases.map((p) => {
                    const isOverdue = p.plannedEnd && new Date(p.plannedEnd) < new Date() && p.status !== "COMPLETED" && p.status !== "APPROVED";
                    const activeLdRec = (auditRecords || []).find(
                      (r: any) => (r.phaseId === p.id || r.phase?.id === p.id) && (r.ldPercentage || 0) > 0 && r.ldApplied && r.requestStatus !== "WAIVED"
                    );
                    const displayLdPct = activeLdRec?.ldPercentage ?? p.customLdPercentage ?? 0;
                    const basis = activeLdRec?.ldCalculationBasis || p.ldCalculationBasis || "TOTAL_CONTRACT_VALUE";

                    return (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-2.5 font-bold text-[#0d253d]">#{p.sequenceOrder}</td>
                        <td className="p-2.5 font-semibold text-[#0d253d]">{p.title}</td>
                        <td className="p-2.5 font-mono text-slate-700 font-bold">
                          {p.phaseValue
                            ? `₹${p.phaseValue.toLocaleString("en-IN")}`
                            : p.milestones && p.milestones.length > 0 && p.milestones.some((m: any) => m.amount)
                            ? `₹${p.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0).toLocaleString("en-IN")}`
                            : "—"}
                        </td>
                        <td className="p-2.5 font-mono text-[#64748d]">
                          {p.plannedEnd ? format(new Date(p.plannedEnd), "MMM dd, yyyy") : "N/A"}
                        </td>
                        <td className="p-2.5">
                          {isOverdue || p.status === "LD_APPLICABLE" || p.status === "DELAYED" ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-mono">
                              BEHIND SCHEDULE
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {(p.status || "PENDING").replace(/_/g, " ")}
                            </span>
                          )}
                        </td>
                        <td className="p-2.5">
                          {displayLdPct > 0 ? (
                            <span className="text-[11px] font-mono font-extrabold px-2.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs">
                              {displayLdPct}% / wk
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                              No LD Imposed
                            </span>
                          )}
                        </td>
                        <td className="p-2.5 font-semibold text-[#64748d]">
                          {basis === "PHASE_VALUE" || basis === "MILESTONE_VALUE" ? (
                            <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-bold border border-indigo-200">
                              Phase Milestone Allocation (₹{(p.phaseValue || 0).toLocaleString("en-IN")})
                            </span>
                          ) : (
                            <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-semibold">
                              Total Contract Value
                            </span>
                          )}
                        </td>
                        <td className="p-2.5 text-right">
                          {isNodalOrAdmin && (
                            <div className="flex items-center gap-1.5 justify-end">
                              <button
                                onClick={() => setConfiguringPhase(p)}
                                className="px-2.5 py-1 bg-[#533afd] text-white rounded text-[10px] font-bold hover:bg-[#4434d4] transition-all cursor-pointer shadow-xs"
                              >
                                {displayLdPct > 0 ? "Edit / Impose LD" : "Configure / Impose LD"}
                              </button>
                              {displayLdPct > 0 && (
                                <button
                                  onClick={() => handleTurnOffLd(p.id)}
                                  className="px-2 py-1 bg-slate-200 text-slate-700 hover:bg-rose-100 hover:text-rose-800 rounded text-[10px] font-bold transition-all cursor-pointer border border-slate-300"
                                  title="Turn off / Remove LD for this phase"
                                >
                                  Turn Off LD
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive Modal for Phase & Milestone LD & Payment Configuration */}
          <ConfigureLdModal
            isOpen={Boolean(configuringPhase)}
            onClose={() => setConfiguringPhase(null)}
            projectId={projectId}
            phase={configuringPhase}
            contractValue={contractValue}
            onSuccess={() => {
              fetchPhases();
              fetchAuditRecords();
              if (onSuccess) onSuccess();
            }}
          />
        </div>
      )}

      {/* 3. PROACTIVE ADMIN / NODAL OFFICER EXTENSION OF TIME (EOT) & LD ORDER FORM */}
      {isNodalOrAdmin && (
        <form onSubmit={handleSubmit} className="space-y-6 pt-2 border-t border-[#e3e8ee]">
          {/* STEP 1: SELECT ORDER CLASSIFICATION */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-[#0d253d] uppercase tracking-wider block flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#533afd]" />
              1. Issue Formal Time Extension (EOT) & Liquidated Damages (LD) Order
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Option A: Force Majeure (Extension ONLY, 0 LD) */}
              <button
                type="button"
                onClick={() => setOrderCategory("FORCE_MAJEURE")}
                className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  orderCategory === "FORCE_MAJEURE"
                    ? "bg-emerald-50/80 border-emerald-500 text-emerald-950 shadow-xs ring-1 ring-emerald-500/30"
                    : "bg-white border-[#e3e8ee] text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                      <CloudRain className="w-4 h-4 text-emerald-600 shrink-0" />
                      Force Majeure
                    </span>
                    {orderCategory === "FORCE_MAJEURE" && <Check className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Natural calamity, floods, road blockage. <strong>Extension ONLY (0 LD Penalty)</strong>.
                  </p>
                </div>
                <span className="mt-2 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100/70 text-emerald-800 w-fit">
                  Pure EOT (No LD)
                </span>
              </button>

              {/* Option B: JKSPDC Departmental Delay (Extension WITHOUT LD) */}
              <button
                type="button"
                onClick={() => setOrderCategory("JKSPDC_NO_LD")}
                className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  orderCategory === "JKSPDC_NO_LD"
                    ? "bg-blue-50/80 border-blue-500 text-blue-950 shadow-xs ring-1 ring-blue-500/30"
                    : "bg-white border-[#e3e8ee] text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-blue-800">
                      <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                      JKSPDC (Without LD)
                    </span>
                    {orderCategory === "JKSPDC_NO_LD" && <Check className="w-4 h-4 text-blue-600" />}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Site handover/drawing clearance delays. <strong>Extension WITHOUT LD</strong>.
                  </p>
                </div>
                <span className="mt-2 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100/70 text-blue-800 w-fit">
                  Departmental EOT
                </span>
              </button>

              {/* Option C: JKSPDC Extension WITH LD */}
              <button
                type="button"
                onClick={() => setOrderCategory("JKSPDC_WITH_LD")}
                className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  orderCategory === "JKSPDC_WITH_LD"
                    ? "bg-amber-50/80 border-amber-500 text-amber-950 shadow-xs ring-1 ring-amber-500/30"
                    : "bg-white border-[#e3e8ee] text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                      <TrendingDown className="w-4 h-4 text-amber-600 shrink-0" />
                      JKSPDC (With LD)
                    </span>
                    {orderCategory === "JKSPDC_WITH_LD" && <Check className="w-4 h-4 text-amber-600" />}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Extension granted to avoid termination, with <strong>Contractual LD Penalty</strong>.
                  </p>
                </div>
                <span className="mt-2 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100/70 text-amber-800 w-fit">
                  EOT + LD Penalty
                </span>
              </button>

              {/* Option D: Impose LD Only (No Extension) */}
              <button
                type="button"
                onClick={() => setOrderCategory("CONTRACTOR_LD_ONLY")}
                className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  orderCategory === "CONTRACTOR_LD_ONLY"
                    ? "bg-rose-50/80 border-rose-500 text-rose-950 shadow-xs ring-1 ring-rose-500/30"
                    : "bg-white border-[#e3e8ee] text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                      <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                      Impose LD Only
                    </span>
                    {orderCategory === "CONTRACTOR_LD_ONLY" && <Check className="w-4 h-4 text-rose-600" />}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Contractor delay penalty imposed <strong>without extending schedule deadline</strong>.
                  </p>
                </div>
                <span className="mt-2 text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100/70 text-rose-800 w-fit">
                  Penalty Only
                </span>
              </button>
            </div>
          </div>

          {/* STEP 2: SELECT APPLICABILITY SCOPE */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#0d253d] uppercase tracking-wider block">
              2. Select Order Applicability Scope
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setScope("ENTIRE_PROJECT")}
                className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                  scope === "ENTIRE_PROJECT"
                    ? "bg-[#533afd]/10 border-[#533afd] text-[#533afd]"
                    : "bg-white border-[#e3e8ee] text-[#64748d] hover:bg-slate-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Globe className="w-4 h-4" /> Entire Project (Shifts Project Completion & Total Contract Value)
                </span>
                {scope === "ENTIRE_PROJECT" && <Check className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setScope("SPECIFIC_PHASE")}
                className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                  scope === "SPECIFIC_PHASE"
                    ? "bg-[#533afd]/10 border-[#533afd] text-[#533afd]"
                    : "bg-white border-[#e3e8ee] text-[#64748d] hover:bg-slate-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Layers className="w-4 h-4" /> Particular Phase / Milestone WBS
                </span>
                {scope === "SPECIFIC_PHASE" && <Check className="w-4 h-4" />}
              </button>
            </div>

            {scope === "SPECIFIC_PHASE" && (
              <div className="pt-2">
                <label className="block text-xs font-medium text-[#64748d] mb-1">Target WBS Phase</label>
                <select
                  value={selectedPhaseId}
                  onChange={(e) => setSelectedPhaseId(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-semibold text-[#0d253d]"
                >
                  {phases.map((p) => (
                    <option key={p.id} value={p.id}>
                      Phase #{p.sequenceOrder}: {p.title} ({p.status}) — Value: ₹{(p.phaseValue || 0).toLocaleString("en-IN")}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* STEP 3: DYNAMIC PARAMETERS & LIVE PREVIEW */}
          <div className="p-4 bg-[#f8fafc] border border-[#e3e8ee] rounded-xl space-y-4">
            <h4 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#533afd]" />
              Order Parameters & Financial Impact
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Parameter 1: Extension Days */}
              {orderCategory !== "CONTRACTOR_LD_ONLY" && (
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Extension Granted (+N Days)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g. 15, 30, 60 days"
                      value={extensionDays}
                      onChange={(e) => setExtensionDays(e.target.value)}
                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-bold text-emerald-700 pr-12"
                    />
                    <span className="absolute right-3 top-2 text-xs font-bold text-[#64748d]">Days</span>
                  </div>
                </div>
              )}

              {/* Parameter 2: LD Calculation Basis */}
              {(orderCategory === "JKSPDC_WITH_LD" || orderCategory === "CONTRACTOR_LD_ONLY") && scope === "SPECIFIC_PHASE" && (
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">LD Calculation Basis</label>
                  <select
                    value={ldCalculationBasis}
                    onChange={(e: any) => setLdCalculationBasis(e.target.value)}
                    className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-semibold text-[#0d253d]"
                  >
                    <option value="PHASE_VALUE">
                      Phase Allocation Value (₹{effectivePhaseVal > 0 ? effectivePhaseVal.toLocaleString("en-IN") : "0"})
                    </option>
                    <option value="TOTAL_CONTRACT_VALUE">
                      Total Project Contract Value (₹{contractValue.toLocaleString("en-IN")})
                    </option>
                  </select>
                </div>
              )}

              {/* Parameter 3: LD Rate or Custom Amount */}
              {(orderCategory === "JKSPDC_WITH_LD" || orderCategory === "CONTRACTOR_LD_ONLY") && (
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    LD Penalty Rate (% / Week)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      placeholder="Default: 0.5"
                      value={ldPercentage}
                      onChange={(e) => {
                        setLdPercentage(e.target.value);
                        setCustomLdAmount("");
                      }}
                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-bold text-rose-700 pr-16"
                    />
                    <span className="absolute right-3 top-2 text-xs font-bold text-[#64748d]">% / Wk</span>
                  </div>
                </div>
              )}
            </div>

            {/* Custom Flat Amount Option */}
            {(orderCategory === "JKSPDC_WITH_LD" || orderCategory === "CONTRACTOR_LD_ONLY") && (
              <div className="pt-1">
                <label className="block text-[11px] font-semibold text-[#64748d] mb-1">
                  Or Specify Fixed Custom Flat LD Amount (₹) [Overrides % Rate]
                </label>
                <input
                  type="number"
                  placeholder="e.g. 50000"
                  value={customLdAmount}
                  onChange={(e) => setCustomLdAmount(e.target.value)}
                  className="w-full max-w-sm bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs font-mono font-bold text-rose-800"
                />
              </div>
            )}

            {/* Live Financial & Schedule Impact Preview Card */}
            <div className="p-3.5 bg-white border border-[#e3e8ee] rounded-xl space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[#64748d] font-semibold">Base Value Used:</span>
                  <span className="font-mono font-bold text-[#0d253d]">
                    ₹{computedPreview.baseValue.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    ({scope === "SPECIFIC_PHASE" && ldCalculationBasis === "PHASE_VALUE" ? "Phase Value" : "Total Contract Value"})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[#64748d] font-semibold">Total LD Exposure:</span>
                  <span className="font-mono font-extrabold text-sm text-rose-700">
                    ₹{computedPreview.ldAmount.toLocaleString("en-IN")}
                  </span>
                  {computedPreview.isCapped && (
                    <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full border border-rose-300">
                      ⚠️ Capped at 10% Max Contractual Ceiling
                    </span>
                  )}
                </div>
              </div>

              <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-center justify-between flex-wrap gap-2">
                <span>
                  <strong>Schedule Impact:</strong>{" "}
                  {orderCategory === "CONTRACTOR_LD_ONLY"
                    ? "No deadline extension. Financial penalty applied."
                    : scope === "ENTIRE_PROJECT"
                    ? `Shifts overall contract completion by +${extensionDays || 0} day(s).`
                    : `Extends completion of Phase #${currentPhaseObj?.sequenceOrder || 1} by +${extensionDays || 0} day(s) and cascades downstream dependencies.`}
                </span>
                <span className="font-semibold text-emerald-800">
                  {orderCategory === "FORCE_MAJEURE" || orderCategory === "JKSPDC_NO_LD" ? "0 LD Penalty (Approved EOT)" : `Penalty: ₹${computedPreview.ldAmount.toLocaleString("en-IN")}`}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#64748d] mb-1">
                Official Reason, Event Justification & Contract Clause Reference
              </label>
              <textarea
                required
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Detailed justification (e.g. Flash flood on site, Site Handover delay by department, Contractor equipment breakdown, Clause 44.1)..."
                className="w-full bg-white border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d]"
              />
            </div>
          </div>

          {successMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full text-white text-xs font-bold py-3 rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm bg-[#533afd] hover:bg-[#4434d4]"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Clock className="w-4 h-4" />
            )}
            <span>
              {orderCategory === "CONTRACTOR_LD_ONLY"
                ? "Issue Formal Order: Impose Liquidated Damages (LD)"
                : orderCategory === "JKSPDC_WITH_LD"
                ? "Issue Formal Order: Grant Time Extension WITH LD Penalty"
                : "Issue Formal Order: Grant Time Extension (EOT)"}
            </span>
          </button>
        </form>
      )}
      {isContractor && (
        <div className="space-y-6 pt-2 border-t border-[#e3e8ee]">
          {/* CONTRACTOR CLARIFICATION & JUSTIFICATION ON ESTABLISHED ORDERS */}
          <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-amber-950 uppercase tracking-wider flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Submit Clarification / Justification on Established LD & EOT Orders
              </h4>
              <span className="text-[10px] bg-amber-200 text-amber-900 font-bold px-2 py-0.5 rounded-full">
                Contractor Clarification Channel
              </span>
            </div>
            <p className="text-xs text-amber-900 leading-relaxed">
              You have <strong>read-only access</strong> to established LD and Extension orders. If Liquidated Damages (LD) or an extension order has been imposed, you can submit a formal explanation, justification notes, and attach supporting documentation for company review to request LD replacement or waiver.
            </p>

            {auditRecords.length > 0 ? (
              <div className="space-y-3 pt-1">
                {auditRecords.map((rec) => (
                  <div key={rec.id} className="p-3.5 bg-white border border-amber-200/80 rounded-xl space-y-2.5 shadow-2xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900">
                          {rec.scope === "ENTIRE_PROJECT" ? "Entire Project Order" : rec.phase?.title ? `Phase: ${rec.phase.title}` : "Specific Phase Order"}
                        </span>
                        {rec.ldApplied && rec.ldAmount > 0 ? (
                          <span className="font-mono font-extrabold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                            Imposed LD: ₹{rec.ldAmount.toLocaleString("en-IN")} ({rec.ldPercentage}%/wk)
                          </span>
                        ) : rec.requestStatus === "WAIVED" ? (
                          <span className="font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                            LD Waived / Replaced
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            0 LD (Approved Extension)
                          </span>
                        )}
                        {rec.extensionDaysGranted > 0 && (
                          <span className="font-bold text-emerald-800 bg-emerald-100/60 px-2 py-0.5 rounded">
                            +{rec.extensionDaysGranted} Days EOT
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {format(new Date(rec.createdAt), "MMM dd, yyyy")}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="font-semibold text-slate-800">Admin Justification:</span> {rec.reason}
                    </div>

                    {disputeRecordId === rec.id ? (
                      <div className="space-y-2.5 pt-2 border-t border-amber-100 bg-amber-50/40 p-3 rounded-lg">
                        <label className="block text-xs font-bold text-slate-800">
                          Contractor Justification & Clarification Remarks:
                        </label>
                        <textarea
                          rows={3}
                          value={disputeExplanation}
                          onChange={(e) => setDisputeExplanation(e.target.value)}
                          placeholder="State reasons why LD should be replaced/waived (e.g. Unseasonal rain, road blockages, departmental site clearance delays, material supply chain disruption)..."
                          className="w-full bg-white border border-amber-300 rounded-lg p-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-amber-500"
                        />
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Attach Supporting Document Link / URL (e.g. Weather Report, Site Notice, Drawing Submission Link):
                          </label>
                          <input
                            type="text"
                            placeholder="https://... or site document link"
                            value={contractorDocUrl}
                            onChange={(e) => setContractorDocUrl(e.target.value)}
                            className="w-full bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-xs text-slate-900"
                          />
                        </div>
                        <div className="flex items-center gap-2 justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => setDisputeRecordId(null)}
                            className="px-3 py-1.5 bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleContractorDispute(rec.id)}
                            disabled={loading}
                            className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs disabled:opacity-50"
                          >
                            {loading ? "Submitting Clarification..." : "Submit Clarification Note & Attachments"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-100">
                        <div className="text-xs text-slate-600">
                          {rec.contractorExplanation ? (
                            <div className="text-[11px] text-blue-800 bg-blue-50/80 p-2 rounded border border-blue-200">
                              <strong>Your Clarification:</strong> "{rec.contractorExplanation}"
                              {rec.contractorDocumentUrl && (
                                <div className="mt-1">
                                  <a href={rec.contractorDocumentUrl} target="_blank" rel="noreferrer" className="text-blue-600 underline font-semibold flex items-center gap-1">
                                    <FileText className="w-3 h-3" /> Attached Document Link
                                  </a>
                                </div>
                              )}
                              <div className="text-[10px] text-slate-500 mt-1 font-mono">
                                Status: {rec.requestStatus === "PENDING_ADMIN_REVIEW" ? "Under N.O. Review" : rec.requestStatus}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              No clarification note submitted for this order yet.
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDisputeRecordId(rec.id);
                            setDisputeExplanation(rec.contractorExplanation || "");
                            setContractorDocUrl(rec.contractorDocumentUrl || "");
                          }}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 self-start sm:self-auto shadow-2xs"
                        >
                          {rec.contractorExplanation ? "Edit Clarification" : "Submit Clarification / Note"}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">No established LD or Extension orders found on this project.</p>
            )}
          </div>

          {/* CONTRACTOR TIME EXTENSION REQUEST FORM */}
          <form onSubmit={handleSubmit} className="space-y-4 p-4 bg-blue-50/50 border border-blue-200 rounded-xl">
            <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              Proactively Request Time Extension (EOT)
            </h4>
            <p className="text-xs text-blue-800">
              Submit a formal Time Extension request to the company with justification and supporting documents before or after completion date.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Requested Extension Period (Days)</label>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="e.g. 30 Days"
                  value={extensionDays}
                  onChange={(e) => setExtensionDays(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-blue-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Scope</label>
                <select
                  value={scope}
                  onChange={(e: any) => setScope(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800"
                >
                  <option value="ENTIRE_PROJECT">Entire Project Baseline</option>
                  <option value="SPECIFIC_PHASE">Specific Phase</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reason & Event Justification</label>
              <textarea
                required
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Provide detailed reasons for time extension (e.g. Heavy rainfall, Site access delay, Material delay)..."
                className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Supporting Document Reference / Link (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Weather report URL, Site notice link"
                value={contractorDocUrl}
                onChange={(e) => setContractorDocUrl(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
              Submit Official EOT Request
            </button>
          </form>
        </div>
      )}

      {/* 4. AUDIT HISTORY LOG TABLE */}
      {auditRecords.length > 0 && (
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5 border-t border-[#e3e8ee] pt-4">
            <FileText className="w-4 h-4 text-[#533afd]" />
            Contractual LD & Time Extension (EOT) Audit History Log ({auditRecords.length})
          </h4>
          <div className="border border-[#e3e8ee] rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8fafc] text-[#64748d] font-bold border-b border-[#e3e8ee]">
                  <tr>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Classification & Scope</th>
                    <th className="p-2.5">Rate (% / wk)</th>
                    <th className="p-2.5">Weekly Cost</th>
                    <th className="p-2.5">Basis</th>
                    <th className="p-2.5">Applied Total LD</th>
                    <th className="p-2.5">Extension (EOT)</th>
                    <th className="p-2.5">Reason / Justification</th>
                    <th className="p-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e3e8ee]">
                  {auditRecords.map((r) => {
                    const isPhaseScope = r.scope === "SPECIFIC_PHASE" || Boolean(r.phaseId);
                    const basisStr = r.ldCalculationBasis === "PHASE_VALUE" || r.ldCalculationBasis === "MILESTONE_VALUE" ? "Phase Allocation" : "Contract Value";
                    const baseValue = r.ldCalculationBasis === "PHASE_VALUE" && r.phaseValue > 0
                      ? r.phaseValue
                      : (r.project?.contractValue || contractValue || 0);
                    const weeklyCost = baseValue > 0 && r.ldPercentage > 0 ? (baseValue * r.ldPercentage) / 100 : 0;

                    // Classification badge helper
                    const getBadge = () => {
                      if (r.requestStatus === "WAIVED") {
                        return <span className="text-[9px] font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded">WAIVED</span>;
                      }
                      if (r.isForceMajeure || r.classification === "FORCE_MAJEURE_OR_EMPLOYER_DELAY_EOT") {
                        return <span className="text-[9px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">FORCE MAJEURE (EOT)</span>;
                      }
                      if (r.classification === "JKSPDC_DEPARTMENT_DELAY_EOT") {
                        return <span className="text-[9px] font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">JKSPDC DELAY (NO LD)</span>;
                      }
                      if (r.classification === "JKSPDC_EXTENSION_WITH_LD") {
                        return <span className="text-[9px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">EXTENSION WITH LD</span>;
                      }
                      if (r.ldApplied) {
                        return <span className="text-[9px] font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded">LD IMPOSED</span>;
                      }
                      return <span className="text-[9px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">{r.classification}</span>;
                    };

                    return (
                      <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-2.5 font-mono text-[11px] text-[#64748d]">
                          {format(new Date(r.createdAt), "MMM dd, yyyy")}
                        </td>
                        <td className="p-2.5 font-semibold text-[#0d253d]">
                          <div className="flex flex-col gap-1">
                            {getBadge()}
                            <span className="text-[10px] text-slate-600 font-normal">
                              {!isPhaseScope ? "Entire Project" : r.phase?.title ? `Phase: ${r.phase.title}` : "Specific Phase"}
                            </span>
                          </div>
                        </td>
                        <td className="p-2.5 font-mono font-extrabold text-rose-700">
                          {r.ldPercentage > 0 ? `${r.ldPercentage}% / wk` : "—"}
                        </td>
                        <td className="p-2.5 font-mono font-bold text-rose-800">
                          {weeklyCost > 0 ? `₹${weeklyCost.toLocaleString("en-IN")}/wk` : "—"}
                        </td>
                        <td className="p-2.5 text-[10px] font-semibold text-slate-700">
                          {basisStr}
                        </td>
                        <td className="p-2.5 font-mono font-extrabold">
                          {r.ldAmount > 0 ? (
                            <span className="text-rose-700 font-bold">₹{r.ldAmount.toLocaleString("en-IN")}</span>
                          ) : r.requestStatus === "WAIVED" ? (
                            <span className="text-slate-400 font-normal italic">Waived / Off</span>
                          ) : (
                            <span className="text-emerald-700 font-bold text-[10px]">₹0 (No LD)</span>
                          )}
                        </td>
                        <td className="p-2.5 font-mono font-bold text-emerald-700">
                          {r.extensionDaysGranted > 0 ? `+${r.extensionDaysGranted} Days` : "—"}
                        </td>
                        <td className="p-2.5 text-[11px] text-[#64748d] max-w-[220px]">
                          <div className="truncate font-semibold text-slate-800" title={r.reason}>
                            {r.reason}
                          </div>
                          {r.contractorExplanation && (
                            <div className="text-[10px] text-blue-700 italic truncate" title={r.contractorExplanation}>
                              Clarification: "{r.contractorExplanation}"
                            </div>
                          )}
                        </td>
                        <td className="p-2.5 text-right">
                          {isNodalOrAdmin && (r.requestStatus === "PENDING" || r.requestStatus === "PENDING_ADMIN_REVIEW") && (
                            <div className="flex items-center gap-1 justify-end flex-wrap">
                              <button
                                onClick={() => handleAdminDecision(r.id, "APPROVED_WITHOUT_LD", "Approved without LD penalty")}
                                className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold hover:bg-emerald-700 cursor-pointer"
                              >
                                Approve (No LD)
                              </button>
                              <button
                                onClick={() => handleAdminDecision(r.id, "APPROVED_WITH_LD", "Approved with LD penalty")}
                                className="px-2 py-1 bg-amber-600 text-white rounded text-[10px] font-bold hover:bg-amber-700 cursor-pointer"
                              >
                                Approve (With LD)
                              </button>
                              <button
                                onClick={() => handleAdminDecision(r.id, "WAIVED", "LD Waived / Replaced upon review")}
                                className="px-2 py-1 bg-purple-600 text-white rounded text-[10px] font-bold hover:bg-purple-700 cursor-pointer"
                              >
                                Waive / Replace LD
                              </button>
                              <button
                                onClick={() => handleAdminDecision(r.id, "REJECTED", "Rejected by Admin")}
                                className="px-2 py-1 bg-rose-600 text-white rounded text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          )}

                          {isNodalOrAdmin && r.ldApplied && r.requestStatus !== "PENDING" && r.requestStatus !== "PENDING_ADMIN_REVIEW" && (
                            <button
                              onClick={() => handleAdminDecision(r.id, "WAIVED", "LD Waived / Replaced upon review")}
                              className="px-2 py-1 bg-purple-600 text-white rounded text-[10px] font-bold hover:bg-purple-700 cursor-pointer"
                            >
                              Waive / Replace LD
                            </button>
                          )}

                          {isContractor && (
                            <button
                              type="button"
                              onClick={() => {
                                setDisputeRecordId(r.id);
                                setDisputeExplanation(r.contractorExplanation || "");
                                setContractorDocUrl(r.contractorDocumentUrl || "");
                              }}
                              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-[10px] font-bold transition-all cursor-pointer shadow-2xs"
                            >
                              {r.contractorExplanation ? "Edit Clarification" : "Submit Clarification"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
