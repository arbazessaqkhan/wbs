"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import {
  AlertTriangle,
  Clock,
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
  DollarSign,
  Zap,
  Info,
  History,
  Calendar,
  Upload,
  Paperclip,
} from "lucide-react";
import { Select } from "@/components/ui/select";

interface DelayAnalyticsPanelProps {
  projectId: string;
  phaseId?: string;
  initialPhases?: any[];
  contractValue: number;
  userRole?: string;
  onSuccess?: () => void;
}

export function DelayAnalyticsPanel({
  projectId,
  phaseId: initialPhaseId,
  initialPhases,
  contractValue,
  userRole = "ADMIN",
  onSuccess,
}: DelayAnalyticsPanelProps) {
  const isNodalOrAdmin = userRole === "NODAL_OFFICER" || userRole === "ADMIN";
  const isContractor = userRole === "CONTRACTOR";

  // Active Main Navigation Tab
  const [activeTab, setActiveTab] = useState<"EOT_SCHEDULE" | "INSTANT_FLAT_LD" | "AUDIT_LOGS">(
    isContractor ? "AUDIT_LOGS" : "EOT_SCHEDULE"
  );

  // -------------------------------------------------------------
  // MODULE 1: TIME EXTENSION (EOT) & SCHEDULE DELAY STATE
  // -------------------------------------------------------------
  const [orderCategory, setOrderCategory] = useState<"NO_LD_EOT" | "JKSPDC_WITH_LD">("NO_LD_EOT");
  const [noLdCauseType, setNoLdCauseType] = useState<"FORCE_MAJEURE" | "JKSPDC_DEPARTMENT">("FORCE_MAJEURE");
  const [scope, setScope] = useState<"ENTIRE_PROJECT" | "SPECIFIC_PHASE">("ENTIRE_PROJECT");

  const [phases, setPhases] = useState<any[]>(initialPhases || []);
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>(
    initialPhaseId || (initialPhases && initialPhases.length > 0 ? initialPhases[0].id : "")
  );
  const [phaseTitle, setPhaseTitle] = useState<string>("");
  const [phaseValue, setPhaseValue] = useState<string>("");
  const [ldCalculationBasis, setLdCalculationBasis] = useState<"TOTAL_CONTRACT_VALUE" | "PHASE_VALUE">("PHASE_VALUE");

  const [extensionDays, setExtensionDays] = useState<string>("15");
  const [ldPercentage, setLdPercentage] = useState<string>("0.5");
  const [eotReason, setEotReason] = useState<string>("");

  // -------------------------------------------------------------
  // MODULE 2: INSTANT FLAT LD PENALTY (PURE MONETARY DEDUCTION)
  // -------------------------------------------------------------
  const [flatLdAmount, setFlatLdAmount] = useState<string>("");
  const [flatLdScope, setFlatLdScope] = useState<"ENTIRE_PROJECT" | "SPECIFIC_PHASE">("ENTIRE_PROJECT");
  const [flatLdPhaseId, setFlatLdPhaseId] = useState<string>(
    initialPhaseId || (initialPhases && initialPhases.length > 0 ? initialPhases[0].id : "")
  );
  const [flatLdReason, setFlatLdReason] = useState<string>("");
  const [flatLdDocUrl, setFlatLdDocUrl] = useState<string>("");
  const [flatLdUploading, setFlatLdUploading] = useState<boolean>(false);

  // -------------------------------------------------------------
  // COMMON & AUDIT STATE
  // -------------------------------------------------------------
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [auditRecords, setAuditRecords] = useState<any[]>([]);
  const [auditFilter, setAuditFilter] = useState<"ALL" | "EOT" | "INSTANT_LD" | "DISPUTED">("ALL");

  // Contractor EOT / Dispute State
  const [contractorCategory, setContractorCategory] = useState<"FORCE_MAJEURE" | "JKSPDC_DELAY" | "UNFORESEEN_SITE">("JKSPDC_DELAY");
  const [contractorDocUrl, setContractorDocUrl] = useState<string>("");
  const [contractorDocUploading, setContractorDocUploading] = useState<boolean>(false);
  const [contractorDays, setContractorDays] = useState<string>("30");
  const [contractorReason, setContractorReason] = useState<string>("");
  const [disputeRecordId, setDisputeRecordId] = useState<string | null>(null);
  const [disputeExplanation, setDisputeExplanation] = useState<string>("");

  // Sync initialPhases prop
  useEffect(() => {
    if (initialPhases && initialPhases.length > 0) {
      setPhases(initialPhases);
      if (!selectedPhaseId || !initialPhases.some((p: any) => p.id === selectedPhaseId)) {
        setSelectedPhaseId(initialPhases[0].id);
      }
      if (!flatLdPhaseId || !initialPhases.some((p: any) => p.id === flatLdPhaseId)) {
        setFlatLdPhaseId(initialPhases[0].id);
      }
    }
  }, [initialPhases]);

  // Fetch project phases from backend
  const fetchPhases = async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/phases`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setPhases(data);
          setSelectedPhaseId((prev) => (prev && data.some((p: any) => p.id === prev) ? prev : data[0].id));
          setFlatLdPhaseId((prev) => (prev && data.some((p: any) => p.id === prev) ? prev : data[0].id));
        }
      }
    } catch (err) {
      console.error("Failed to fetch project phases", err);
    }
  };

  // Fetch audit records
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

  // Auto-sync phase properties when selectedPhaseId changes
  useEffect(() => {
    if (selectedPhaseId && phases.length > 0) {
      const p = phases.find((phase) => phase.id === selectedPhaseId);
      if (p) {
        setPhaseTitle(p.title || "");
        let val = p.phaseValue || 0;
        if (!val && p.milestones && p.milestones.length > 0) {
          val = p.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0);
        }
        setPhaseValue(val > 0 ? String(val) : "");
        if (p.customLdPercentage !== undefined && p.customLdPercentage !== null && p.customLdPercentage > 0) {
          setLdPercentage(String(p.customLdPercentage));
        } else {
          setLdPercentage("0.5");
        }
        if (p.ldCalculationBasis && p.ldCalculationBasis !== "NO_LD") {
          setLdCalculationBasis(p.ldCalculationBasis);
        } else {
          setLdCalculationBasis(val > 0 ? "PHASE_VALUE" : "TOTAL_CONTRACT_VALUE");
        }
      }
    }
  }, [selectedPhaseId, phases]);

  // Selected phase object
  const currentPhaseObj = phases.find((p) => p.id === selectedPhaseId);

  // Computed Base Value for EOT calculations
  const effectivePhaseVal =
    parseFloat(phaseValue || "0") ||
    (currentPhaseObj?.phaseValue ||
      (currentPhaseObj?.milestones &&
        currentPhaseObj.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0)) ||
      0);

  const effectiveBaseValue =
    scope === "SPECIFIC_PHASE" && ldCalculationBasis === "PHASE_VALUE" && effectivePhaseVal > 0
      ? effectivePhaseVal
      : contractValue;

  const maxCapAmount = (effectiveBaseValue * 10.0) / 100; // 10% standard contractual ceiling

  // -------------------------------------------------------------
  // EOT LIVE MATHEMATICAL PREVIEW (INDEPENDENT EXTENSION & LD PERCENTAGE)
  // -------------------------------------------------------------
  const eotPreview = (() => {
    const extDaysNum = parseInt(extensionDays || "0", 10) || 0;
    const isLdApplicable = orderCategory === "JKSPDC_WITH_LD";
    const pctNum = parseFloat(ldPercentage || "0") || 0;

    if (!isLdApplicable || pctNum <= 0) {
      return {
        ldAmount: 0,
        isCapped: false,
        days: extDaysNum,
        ratePct: 0,
        maxCapAmount,
        baseValue: effectiveBaseValue,
      };
    }

    const rawLd = (effectiveBaseValue * pctNum) / 100;
    const isCapped = rawLd > maxCapAmount;
    const finalLd = isCapped ? maxCapAmount : rawLd;

    return {
      ldAmount: Math.round(finalLd * 100) / 100,
      isCapped,
      days: extDaysNum,
      ratePct: pctNum,
      maxCapAmount,
      baseValue: effectiveBaseValue,
    };
  })();

  // -------------------------------------------------------------
  // TOTAL AUDITED LD RECOVERY CURRENT STATS
  // -------------------------------------------------------------
  const totalLdImposed = auditRecords
    .filter((r) => r.ldApplied && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED")
    .reduce((sum, r) => sum + (r.ldAmount || 0), 0);

  const totalEotDaysGranted = auditRecords
    .filter((r) => r.requestStatus !== "REJECTED")
    .reduce((sum, r) => sum + (r.extensionDaysGranted || 0), 0);

  // -------------------------------------------------------------
  // HANDLERS
  // -------------------------------------------------------------
  // 1. Submit Time Extension (EOT) Order
  const handleEotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eotReason.trim()) {
      alert("Please enter a detailed contractual justification / clause reference.");
      return;
    }

    const extDaysNum = parseInt(extensionDays || "0", 10);
    if (!extensionDays || extDaysNum === 0) {
      alert("Please enter valid extension days granted (e.g. +15 or +30 days).");
      return;
    }

    setLoading(true);
    setSuccessMsg(null);

    const applyLd = orderCategory === "JKSPDC_WITH_LD";
    const pctNum = applyLd ? parseFloat(ldPercentage || "0") || 0 : 0;
    const actionType = applyLd ? "JKSPDC_DELAY_EOT_WITH_LD" : "JKSPDC_DELAY_EOT_WITHOUT_LD";

    try {
      if (scope === "SPECIFIC_PHASE" && selectedPhaseId) {
        try {
          await fetch(`/api/projects/${projectId}/phases/${selectedPhaseId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: phaseTitle.trim() || undefined,
              phaseValue: effectivePhaseVal > 0 ? effectivePhaseVal : null,
              customLdPercentage: applyLd ? pctNum : 0,
              ldCalculationBasis,
            }),
          });
        } catch (_) {}
      }

      const res = await fetch("/api/delay-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          phaseId: scope === "SPECIFIC_PHASE" ? selectedPhaseId : undefined,
          actionType,
          noLdCauseType: orderCategory === "NO_LD_EOT" ? noLdCauseType : undefined,
          applyLd,
          scope,
          ldPercentage: pctNum,
          customLdAmount: 0,
          extensionDays: extDaysNum,
          delayDays: Math.abs(extDaysNum),
          reason: eotReason.trim(),
          ldCalculationBasis,
          phaseValue: effectivePhaseVal,
          requestedBy: userRole,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(`Time Extension Order (${extDaysNum > 0 ? "+" : ""}${extDaysNum} Days) recorded successfully!`);
        setEotReason("");
        fetchAuditRecords();
        fetchPhases();
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to submit time extension order"));
      }
    } catch (err: any) {
      alert("Submission error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // 2. Submit Instant Flat LD Penalty
  const handleInstantFlatLdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmt = parseFloat(flatLdAmount || "0");
    if (!parsedAmt || parsedAmt <= 0) {
      alert("Please enter a valid Instant Flat LD Penalty amount greater than ₹0.");
      return;
    }
    if (!flatLdReason.trim()) {
      alert("Please enter the breach reason, contractual notice, or default justification.");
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
          phaseId: flatLdScope === "SPECIFIC_PHASE" ? flatLdPhaseId : undefined,
          actionType: "INSTANT_FLAT_LD",
          applyLd: true,
          scope: flatLdScope,
          ldPercentage: 0,
          customLdAmount: parsedAmt,
          extensionDays: 0,
          delayDays: 0,
          reason: flatLdReason.trim(),
          ldCalculationBasis: flatLdScope === "SPECIFIC_PHASE" ? "PHASE_VALUE" : "TOTAL_CONTRACT_VALUE",
          requestedBy: userRole,
          contractorDocumentUrl: flatLdDocUrl.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(`⚡ Instant Flat LD Penalty of ₹${parsedAmt.toLocaleString("en-IN")} imposed successfully!`);
        setFlatLdAmount("");
        setFlatLdReason("");
        setFlatLdDocUrl("");
        fetchAuditRecords();
        fetchPhases();
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to impose instant penalty"));
      }
    } catch (err: any) {
      alert("Submission error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // 3. Contractor Proactive EOT Request
  const handleContractorEotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const daysNum = parseInt(contractorDays || "0", 10);
    if (!contractorReason.trim()) {
      alert("Please provide the justification for requesting extension.");
      return;
    }
    if (daysNum <= 0) {
      alert("Please enter requested days greater than 0.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/delay-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          actionType: "CONTRACTOR_EOT_REQUEST",
          scope: "ENTIRE_PROJECT",
          extensionDays: daysNum,
          reason: `[${contractorCategory}] ${contractorReason.trim()}`,
          contractorDocumentUrl: contractorDocUrl.trim() || undefined,
          requestedBy: "CONTRACTOR",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg("Your Time Extension (EOT) Request has been formally submitted for review!");
        setContractorReason("");
        setContractorDocUrl("");
        fetchAuditRecords();
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to submit request"));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // 4. Admin Decision on Requests & Waivers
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
        setSuccessMsg(`Order updated: ${decisionStatus}`);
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

  // 5. Contractor Dispute Clarification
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
          contractorExplanation: disputeExplanation.trim(),
          contractorDocumentUrl: contractorDocUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg("Dispute clarification note submitted to company review!");
        setDisputeRecordId(null);
        setDisputeExplanation("");
        setContractorDocUrl("");
        fetchAuditRecords();
        if (onSuccess) onSuccess();
      } else {
        alert("Error: " + (data.error || "Failed to submit clarification"));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Filtered audit records
  const filteredAuditRecords = auditRecords.filter((r) => {
    if (auditFilter === "EOT") return r.extensionDaysGranted > 0;
    if (auditFilter === "INSTANT_LD") return r.classification === "INSTANT_FLAT_LD_PENALTY" || (r.ldApplied && r.extensionDaysGranted === 0);
    if (auditFilter === "DISPUTED") return r.requestStatus === "PENDING_ADMIN_REVIEW" || Boolean(r.contractorExplanation);
    return true;
  });

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-2xl shadow-xs overflow-hidden font-sans">
      {/* HEADER BAR WITH KEY METRICS */}
      <div className="p-6 border-b border-[#e3e8ee] bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] uppercase font-mono font-bold tracking-widest bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                Official Contract Administration
              </span>
              <span className="text-[10px] uppercase font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full">
                10% Max LD Ceiling
              </span>
            </div>
            <h3 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-emerald-700" />
              Liquidated Damages (LD) & Time Extension (EOT) Management
            </h3>
            <p className="text-xs text-[#5a6b82] mt-0.5">
              Execute formal Time Extension orders with contractual weekly LD rates or impose Instant Flat penalties.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <div className="bg-[#f8fafc] border border-[#e3e8ee] px-3.5 py-2 rounded-xl text-right">
              <span className="text-[9px] uppercase font-mono text-[#5a6b82] block font-bold">Total LOA Contract</span>
              <span className="text-sm font-extrabold font-mono text-[#0d253d]">
                ₹{contractValue.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="bg-rose-50 border border-rose-200 px-3.5 py-2 rounded-xl text-right">
              <span className="text-[9px] uppercase font-mono text-rose-700 block font-bold">Total Imposed LD</span>
              <span className="text-sm font-extrabold font-mono text-rose-700">
                ₹{totalLdImposed.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-right">
              <span className="text-[9px] uppercase font-mono text-emerald-800 block font-bold">EOT Buffer</span>
              <span className="text-sm font-extrabold font-mono text-emerald-800">
                +{totalEotDaysGranted} Days
              </span>
            </div>
          </div>
        </div>

        {/* MODULAR TAB NAVIGATION */}
        <div className="flex items-center gap-2 mt-6 border-t border-[#e3e8ee] pt-4 overflow-x-auto">
          {isNodalOrAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("EOT_SCHEDULE");
                  setSuccessMsg(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === "EOT_SCHEDULE"
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Clock className="w-4 h-4 text-emerald-100" />
                <span>1. Time Extension & Schedule Delay (EOT)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("INSTANT_FLAT_LD");
                  setSuccessMsg(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === "INSTANT_FLAT_LD"
                    ? "bg-rose-700 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
                <span>2. ⚡ Instant Flat LD Penalty (Pure Penalty)</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveTab("AUDIT_LOGS");
              setSuccessMsg(null);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === "AUDIT_LOGS"
                ? "bg-emerald-700 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <History className="w-4 h-4 text-emerald-100" />
            <span>
              {isNodalOrAdmin ? "3. Order Audit Logs & Disputes" : "Contractual Orders & Clarifications"} ({auditRecords.length})
            </span>
          </button>
        </div>
      </div>

      {/* FEEDBACK BANNER */}
      {successMsg && (
        <div className="mx-6 mt-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: TIME EXTENSION (EOT) & SCHEDULE DELAY ORDERS */}
      {/* ========================================================================= */}
      {activeTab === "EOT_SCHEDULE" && isNodalOrAdmin && (
        <form onSubmit={handleEotSubmit} className="p-6">
          <fieldset disabled={loading} className="space-y-6 border-0 p-0 m-0 min-w-0">
          {/* STEP 1: EOT CLASSIFICATION */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-[#0d253d] uppercase tracking-wider block">
              1. Select Extension Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Without LD */}
              <button
                type="button"
                onClick={() => setOrderCategory("NO_LD_EOT")}
                className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  orderCategory === "NO_LD_EOT"
                    ? "bg-emerald-50/80 border-emerald-500 text-emerald-950 ring-1 ring-emerald-500/30 shadow-xs"
                    : "bg-white border-[#e3e8ee] text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                      <CloudRain className="w-4 h-4 text-emerald-600" />
                      Extension of Time (Without LD)
                    </span>
                    {orderCategory === "NO_LD_EOT" && <Check className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Excusable / departmental relief for Force Majeure or client delays. <strong>0 LD Penalty</strong>.
                  </p>
                </div>
                <span className="mt-2 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 w-fit">
                  0 LD Penalty (Approved EOT)
                </span>
              </button>

              {/* With LD */}
              <button
                type="button"
                onClick={() => setOrderCategory("JKSPDC_WITH_LD")}
                className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  orderCategory === "JKSPDC_WITH_LD"
                    ? "bg-amber-50/80 border-amber-500 text-amber-950 ring-1 ring-amber-500/30 shadow-xs"
                    : "bg-white border-[#e3e8ee] text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2 text-xs font-bold text-amber-900">
                      <TrendingDown className="w-4 h-4 text-amber-600" />
                      JKSPDC Extension (With Weekly LD Penalty)
                    </span>
                    {orderCategory === "JKSPDC_WITH_LD" && <Check className="w-4 h-4 text-amber-600" />}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Schedule extended with <strong>weekly liquidated damages penalty</strong> calculated on base value.
                  </p>
                </div>
                <span className="mt-2 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-900 w-fit">
                  EOT + Weekly Contractual LD
                </span>
              </button>
            </div>

            {/* Sub-cause for Without LD */}
            {orderCategory === "NO_LD_EOT" && (
              <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row items-center gap-2">
                <span className="text-xs font-bold text-emerald-900 shrink-0">Excusable Cause:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => setNoLdCauseType("FORCE_MAJEURE")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center justify-between transition-all ${
                      noLdCauseType === "FORCE_MAJEURE"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span>Natural Disaster / Weather (Force Majeure)</span>
                    {noLdCauseType === "FORCE_MAJEURE" && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNoLdCauseType("JKSPDC_DEPARTMENT")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center justify-between transition-all ${
                      noLdCauseType === "JKSPDC_DEPARTMENT"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span>Departmental Site Handover / Drawings</span>
                    {noLdCauseType === "JKSPDC_DEPARTMENT" && <Check className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: UNIFIED APPLICABILITY SCOPE SELECTOR */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-[#0d253d] uppercase tracking-wider block">
              2. Select Order Applicability Target (Project or Phase WBS)
            </label>
            
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Target Scope / WBS Phase</label>
                <Select
                  value={scope === "ENTIRE_PROJECT" ? "ENTIRE_PROJECT" : selectedPhaseId}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "ENTIRE_PROJECT") {
                      setScope("ENTIRE_PROJECT");
                    } else {
                      setScope("SPECIFIC_PHASE");
                      setSelectedPhaseId(val);
                    }
                  }}
                  className="w-full"
                  triggerClassName="bg-white border border-[#a8c3de] rounded-lg px-3 py-2.5 text-xs font-bold text-[#0d253d] shadow-2xs"
                  dropdownClassName="max-h-72"
                >
                  <option value="ENTIRE_PROJECT">
                    🌐 Entire Project Scope (Base Contract LOA: ₹{contractValue.toLocaleString("en-IN")})
                  </option>
                  {phases.map((p) => {
                    const val =
                      p.phaseValue ||
                      (p.milestones && p.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0)) ||
                      0;
                    return (
                      <option key={p.id} value={p.id}>
                        Phase #{p.sequenceOrder}: {p.title} ({p.status}) — Valuation Cost: ₹{val.toLocaleString("en-IN")}
                      </option>
                    );
                  })}
                </Select>
              </div>

              {scope === "SPECIFIC_PHASE" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-200">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Phase Title / Description
                    </label>
                    <input
                      type="text"
                      value={phaseTitle}
                      onChange={(e) => setPhaseTitle(e.target.value)}
                      placeholder="e.g. Conduct of CEC"
                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs text-[#0d253d] font-semibold focus:outline-none focus:border-[#047857]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Target Phase Financial Valuation (₹)
                    </label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1.5 text-xs text-slate-400 font-mono">₹</span>
                      <input
                        type="number"
                        value={phaseValue}
                        onChange={(e) => setPhaseValue(e.target.value)}
                        placeholder="e.g. 500000"
                        className="w-full bg-white border border-[#a8c3de] rounded-lg pl-6 pr-3 py-1.5 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-[#047857]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* CONTEXTUAL TRIGGER BANNER — changes based on scope selection */}
            {orderCategory === "JKSPDC_WITH_LD" && (
              <div className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium leading-relaxed ${
                scope === "ENTIRE_PROJECT"
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "bg-indigo-50 border-indigo-300 text-indigo-900"
              }`}>
                <span className="text-sm shrink-0 mt-0.5">{scope === "ENTIRE_PROJECT" ? "📅" : "📌"}</span>
                <div>
                  {scope === "ENTIRE_PROJECT" ? (
                    <>
                      <strong>Entire Project LD Trigger:</strong> This LD penalty (₹{eotPreview.ldAmount.toLocaleString("en-IN")}) will become <strong>active and deductible only after the overall project completion deadline has lapsed</strong>. The penalty accrues on the total LOA Contract Value (₹{contractValue.toLocaleString("en-IN")}) and is recovered progressively from subsequent payment disbursements.
                    </>
                  ) : (
                    <>
                      <strong>Phase-Specific LD Trigger:</strong> This LD penalty (₹{eotPreview.ldAmount.toLocaleString("en-IN")}) will become <strong>active and deductible only after Phase #{currentPhaseObj?.sequenceOrder || "selected"} ({currentPhaseObj?.title || "Selected Phase"}) deadline has lapsed</strong>. Penalty is calculated on the phase valuation (₹{effectiveBaseValue.toLocaleString("en-IN")}) and deducted from phase milestone payments.
                    </>
                  )}
                </div>
              </div>
            )}
            {orderCategory === "NO_LD_EOT" && (
              <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-900 text-xs font-medium">
                <span className="text-sm shrink-0 mt-0.5">✅</span>
                <span>
                  <strong>Extension Only (0 LD):</strong> This order grants a schedule extension of <strong>+{extensionDays || 0} day(s)</strong> to the {scope === "ENTIRE_PROJECT" ? "overall project completion date" : `Phase #${currentPhaseObj?.sequenceOrder || "selected"} deadline`}. No monetary penalty is imposed at any point.
                </span>
              </div>
            )}
          </div>

          {/* STEP 3: EOT PARAMETERS & DYNAMIC LIVE BREAKDOWN */}
          <div className="p-5 bg-gradient-to-br from-[#f8fafc] to-indigo-50/40 border border-[#e3e8ee] rounded-2xl space-y-4">
            <h4 className="text-xs font-bold text-[#0d253d] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#047857]" />
              3. Extension Parameters & Real-Time Financial Impact
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Parameter 1: Extension Days */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Schedule Extension Granted (+N Days)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 15"
                    value={extensionDays}
                    onChange={(e) => setExtensionDays(e.target.value)}
                    className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-mono font-extrabold text-emerald-700 pr-12 focus:border-[#047857]"
                  />
                  <span className="absolute right-3 top-2 text-xs font-bold text-[#64748d]">Days</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Shifts project / phase completion deadline by +{extensionDays || 0} day(s).
                </span>
              </div>

              {/* Parameter 2: LD Percentage (if With LD) */}
              {orderCategory === "JKSPDC_WITH_LD" ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Contractual LD Penalty Rate (% on Base Value)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      placeholder="e.g. 0.5"
                      value={ldPercentage}
                      onChange={(e) => setLdPercentage(e.target.value)}
                      className="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-mono font-extrabold text-rose-700 pr-12 focus:border-[#047857]"
                    />
                    <span className="absolute right-3 top-2 text-xs font-bold text-[#64748d]">%</span>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Direct penalty percentage on chosen base value (e.g. 0.5% = ₹{((effectiveBaseValue * (parseFloat(ldPercentage || "0") || 0)) / 100).toLocaleString("en-IN")}).
                  </span>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">LD Penalty Rate</label>
                  <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-bold text-emerald-800">
                    0.0% (Pure Extension / 0 LD Penalty)
                  </div>
                </div>
              )}

              {/* Parameter 3: LD Calculation Basis */}
              {scope === "SPECIFIC_PHASE" && orderCategory === "JKSPDC_WITH_LD" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">LD Calculation Basis</label>
                  <Select
                    value={ldCalculationBasis}
                    onChange={(e: any) => setLdCalculationBasis(e.target.value)}
                    className="w-full"
                    triggerClassName="bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-semibold text-[#0d253d]"
                  >
                    <option value="PHASE_VALUE">
                      Phase Valuation (₹{effectivePhaseVal > 0 ? effectivePhaseVal.toLocaleString("en-IN") : "0"})
                    </option>
                    <option value="TOTAL_CONTRACT_VALUE">
                      Total Project LOA (₹{contractValue.toLocaleString("en-IN")})
                    </option>
                  </Select>
                </div>
              )}
            </div>

            {/* LIVE FINANCIAL IMPACT CARD */}
            <div className="p-4 bg-white border border-[#e3e8ee] rounded-xl space-y-2.5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Base Calculation Value Used</span>
                  <span className="text-xs font-mono font-bold text-slate-900">
                    ₹{eotPreview.baseValue.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[10px] text-slate-500 ml-1">
                    ({scope === "SPECIFIC_PHASE" && ldCalculationBasis === "PHASE_VALUE" ? "Phase Valuation" : "Total Project Contract LOA"})
                  </span>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Calculated Liquidated Damages (LD)
                  </span>
                  <span className="text-base font-extrabold font-mono text-rose-700">
                    ₹{eotPreview.ldAmount.toLocaleString("en-IN")}
                  </span>
                  {eotPreview.isCapped && (
                    <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full border border-rose-300 ml-2">
                      ⚠️ Capped at 10% Max Contractual Ceiling
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span>
                    <strong>Schedule Impact:</strong>{" "}
                    {scope === "ENTIRE_PROJECT"
                      ? `Extends project baseline completion by +${eotPreview.days} day(s). Phase WBS schedules cascade accordingly.`
                      : `Extends Phase #${currentPhaseObj?.sequenceOrder || 1} (${currentPhaseObj?.title || "Selected Phase"}) deadline by +${eotPreview.days} day(s) and cascades downstream milestones.`}
                  </span>
                  <span className="font-mono font-bold text-indigo-700 shrink-0">
                    {eotPreview.ldAmount === 0 ? "₹0 Penalty (Pure EOT)" : `LD: ₹${eotPreview.ldAmount.toLocaleString("en-IN")}`}
                  </span>
                </div>
                {orderCategory === "JKSPDC_WITH_LD" && eotPreview.ldAmount > 0 && (
                  <div className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5">
                    <span>⏱️</span>
                    <span>
                      LD deduction of <strong>₹{eotPreview.ldAmount.toLocaleString("en-IN")}</strong> activates and begins recovery from payments <strong>only after the {scope === "ENTIRE_PROJECT" ? "overall project deadline" : `Phase #${currentPhaseObj?.sequenceOrder || ""} deadline`} is breached</strong>.
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Official Contractual Justification & Clause Reference
              </label>
              <textarea
                required
                rows={2}
                value={eotReason}
                onChange={(e) => setEotReason(e.target.value)}
                placeholder="State the official justification (e.g. Flash flood on site, departmental site handover delay, Clause 44.1)..."
                className="w-full bg-white border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d] focus:border-[#047857]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full text-white text-xs font-bold py-3 rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md bg-[#047857] hover:bg-[#065f46] disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
            <span>
              {orderCategory === "JKSPDC_WITH_LD"
                ? `Issue Formal Order: Time Extension WITH LD Penalty (₹${eotPreview.ldAmount.toLocaleString("en-IN")})`
                : "Issue Formal Order: Grant Time Extension (0 LD Penalty)"}
            </span>
          </button>
          </fieldset>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: INSTANT FLAT LD PENALTY (DEDICATED SEPARATE MODULE) */}
      {/* ========================================================================= */}
      {activeTab === "INSTANT_FLAT_LD" && isNodalOrAdmin && (
        <form onSubmit={handleInstantFlatLdSubmit} className="p-6">
          <fieldset disabled={loading} className="space-y-6 border-0 p-0 m-0 min-w-0">
          <div className="p-4 bg-rose-50/80 border border-rose-200 rounded-xl flex items-start gap-3">
            <Zap className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-rose-950 uppercase tracking-wider">
                Direct Flat Liquidated Damages (LD) Penalty Imposition
              </h4>
              <p className="text-xs text-rose-900 leading-relaxed">
                This dedicated module imposes a <strong>fixed monetary penalty amount</strong> directly onto the contractor project account. It does not alter baseline schedule dates or apply weekly multipliers.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left: Input Parameters */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Specify Flat LD Penalty Amount (₹) to Impose Immediately:
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-sm font-bold text-rose-600 font-mono">₹</span>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 50000"
                    value={flatLdAmount}
                    onChange={(e) => setFlatLdAmount(e.target.value)}
                    className="w-full bg-white border-2 border-rose-300 rounded-xl pl-8 pr-4 py-2.5 text-sm font-mono font-extrabold text-rose-900 focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Amount will be recovered from milestone payments & billing disbursements.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Penalty Target & Scope
                </label>
                <Select
                  value={flatLdScope === "ENTIRE_PROJECT" ? "ENTIRE_PROJECT" : flatLdPhaseId}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "ENTIRE_PROJECT") {
                      setFlatLdScope("ENTIRE_PROJECT");
                    } else {
                      setFlatLdScope("SPECIFIC_PHASE");
                      setFlatLdPhaseId(val);
                    }
                  }}
                  className="w-full"
                  triggerClassName="bg-white border border-[#a8c3de] rounded-lg px-3 py-2 text-xs font-bold text-[#0d253d] shadow-2xs"
                  dropdownClassName="max-h-72"
                >
                  <option value="ENTIRE_PROJECT">
                    🌐 Entire Project (General Project Account Recovery)
                  </option>
                  {phases.map((p) => {
                    const val =
                      p.phaseValue ||
                      (p.milestones && p.milestones.reduce((s: number, m: any) => s + (m.amount || 0), 0)) ||
                      0;
                    return (
                      <option key={p.id} value={p.id}>
                        Phase #{p.sequenceOrder}: {p.title} — Valuation Cost: ₹{val.toLocaleString("en-IN")}
                      </option>
                    );
                  })}
                </Select>

                {/* IMMEDIATE TRIGGER NOTICE */}
                <div className={`mt-2 flex items-start gap-2 px-3 py-2 rounded-xl border text-[11px] font-semibold leading-relaxed ${
                  flatLdScope === "ENTIRE_PROJECT"
                    ? "bg-rose-50 border-rose-300 text-rose-900"
                    : "bg-purple-50 border-purple-300 text-purple-900"
                }`}>
                  <span className="shrink-0 mt-0.5">⚡</span>
                  <span>
                    {flatLdScope === "ENTIRE_PROJECT" ? (
                      <>
                        <strong>Immediate Imposition on Entire Project:</strong> This flat penalty of ₹{(parseFloat(flatLdAmount || "0") || 0).toLocaleString("en-IN")} is imposed <strong>right now</strong>, without waiting for the project deadline to lapse. It is tagged to the overall project and recovered immediately from the next due payment disbursement.
                      </>
                    ) : (
                      <>
                        <strong>Immediate Imposition on Phase:</strong> This flat penalty of ₹{(parseFloat(flatLdAmount || "0") || 0).toLocaleString("en-IN")} is imposed <strong>right now</strong> on the selected phase, without waiting for the phase deadline to lapse. Recovery begins from the next milestone payment linked to this phase.
                      </>
                    )}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Contractual Default Reason / Notice Reference:
                </label>
                <textarea
                  required
                  rows={3}
                  value={flatLdReason}
                  onChange={(e) => setFlatLdReason(e.target.value)}
                  placeholder="State the breach reason (e.g. Failure to mobilize heavy machinery on site as per Notice #2, Substandard material quality default, Safety breach)..."
                  className="w-full bg-white border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d] focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Supporting Document / Official Notice Memo Attachment (PDF or Image):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    disabled={flatLdUploading}
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0];
                        setFlatLdUploading(true);
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          fd.append("projectId", projectId);
                          fd.append("category", "LD_NOTICE");
                          fd.append("title", `LD Notice Memo (${file.name})`);
                          const res = await fetch("/api/upload", { method: "POST", body: fd });
                          if (res.ok) {
                            const data = await res.json();
                            setFlatLdDocUrl(data.fileUrl);
                          }
                        } catch (err) {
                          console.error(err);
                        } finally {
                          setFlatLdUploading(false);
                        }
                      }
                    }}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-300 rounded-lg p-1.5 bg-white cursor-pointer"
                  />
                </div>
                {flatLdUploading && (
                  <p className="text-[11px] text-[#0077b6] flex items-center gap-1 mt-1 font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" /> Uploading document...
                  </p>
                )}
                {flatLdDocUrl && !flatLdUploading && (
                  <p className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Attached: <a href={flatLdDocUrl} target="_blank" rel="noreferrer" className="underline font-mono">{flatLdDocUrl}</a>
                  </p>
                )}
              </div>
            </div>

            {/* Right: Live Impact Summary */}
            <div className="p-5 bg-[#f8fafc] border border-slate-200 rounded-2xl space-y-4 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  Financial Impact & Billing Ledger Preview
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Review the updated financial recovery parameters before formal issuance.
                </p>

                <div className="space-y-3 mt-4">
                  <div className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between">
                    <span className="text-xs text-slate-600 font-semibold">Total LOA Contract Value:</span>
                    <span className="text-xs font-mono font-bold text-slate-900">
                      ₹{contractValue.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between">
                    <span className="text-xs text-slate-600 font-semibold">Current Total LD Deductions:</span>
                    <span className="text-xs font-mono font-bold text-slate-700">
                      ₹{totalLdImposed.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between">
                    <span className="text-xs text-rose-900 font-bold">New Penalty Being Added:</span>
                    <span className="text-sm font-mono font-extrabold text-rose-700">
                      + ₹{(parseFloat(flatLdAmount || "0") || 0).toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-900 text-white rounded-xl flex items-center justify-between">
                    <span className="text-xs font-bold">Total Imposed LD After Order:</span>
                    <span className="text-sm font-mono font-extrabold text-amber-300">
                      ₹{(totalLdImposed + (parseFloat(flatLdAmount || "0") || 0)).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !flatLdAmount || parseFloat(flatLdAmount) <= 0}
                className="w-full text-white text-xs font-bold py-3 rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />}
                <span>
                  ⚡ Impose Instant LD Penalty (₹{(parseFloat(flatLdAmount || "0") || 0).toLocaleString("en-IN")}) Right Now
                </span>
              </button>
            </div>
          </div>
          </fieldset>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: AUDIT TRAIL, LOGS & CONTRACTOR DISPUTE CHANNEL */}
      {/* ========================================================================= */}
      {activeTab === "AUDIT_LOGS" && (
        <div className="p-6 space-y-6">
          {/* CONTRACTOR REQUEST CHANNEL (IF LOGGED IN AS CONTRACTOR) */}
          {isContractor && (
            <div className="space-y-6">
              <form onSubmit={handleContractorEotSubmit} className="p-5 bg-blue-50/60 border border-blue-200 rounded-2xl">
                <fieldset disabled={loading} className="space-y-4 border-0 p-0 m-0 min-w-0">
                <div className="flex items-center justify-between border-b border-blue-200 pb-3">
                  <h4 className="text-xs font-bold text-blue-950 uppercase tracking-wider flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-600" />
                    Proactively Submit Time Extension (EOT) Request
                  </h4>
                  <span className="text-[10px] bg-blue-200 text-blue-900 font-bold px-2 py-0.5 rounded-full">
                    Contractor Submission
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Requested Days (+N)</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={contractorDays}
                      onChange={(e) => setContractorDays(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-blue-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Delay Category</label>
                    <Select
                      value={contractorCategory}
                      onChange={(e: any) => setContractorCategory(e.target.value)}
                      className="w-full"
                      triggerClassName="bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800"
                    >
                      <option value="FORCE_MAJEURE">Natural Disaster / Unseasonal Weather (Force Majeure)</option>
                      <option value="JKSPDC_DELAY">Departmental Site Handover / Clearances / Drawing Delay</option>
                      <option value="UNFORESEEN_SITE">Unforeseen Geological / Physical Site Obstacle</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Justification & Detailed Reason</label>
                  <textarea
                    required
                    rows={2}
                    value={contractorReason}
                    onChange={(e) => setContractorReason(e.target.value)}
                    placeholder="Describe the causes for requesting extension..."
                    className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Supporting Document / Weather Report Attachment (PDF or Image, Optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                      disabled={contractorDocUploading}
                      onChange={async (e) => {
                        if (e.target.files && e.target.files[0]) {
                          const file = e.target.files[0];
                          setContractorDocUploading(true);
                          try {
                            const fd = new FormData();
                            fd.append("file", file);
                            fd.append("projectId", projectId);
                            fd.append("category", "DELAY_EVIDENCE");
                            fd.append("title", `Delay Evidence (${file.name})`);
                            const res = await fetch("/api/upload", { method: "POST", body: fd });
                            if (res.ok) {
                              const data = await res.json();
                              setContractorDocUrl(data.fileUrl);
                            }
                          } catch (err) {
                            console.error(err);
                          } finally {
                            setContractorDocUploading(false);
                          }
                        }
                      }}
                      className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-300 rounded-lg p-1.5 bg-white cursor-pointer"
                    />
                  </div>
                  {contractorDocUploading && (
                    <p className="text-[11px] text-[#0077b6] flex items-center gap-1 mt-1 font-medium">
                      <Loader2 className="w-3 h-3 animate-spin" /> Uploading report...
                    </p>
                  )}
                  {contractorDocUrl && !contractorDocUploading && (
                    <p className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Attached: <a href={contractorDocUrl} target="_blank" rel="noreferrer" className="underline font-mono">{contractorDocUrl}</a>
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
                  Submit Formal Time Extension Request
                </button>
                </fieldset>
              </form>
            </div>
          )}

          {/* AUDIT LOG TABLE & FILTERS */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h4 className="text-xs font-bold text-[#0d253d] uppercase tracking-wider flex items-center gap-2">
                <History className="w-4 h-4 text-[#047857]" />
                Official Order History & Contractual Audit Trail ({filteredAuditRecords.length})
              </h4>

              {/* Filter Chips */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setAuditFilter("ALL")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    auditFilter === "ALL" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  All ({auditRecords.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAuditFilter("EOT")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    auditFilter === "EOT" ? "bg-emerald-700 text-white" : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  }`}
                >
                  Time Extensions ({auditRecords.filter((r) => r.extensionDaysGranted > 0).length})
                </button>
                <button
                  type="button"
                  onClick={() => setAuditFilter("INSTANT_LD")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    auditFilter === "INSTANT_LD" ? "bg-rose-700 text-white" : "bg-rose-50 text-rose-800 hover:bg-rose-100"
                  }`}
                >
                  Instant LD ({auditRecords.filter((r) => r.classification === "INSTANT_FLAT_LD_PENALTY" || (r.ldApplied && r.extensionDaysGranted === 0)).length})
                </button>
                <button
                  type="button"
                  onClick={() => setAuditFilter("DISPUTED")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    auditFilter === "DISPUTED" ? "bg-amber-700 text-white" : "bg-amber-50 text-amber-900 hover:bg-amber-100"
                  }`}
                >
                  Disputed ({auditRecords.filter((r) => r.requestStatus === "PENDING_ADMIN_REVIEW" || Boolean(r.contractorExplanation)).length})
                </button>
              </div>
            </div>

            {filteredAuditRecords.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                No orders matching the selected filter found.
              </div>
            ) : (
              <div className="border border-[#e3e8ee] rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f8fafc] text-[#64748d] font-bold border-b border-[#e3e8ee]">
                      <tr>
                        <th className="p-3">Order Date</th>
                        <th className="p-3">Order Classification</th>
                        <th className="p-3">Scope / Target</th>
                        <th className="p-3">Extension</th>
                        <th className="p-3">LD Amount Imposed</th>
                        <th className="p-3">Contractual Reason & Remarks</th>
                        <th className="p-3 text-right">Management</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e3e8ee]">
                      {filteredAuditRecords.map((r) => {
                        const isPhase = r.scope === "SPECIFIC_PHASE" || Boolean(r.phaseId);

                        // Badge classification helper
                        const getBadge = () => {
                          if (r.requestStatus === "WAIVED") {
                            return <span className="text-[9px] font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded">WAIVED</span>;
                          }
                          if (r.classification === "INSTANT_FLAT_LD_PENALTY") {
                            return <span className="text-[9px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded">⚡ INSTANT FLAT LD</span>;
                          }
                          if (r.isForceMajeure || r.classification === "FORCE_MAJEURE_OR_EMPLOYER_DELAY_EOT") {
                            return <span className="text-[9px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">FORCE MAJEURE (0 LD)</span>;
                          }
                          if (r.classification === "JKSPDC_DEPARTMENT_DELAY_EOT") {
                            return <span className="text-[9px] font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">DEPT DELAY (0 LD)</span>;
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
                            <td className="p-3 font-mono text-[11px] text-[#64748d] whitespace-nowrap">
                              {format(new Date(r.createdAt), "MMM dd, yyyy")}
                            </td>
                            <td className="p-3">{getBadge()}</td>
                            <td className="p-3 font-semibold text-[#0d253d]">
                              {!isPhase ? "Entire Project" : r.phase?.title ? `Phase: ${r.phase.title}` : "Specific Phase"}
                            </td>
                            <td className="p-3 font-mono font-bold text-emerald-700 whitespace-nowrap">
                              {r.extensionDaysGranted > 0 ? `+${r.extensionDaysGranted} Days` : "—"}
                            </td>
                            <td className="p-3 font-mono font-extrabold whitespace-nowrap">
                              {r.ldAmount > 0 ? (
                                <span className="text-rose-700 font-bold">₹{r.ldAmount.toLocaleString("en-IN")}</span>
                              ) : r.requestStatus === "WAIVED" ? (
                                <span className="text-slate-400 font-normal italic">Waived</span>
                              ) : (
                                <span className="text-emerald-700 font-bold text-[10px]">₹0 (No Penalty)</span>
                              )}
                            </td>
                            <td className="p-3 text-[11px] text-slate-700 max-w-[260px]">
                              <div className="font-semibold text-slate-900 truncate" title={r.reason}>
                                {r.reason}
                              </div>
                              {r.contractorExplanation && (
                                <div className="text-[10px] text-blue-700 italic truncate mt-0.5" title={r.contractorExplanation}>
                                  Clarification: "{r.contractorExplanation}"
                                </div>
                              )}
                              {r.contractorDocumentUrl && (
                                <a
                                  href={r.contractorDocumentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10px] text-blue-600 underline font-semibold block mt-0.5"
                                >
                                  View Document Attachment
                                </a>
                              )}
                            </td>
                            <td className="p-3 text-right">
                              {isNodalOrAdmin && (
                                <div className="flex items-center gap-1.5 justify-end flex-wrap">
                                  {r.ldApplied && r.requestStatus !== "WAIVED" && (
                                    <button
                                      type="button"
                                      onClick={() => handleAdminDecision(r.id, "WAIVED", "LD Waived / Replaced upon review")}
                                      className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-[10px] font-bold cursor-pointer shadow-2xs"
                                    >
                                      Waive LD
                                    </button>
                                  )}
                                  {(r.requestStatus === "PENDING" || r.requestStatus === "PENDING_ADMIN_REVIEW") && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleAdminDecision(r.id, "APPROVED_WITHOUT_LD", "Approved without LD penalty")}
                                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold cursor-pointer"
                                      >
                                        Approve (0 LD)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleAdminDecision(r.id, "REJECTED", "Rejected by Admin")}
                                        className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold cursor-pointer"
                                      >
                                        Reject
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}

                              {isContractor && (
                                <div>
                                  {disputeRecordId === r.id ? (
                                    <div className="space-y-2 text-left bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                                      <textarea
                                        rows={2}
                                        disabled={loading}
                                        value={disputeExplanation}
                                        onChange={(e) => setDisputeExplanation(e.target.value)}
                                        placeholder="Enter contractor justification..."
                                        className="w-full bg-white border border-amber-300 rounded p-1.5 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                                      />
                                      <div className="flex items-center gap-1.5 justify-end">
                                        <button
                                          type="button"
                                          disabled={loading}
                                          onClick={() => setDisputeRecordId(null)}
                                          className="px-2 py-1 bg-slate-200 text-slate-700 rounded text-[10px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          type="button"
                                          disabled={loading}
                                          onClick={() => handleContractorDispute(r.id)}
                                          className="px-2 py-1 bg-amber-600 text-white rounded text-[10px] font-bold cursor-pointer flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                          {loading && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                                          <span>{loading ? "Submitting..." : "Submit"}</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDisputeRecordId(r.id);
                                        setDisputeExplanation(r.contractorExplanation || "");
                                      }}
                                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-[10px] font-bold cursor-pointer shadow-2xs"
                                    >
                                      {r.contractorExplanation ? "Edit Clarification" : "Submit Clarification"}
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}
