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
} from "lucide-react";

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

  const [primaryMode, setPrimaryMode] = useState<"EOT" | "LD">("EOT");
  const [eotCause, setEotCause] = useState<"JKSPDC_DELAY_EOT" | "FORCE_MAJEURE_EOT">("JKSPDC_DELAY_EOT");
  const actionType = primaryMode === "LD" ? "LD_IMPOSITION" : eotCause;

  const [scope, setScope] = useState<"ENTIRE_PROJECT" | "SPECIFIC_PHASE">("ENTIRE_PROJECT");
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>(initialPhaseId || "");

  const [ldPercentage, setLdPercentage] = useState<string>("");
  const [customLdAmount, setCustomLdAmount] = useState<string>("");
  const [extensionDays, setExtensionDays] = useState<string>("");
  const [reason, setReason] = useState<string>("");

  const [phases, setPhases] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [auditRecords, setAuditRecords] = useState<any[]>([]);

  const [ldCalculationBasis, setLdCalculationBasis] = useState<"TOTAL_CONTRACT_VALUE" | "PHASE_VALUE">("TOTAL_CONTRACT_VALUE");
  const [phaseValue, setPhaseValue] = useState<string>("");

  // Contractor EOT Request fields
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

  // Computed LD Amount Preview
  const computedLdAmount = (() => {
    if (customLdAmount && parseFloat(customLdAmount) > 0) {
      return parseFloat(customLdAmount);
    }
    const pct = parseFloat(ldPercentage || "0") || 0;
    const baseVal =
      scope === "SPECIFIC_PHASE" && ldCalculationBasis === "PHASE_VALUE" && phaseValue && parseFloat(phaseValue) > 0
        ? parseFloat(phaseValue)
        : contractValue;
    return (baseVal * pct) / 100;
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      alert("Please enter a detailed reason / contractual reference.");
      return;
    }

    if (actionType === "LD_IMPOSITION" && !ldPercentage && !customLdAmount) {
      alert("Please enter LD percentage (%) or custom LD amount (₹).");
      return;
    }

    if ((actionType === "JKSPDC_DELAY_EOT" || actionType === "FORCE_MAJEURE_EOT") && (!extensionDays || parseInt(extensionDays) <= 0)) {
      alert("Please enter valid extension days granted (EOT Days).");
      return;
    }

    setLoading(true);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/delay-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          phaseId: scope === "SPECIFIC_PHASE" ? selectedPhaseId : undefined,
          actionType: isContractor ? "CONTRACTOR_EOT_REQUEST" : actionType,
          scope,
          ldPercentage: parseFloat(ldPercentage) || 0,
          customLdAmount: parseFloat(customLdAmount) || 0,
          extensionDays: parseInt(extensionDays) || 0,
          reason,
          ldCalculationBasis,
          phaseValue: parseFloat(phaseValue) || 0,
          requestedBy: userRole,
          contractorDocumentUrl: contractorDocUrl || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(data.message || "Delay & Extension review recorded successfully!");
        setLdPercentage("");
        setCustomLdAmount("");
        setExtensionDays("");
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

      {isNodalOrAdmin ? (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* STEP 1: SELECT ACTION CATEGORY (2 PRIMARY MODES) */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-[#0d253d] uppercase tracking-wider block">
              1. Select Action Type & Cause Classification
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Option 1: Extension of Time (EOT) */}
              <div
                onClick={() => setPrimaryMode("EOT")}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                  primaryMode === "EOT"
                    ? "bg-blue-50/80 border-blue-500 ring-2 ring-blue-500/20 text-blue-950"
                    : "bg-slate-50 border-[#e3e8ee] hover:border-slate-300 text-slate-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className={`w-5 h-5 ${primaryMode === "EOT" ? "text-blue-600" : "text-slate-400"}`} />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-900 bg-blue-100 px-2 py-0.5 rounded border border-blue-200">
                      Extension of Time (EOT)
                    </span>
                  </div>
                  {primaryMode === "EOT" && <CheckCircle2 className="w-5 h-5 text-blue-600" />}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">1. Extension of Time (EOT)</h4>
                  <p className="text-[10px] text-slate-500 mt-1">
                    JKSPDC Departmental delay or Force Majeure / Natural Disaster — extends schedule baseline without financial penalty.
                  </p>
                </div>
              </div>

              {/* Option 2: Impose Liquidated Damages (LD) */}
              <div
                onClick={() => setPrimaryMode("LD")}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                  primaryMode === "LD"
                    ? "bg-rose-50/80 border-rose-500 ring-2 ring-rose-500/20 text-rose-950"
                    : "bg-slate-50 border-[#e3e8ee] hover:border-slate-300 text-slate-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingDown className={`w-5 h-5 ${primaryMode === "LD" ? "text-rose-600" : "text-slate-400"}`} />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-900 bg-rose-100 px-2 py-0.5 rounded border border-rose-200">
                      Liquidated Damages (LD)
                    </span>
                  </div>
                  {primaryMode === "LD" && <CheckCircle2 className="w-5 h-5 text-rose-600" />}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">2. Impose Liquidated Damages (LD)</h4>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Contractor delay — impose custom LD % or financial penalty on phase value or total project contract.
                  </p>
                </div>
              </div>
            </div>

            {/* EOT Cause Sub-Selector */}
            {primaryMode === "EOT" && (
              <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2 mt-2">
                <label className="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Select EOT Cause Category:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEotCause("JKSPDC_DELAY_EOT")}
                    className={`p-3 rounded-lg border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                      eotCause === "JKSPDC_DELAY_EOT"
                        ? "bg-white border-blue-500 text-blue-900 shadow-xs ring-1 ring-blue-500/20"
                        : "bg-blue-50/40 border-blue-200 text-slate-600 hover:bg-white"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-blue-600" />
                      <span>JKSPDC Departmental Delay</span>
                    </span>
                    {eotCause === "JKSPDC_DELAY_EOT" && <Check className="w-4 h-4 text-blue-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEotCause("FORCE_MAJEURE_EOT")}
                    className={`p-3 rounded-lg border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                      eotCause === "FORCE_MAJEURE_EOT"
                        ? "bg-white border-emerald-500 text-emerald-900 shadow-xs ring-1 ring-emerald-500/20"
                        : "bg-blue-50/40 border-blue-200 text-slate-600 hover:bg-white"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <CloudRain className="w-4 h-4 text-emerald-600" />
                      <span>Force Majeure / Natural Disaster</span>
                    </span>
                    {eotCause === "FORCE_MAJEURE_EOT" && <Check className="w-4 h-4 text-emerald-600" />}
                  </button>
                </div>
              </div>
            )}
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
                  <Globe className="w-4 h-4" /> Apply to Entire Project Cost & Baseline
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
                  <Layers className="w-4 h-4" /> Apply to Specific WBS Phase / Stage
                </span>
                {scope === "SPECIFIC_PHASE" && <Check className="w-4 h-4" />}
              </button>
            </div>

            {scope === "SPECIFIC_PHASE" && (
              <div className="pt-2 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">Target WBS Phase</label>
                  <select
                    value={selectedPhaseId}
                    onChange={(e) => setSelectedPhaseId(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-semibold text-[#0d253d]"
                  >
                    {phases.map((p) => (
                      <option key={p.id} value={p.id}>
                        Phase #{p.sequenceOrder}: {p.title} ({p.status})
                      </option>
                    ))}
                  </select>
                </div>

                {primaryMode === "LD" && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <label className="text-[11px] font-bold text-slate-800 block">Phase LD Calculation Basis</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setLdCalculationBasis("TOTAL_CONTRACT_VALUE")}
                        className={`p-2 rounded text-xs font-semibold border ${
                          ldCalculationBasis === "TOTAL_CONTRACT_VALUE"
                            ? "bg-white border-[#533afd] text-[#533afd]"
                            : "bg-slate-100 border-slate-200 text-slate-600"
                        }`}
                      >
                        Total Contract Value (₹{contractValue.toLocaleString("en-IN")})
                      </button>
                      <button
                        type="button"
                        onClick={() => setLdCalculationBasis("PHASE_VALUE")}
                        className={`p-2 rounded text-xs font-semibold border ${
                          ldCalculationBasis === "PHASE_VALUE"
                            ? "bg-white border-[#533afd] text-[#533afd]"
                            : "bg-slate-100 border-slate-200 text-slate-600"
                        }`}
                      >
                        Specific Phase Value
                      </button>
                    </div>
                    {ldCalculationBasis === "PHASE_VALUE" && (
                      <input
                        type="number"
                        placeholder="Enter Phase Monetary Value (₹)"
                        value={phaseValue}
                        onChange={(e) => setPhaseValue(e.target.value)}
                        className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d]"
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* STEP 3: DYNAMIC PARAMETERS */}
          <div className="p-4 bg-[#f8fafc] border border-[#e3e8ee] rounded-xl space-y-4">
            <h4 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#533afd]" /> Dynamic Order Parameters & Calculations
            </h4>

            {actionType === "LD_IMPOSITION" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Liquidated Damages Percentage (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      placeholder="e.g. 0.10%, 0.50%, 2.5%"
                      value={ldPercentage}
                      onChange={(e) => {
                        setLdPercentage(e.target.value);
                        setCustomLdAmount("");
                      }}
                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-bold text-rose-700 pr-8"
                    />
                    <span className="absolute right-3 top-2 text-xs font-bold text-[#64748d]">%</span>
                  </div>
                  <span className="text-[10px] text-[#64748d] mt-1 block">
                    Calculates penalty on {ldCalculationBasis === "PHASE_VALUE" ? "Phase Value" : "Total Contract Value"}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Computed LD Amount Preview (₹)
                  </label>
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between text-xs">
                    <span className="font-semibold text-rose-900">Total Financial Penalty:</span>
                    <span className="font-extrabold text-rose-700 text-sm font-mono">
                      ₹{computedLdAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Extension of Time Granted (+N Days)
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

                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">Contractual Impact</label>
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-medium">
                    {scope === "ENTIRE_PROJECT"
                      ? `Extends completion date of ALL project phases by +${extensionDays || 0} days.`
                      : `Extends completion date of selected WBS phase by +${extensionDays || 0} days.`}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#64748d] mb-1">
                Official Reason, Event Justification & Contract Clause Reference
              </label>
              <textarea
                required
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Detailed justification (e.g. Flash flood on site from July 12 to Aug 02, Site Handover delay by department, Clause 44.1)..."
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
            className={`w-full text-white text-xs font-bold py-3 rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm ${
              actionType === "LD_IMPOSITION"
                ? "bg-rose-600 hover:bg-rose-700"
                : actionType === "JKSPDC_DELAY_EOT"
                ? "bg-blue-600 hover:bg-blue-700"
                : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : actionType === "LD_IMPOSITION" ? (
              <TrendingDown className="w-4 h-4" />
            ) : (
              <Clock className="w-4 h-4" />
            )}
            {loading
              ? "Registering Official Order..."
              : actionType === "LD_IMPOSITION"
              ? "Issue Formal Order: Impose Liquidated Damages (LD)"
              : actionType === "JKSPDC_DELAY_EOT"
              ? "Issue Formal Order: Grant EOT for JKSPDC Departmental Delay"
              : "Issue Formal Order: Grant EOT for Force Majeure / Natural Disaster"}
          </button>
        </form>
      ) : isContractor ? (
        <form onSubmit={handleSubmit} className="space-y-4 p-4 bg-blue-50/50 border border-blue-200 rounded-xl">
          <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            Submit Time Extension (EOT) Request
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
      ) : (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 font-medium">
          ℹ️ Time extension requests and LD orders can be managed by Contractor, Nodal Officer, and Admin.
        </div>
      )}

      {/* ACTIVE ISSUED ORDERS ROW NOTIFICATION CARD */}
      {auditRecords.length > 0 && (
        <div className="p-4 bg-slate-900 text-white rounded-xl space-y-3 shadow-md border border-slate-800">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#533afd] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-emerald-400" /> Latest Formal Order Issued & Logged
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {format(new Date(auditRecords[0].createdAt), "MMM dd, yyyy · HH:mm")}
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${
                    auditRecords[0].ldApplied
                      ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                      : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  }`}
                >
                  {auditRecords[0].classification?.replace(/_/g, " ")}
                </span>
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-bold border border-indigo-500/40">
                  {auditRecords[0].scope === "ENTIRE_PROJECT"
                    ? "Entire Project Baseline (EOT Buffer)"
                    : "Specific WBS Phase"}
                </span>
              </div>
              <p className="text-slate-300 italic text-[11px] pt-1">
                "{auditRecords[0].reason}"
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0 font-mono">
              {auditRecords[0].ldAmount > 0 && (
                <div className="bg-rose-950/80 border border-rose-500/40 px-3 py-1.5 rounded-lg text-right">
                  <span className="text-[9px] text-rose-300 uppercase block font-bold">LD Penalty</span>
                  <span className="text-sm font-extrabold text-rose-400">
                    ₹{auditRecords[0].ldAmount.toLocaleString("en-IN")}{" "}
                    {auditRecords[0].ldPercentage ? `(${auditRecords[0].ldPercentage}%)` : ""}
                  </span>
                </div>
              )}
              {auditRecords[0].extensionDaysGranted > 0 && (
                <div className="bg-emerald-950/80 border border-emerald-500/40 px-3 py-1.5 rounded-lg text-right">
                  <span className="text-[9px] text-emerald-300 uppercase block font-bold">EOT Granted</span>
                  <span className="text-sm font-extrabold text-emerald-400">
                    +{auditRecords[0].extensionDaysGranted} Days
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AUDIT LOG TABLE */}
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
                    <th className="p-2.5">Scope</th>
                    <th className="p-2.5">Classification</th>
                    <th className="p-2.5">LD %</th>
                    <th className="p-2.5">LD Amount</th>
                    <th className="p-2.5">Extension (EOT)</th>
                    <th className="p-2.5">Justification & Reference</th>
                    <th className="p-2.5 text-right">Actions / Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e3e8ee]">
                  {auditRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-2.5 font-mono text-[11px] text-[#64748d]">
                        {format(new Date(r.createdAt), "MMM dd, yyyy")}
                      </td>
                      <td className="p-2.5 font-semibold text-[#0d253d]">
                        {r.scope === "ENTIRE_PROJECT" ? (
                          <span className="text-[10px] bg-purple-50 text-purple-700 px-2 py-0.5 rounded font-bold border border-purple-200">
                            Entire Project
                          </span>
                        ) : (
                          <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-semibold">
                            {r.phase?.title ? `Phase #${r.phase.sequenceOrder}` : "Phase Specific"}
                          </span>
                        )}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`text-[9px] font-extrabold px-2 py-0.5 rounded border uppercase ${
                            r.ldApplied
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : r.classification?.includes("FORCE_MAJEURE")
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}
                        >
                          {r.classification?.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono font-bold text-rose-700">
                        {r.ldPercentage > 0 ? `${r.ldPercentage}%` : "—"}
                      </td>
                      <td className="p-2.5 font-mono font-bold text-rose-700">
                        {r.ldAmount > 0 ? `₹${r.ldAmount.toLocaleString("en-IN")}` : "—"}
                      </td>
                      <td className="p-2.5 font-mono font-bold text-emerald-700">
                        {r.extensionDaysGranted > 0 ? `+${r.extensionDaysGranted} Days` : "—"}
                      </td>
                      <td className="p-2.5 text-[11px] text-[#64748d] max-w-[220px] truncate" title={r.reason}>
                        {r.reason}
                      </td>
                      <td className="p-2.5 text-right">
                        {isNodalOrAdmin && r.requestStatus === "PENDING" && (
                          <div className="flex items-center gap-1 justify-end">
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
                              onClick={() => handleAdminDecision(r.id, "REJECTED", "Rejected by Admin")}
                              className="px-2 py-1 bg-rose-600 text-white rounded text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}

                        {isNodalOrAdmin && r.ldApplied && (
                          <button
                            onClick={() => handleAdminDecision(r.id, "WAIVED", "LD Waived by Admin review")}
                            className="px-2 py-1 bg-purple-600 text-white rounded text-[10px] font-bold hover:bg-purple-700 cursor-pointer"
                          >
                            Waive / Remove LD
                          </button>
                        )}

                        {isContractor && r.ldApplied && !r.contractorExplanation && (
                          <button
                            onClick={() => setDisputeRecordId(r.id)}
                            className="px-2 py-1 bg-amber-600 text-white rounded text-[10px] font-bold hover:bg-amber-700 cursor-pointer"
                          >
                            Submit Dispute Explanation
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
