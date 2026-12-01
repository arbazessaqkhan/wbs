"use client";

import React, { useState, useEffect } from "react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";
import {
  Clock,
  AlertTriangle,
  FileText,
  ShieldCheck,
  ShieldAlert,
  Layers,
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  HelpCircle,
  IndianRupee,
  Calendar,
  Building2,
  FileCheck,
  TrendingUp,
  AlertCircle,
  Eye,
  FileSpreadsheet,
  Check,
  ArrowUpRight,
  ArrowDownRight,
  History,
  Lock,
} from "lucide-react";

interface ContractAdminWorkspaceProps {
  project: any;
  userRole: string;
  onRefresh?: () => void;
}

export function ContractAdministrationWorkspace({
  project,
  userRole,
  onRefresh,
}: ContractAdminWorkspaceProps) {
  const [subTab, setSubTab] = useState<
    "delays" | "eot" | "ld" | "variations" | "securities"
  >("delays");

  // Data states
  const [delays, setDelays] = useState<any[]>([]);
  const [eots, setEots] = useState<any[]>([]);
  const [lds, setLds] = useState<any[]>([]);
  const [liveLdAlert, setLiveLdAlert] = useState<any>(null);
  const [variations, setVariations] = useState<any[]>([]);
  const [securities, setSecurities] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Modals
  const [recordDelayModalOpen, setRecordDelayModalOpen] = useState(false);
  const [reviewDelayModalOpen, setReviewDelayModalOpen] = useState(false);
  const [selectedDelay, setSelectedDelay] = useState<any>(null);

  const [submitEotModalOpen, setSubmitEotModalOpen] = useState(false);
  const [scrutinyEotModalOpen, setScrutinyEotModalOpen] = useState(false);
  const [approveEotModalOpen, setApproveEotModalOpen] = useState(false);
  const [selectedEot, setSelectedEot] = useState<any>(null);

  const [createLdModalOpen, setCreateLdModalOpen] = useState(false);
  const [representLdModalOpen, setRepresentLdModalOpen] = useState(false);
  const [approveLdModalOpen, setApproveLdModalOpen] = useState(false);
  const [attachLdModalOpen, setAttachLdModalOpen] = useState(false);
  const [selectedLd, setSelectedLd] = useState<any>(null);

  const [createVoModalOpen, setCreateVoModalOpen] = useState(false);
  const [scrutinyVoModalOpen, setScrutinyVoModalOpen] = useState(false);
  const [approveVoModalOpen, setApproveVoModalOpen] = useState(false);
  const [selectedVo, setSelectedVo] = useState<any>(null);

  const [registerBgModalOpen, setRegisterBgModalOpen] = useState(false);
  const [renewBgModalOpen, setRenewBgModalOpen] = useState(false);
  const [amendBgModalOpen, setAmendBgModalOpen] = useState(false);
  const [invokeBgModalOpen, setInvokeBgModalOpen] = useState(false);
  const [releaseBgModalOpen, setReleaseBgModalOpen] = useState(false);
  const [selectedBg, setSelectedBg] = useState<any>(null);

  // Form states
  const [delayTitle, setDelayTitle] = useState("");
  const [delayDesc, setDelayDesc] = useState("");
  const [delayStart, setDelayStart] = useState("");
  const [delayEnd, setDelayEnd] = useState("");
  const [delayCause, setDelayCause] = useState("WEATHER_FLOOD");
  const [delayClass, setDelayClass] = useState("UNDETERMINED_DISPUTED");
  const [delayParty, setDelayParty] = useState("");
  const [delayImpact, setDelayImpact] = useState("0");
  const [reviewRemarks, setReviewRemarks] = useState("");

  const [eotRequestedDays, setEotRequestedDays] = useState("30");
  const [eotJustification, setEotJustification] = useState("");
  const [eotClause, setEotClause] = useState("GCC Clause 34 / Extension of Time");
  const [eotApprovedDays, setEotApprovedDays] = useState("30");
  const [eotDecisionRef, setEotDecisionRef] = useState("");
  const [eotDelegationRef, setEotDelegationRef] = useState("JKSPDC/CE/EOT/2026/04");
  const [eotDecisionRemarks, setEotDecisionRemarks] = useState("");

  const [ldClause, setLdClause] = useState("GCC Clause 32.1 / Liquidated Damages for Delay");
  const [ldDays, setLdDays] = useState("14");
  const [ldExcluded, setLdExcluded] = useState("0");
  const [ldConcurrent, setLdConcurrent] = useState("0");
  const [ldRate, setLdRate] = useState("0.005");
  const [ldCap, setLdCap] = useState("10.0");
  const [ldContractorReply, setLdContractorReply] = useState("");
  const [ldApprovedAmount, setLdApprovedAmount] = useState("");
  const [ldSanctionRef, setLdSanctionRef] = useState("");
  const [ldDelegationRef, setLdDelegationRef] = useState("JKSPDC/MD/SANCTION/2026/09");
  const [ldTargetBillId, setLdTargetBillId] = useState("");

  const [voTitle, setVoTitle] = useState("");
  const [voReason, setVoReason] = useState("");
  const [voJustification, setVoJustification] = useState("");
  const [voClause, setVoClause] = useState("GCC Clause 40 / Variations and Deviations");
  const [voTimeImpact, setVoTimeImpact] = useState("0");
  const [voItems, setVoItems] = useState<any[]>([
    {
      itemAction: "REVISE_QUANTITY_RATE",
      itemNumber: "BOQ-01",
      description: "Additional Excavation and Foundation Stabilisation",
      unit: "cum",
      originalQuantity: 100,
      revisedQuantity: 150,
      originalRate: 5000,
      revisedRate: 5000,
    },
  ]);
  const [voOrderRef, setVoOrderRef] = useState("");
  const [voDelegationRef, setVoDelegationRef] = useState("JKSPDC/BOARD/DELEGATION/2026/01");

  const [bgNumber, setBgNumber] = useState("");
  const [bgBank, setBgBank] = useState("");
  const [bgBranch, setBgBranch] = useState("");
  const [bgCategory, setBgCategory] = useState("PERFORMANCE_BG");
  const [bgAmount, setBgAmount] = useState("");
  const [bgIssueDate, setBgIssueDate] = useState("");
  const [bgExpiryDate, setBgExpiryDate] = useState("");
  const [bgClaimExpiryDate, setBgClaimExpiryDate] = useState("");
  const [bgObligation, setBgObligation] = useState("Performance Security for Contract Execution");
  const [bgNewExpiry, setBgNewExpiry] = useState("");
  const [bgNewClaim, setBgNewClaim] = useState("");
  const [bgNewAmount, setBgNewAmount] = useState("");
  const [bgOrderRef, setBgOrderRef] = useState("");
  const [bgDelegationRef, setBgDelegationRef] = useState("JKSPDC/CE/DELEGATION/2026/03");

  const isContractor = userRole === "CONTRACTOR";
  const isOfficer = ["NODAL_OFFICER", "ADMIN", "MANAGEMENT", "FINANCE_OFFICER"].includes(userRole);

  const fetchContractAdminData = async () => {
    setLoading(true);
    try {
      const [dRes, eRes, lRes, vRes, sRes] = await Promise.all([
        fetch(`/api/projects/${project.id}/contract-admin/delays`),
        fetch(`/api/projects/${project.id}/contract-admin/eot`),
        fetch(`/api/projects/${project.id}/contract-admin/ld`),
        fetch(`/api/projects/${project.id}/contract-admin/variations`),
        fetch(`/api/projects/${project.id}/contract-admin/securities`),
      ]);

      if (dRes.ok) setDelays(await dRes.json());
      if (eRes.ok) setEots(await eRes.json());
      if (lRes.ok) {
        const lData = await lRes.json();
        setLds(lData.assessments || []);
        setLiveLdAlert(lData.liveExposureAlert || null);
      }
      if (vRes.ok) setVariations(await vRes.json());
      if (sRes.ok) setSecurities(await sRes.json());
    } catch (err) {
      console.error("Failed to fetch contract admin data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContractAdminData();
  }, [project.id]);

  // Aggregate stats
  const totalApprovedEot = eots
    .filter((e) => e.decision === "APPROVED" || e.decision === "PARTLY_APPROVED")
    .reduce((sum, e) => sum + (e.approvedExtensionDays || 0), 0);

  const approvedLdTotal = lds
    .filter((l) => l.decisionStatus === "APPROVED")
    .reduce((sum, l) => sum + (l.approvedLdAmount || 0), 0);

  const approvedVoTotal = variations
    .filter((v) => v.status === "APPROVED" || v.status === "RATIFIED")
    .reduce((sum, v) => sum + (v.financialImpact || 0), 0);

  const activeSecuritiesTotal = securities
    .filter((s) => s.evaluation?.status === "ACTIVE" || s.evaluation?.status === "EXTENDED" || s.evaluation?.status === "AMENDED")
    .reduce((sum, s) => sum + (s.evaluation?.activeAmountRupees || s.amount || 0), 0);

  const expiringSoonCount = securities.filter((s) => s.evaluation?.isExpiringSoon30Days).length;

  return (
    <div className="space-y-6">
      {/* Contract Administration KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Metric 1: Contract Completion Date */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/70">
              {totalApprovedEot > 0 ? `+${totalApprovedEot}d EOT` : "Original Date"}
            </span>
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 tracking-tight">
              {project.contractualCompletionDate
                ? format(new Date(project.contractualCompletionDate), "dd MMM yyyy")
                : "Not Established"}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Contractual Completion Date</div>
          </div>
          <div className="text-[10px] text-slate-400 mt-2">
            Original: {project.commencementDate ? format(new Date(project.commencementDate), "dd MMM yyyy") : "N/A"}
          </div>
        </div>

        {/* Metric 2: Delay Events */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/70">
              {delays.filter((d) => d.delayClassification === "CONTRACTOR_ATTRIBUTABLE").length} Contractor
            </span>
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 tracking-tight">
              {delays.length} <span className="text-xs font-normal text-slate-500">Events</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Recorded Delay Events</div>
          </div>
          <div className="text-[10px] text-slate-400 mt-2">
            {delays.filter((d) => d.delayClassification === "JKSPDC_ATTRIBUTABLE").length} JKSPDC • {delays.filter((d) => d.delayClassification === "FORCE_MAJEURE").length} Force Majeure
          </div>
        </div>

        {/* Metric 3: Liquidated Damages */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              Cap {project.maxLdPercentage || 10}%
            </span>
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 tracking-tight">
              ₹{approvedLdTotal.toLocaleString("en-IN")}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Authorised LD Sanctioned</div>
          </div>
          <div className="text-[10px] text-rose-600 mt-2 font-medium">
            Potential Alert: ₹{(liveLdAlert?.calculatedPotentialLdAmount || 0).toLocaleString("en-IN")}
          </div>
        </div>

        {/* Metric 4: Variations & Value */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-[#0077b6] border border-sky-200/70">
              {variations.filter((v) => v.status === "APPROVED" || v.status === "RATIFIED").length} Approved
            </span>
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 tracking-tight">
              {approvedVoTotal >= 0 ? "+" : ""}₹{approvedVoTotal.toLocaleString("en-IN")}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Approved Scope Impact</div>
          </div>
          <div className="text-[10px] text-slate-400 mt-2">
            Authorised Value: ₹{(project.contractValue || 0).toLocaleString("en-IN")}
          </div>
        </div>

        {/* Metric 5: Securities & BGs */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            {expiringSoonCount > 0 ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70">
                {expiringSoonCount} Expiring Soon
              </span>
            ) : (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                Active & Valid
              </span>
            )}
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 tracking-tight">
              ₹{activeSecuritiesTotal.toLocaleString("en-IN")}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Active Security Value</div>
          </div>
          <div className="text-[10px] text-slate-400 mt-2">
            {securities.length} Instruments Tracked
          </div>
        </div>
      </div>

      {/* Contract Administration Subtabs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2 overflow-x-auto">
            {[
              { id: "delays", label: "Delay Register", icon: AlertTriangle, count: delays.length },
              { id: "eot", label: "Extension of Time (EOT)", icon: Clock, count: eots.length },
              { id: "ld", label: "Liquidated Damages (LD)", icon: IndianRupee, count: lds.length },
              { id: "variations", label: "Variations & Change Orders", icon: FileSpreadsheet, count: variations.length },
              { id: "securities", label: "Securities & BG Lifecycle", icon: ShieldCheck, count: securities.length },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSubTab(tab.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? "bg-[#0077b6] text-white shadow-xs"
                      : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        isActive ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            onClick={fetchContractAdminData}
            disabled={loading}
            className="border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* ============================================================== */}
        {/* SUBTAB 1: DELAY REGISTER */}
        {/* ============================================================== */}
        {subTab === "delays" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Contractual Delay Event Register
                </h3>
                <p className="text-xs text-slate-500">
                  Comprehensive record of delay events, causal analysis, party attribution, and technical review.
                </p>
              </div>

              <button
                onClick={() => setRecordDelayModalOpen(true)}
                className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Record Delay Event
              </button>
            </div>

            {delays.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-100 rounded-xl text-xs text-slate-500">
                No delay events recorded for this contract package yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200/80">
                    <tr>
                      <th className="py-2.5 px-3">Delay Ref</th>
                      <th className="py-2.5 px-3">Event Title & Cause</th>
                      <th className="py-2.5 px-3">Period</th>
                      <th className="py-2.5 px-3">Classification & Attribution</th>
                      <th className="py-2.5 px-3">Impact</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {delays.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-900">{d.delayRef}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{d.title}</div>
                          <div className="text-[11px] text-slate-500">{d.causeCategory.replace("_", " ")}</div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {format(new Date(d.eventStartDate), "dd MMM yyyy")}
                          {d.eventEndDate ? ` to ${format(new Date(d.eventEndDate), "dd MMM yyyy")}` : " (Ongoing)"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              d.delayClassification === "CONTRACTOR_ATTRIBUTABLE"
                                ? "bg-rose-50 text-rose-700 border border-rose-200/70"
                                : d.delayClassification === "JKSPDC_ATTRIBUTABLE"
                                ? "bg-blue-50 text-[#0077b6] border border-blue-200/70"
                                : d.delayClassification === "FORCE_MAJEURE"
                                ? "bg-purple-50 text-purple-700 border border-purple-200/70"
                                : "bg-amber-50 text-amber-700 border border-amber-200/70"
                            }`}
                          >
                            {d.delayClassification.replace("_", " ")}
                          </span>
                          {d.responsibleParty && (
                            <div className="text-[10px] text-slate-500 mt-0.5">Party: {d.responsibleParty}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">{d.potentialImpactDays} days</td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {d.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => {
                              setSelectedDelay(d);
                              setReviewRemarks(d.reviewingOfficerRemarks || "");
                              setReviewDelayModalOpen(true);
                            }}
                            className="text-[#0077b6] hover:text-[#005f92] font-semibold text-xs cursor-pointer"
                          >
                            Review / Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBTAB 2: EXTENSION OF TIME (EOT) */}
        {/* ============================================================== */}
        {subTab === "eot" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-purple-600" />
                  Extension of Time (EOT) Management
                </h3>
                <p className="text-xs text-slate-500">
                  Application scrutiny, recommendations, and formal sanction of contractual time extensions.
                </p>
              </div>

              <button
                onClick={() => setSubmitEotModalOpen(true)}
                className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Submit EOT Request
              </button>
            </div>

            {eots.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-100 rounded-xl text-xs text-slate-500">
                No Extension of Time (EOT) requests submitted for this package.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200/80">
                    <tr>
                      <th className="py-2.5 px-3">EOT Ref</th>
                      <th className="py-2.5 px-3">Application Type & Date</th>
                      <th className="py-2.5 px-3">Requested Days</th>
                      <th className="py-2.5 px-3">Approved Days</th>
                      <th className="py-2.5 px-3">Revised Completion Date</th>
                      <th className="py-2.5 px-3">Decision Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {eots.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-900">{e.eotRef}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{e.submissionType.replace("_", " ")}</div>
                          <div className="text-[11px] text-slate-500">{format(new Date(e.receivedDate), "dd MMM yyyy")}</div>
                        </td>
                        <td className="py-2.5 px-3 font-medium">{e.requestedExtensionDays} days</td>
                        <td className="py-2.5 px-3 font-bold text-purple-700">
                          {e.approvedExtensionDays > 0 ? `+${e.approvedExtensionDays} days` : "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          {e.revisedContractualCompletionDate
                            ? format(new Date(e.revisedContractualCompletionDate), "dd MMM yyyy")
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              e.decision === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                                : e.decision === "PARTLY_APPROVED"
                                ? "bg-amber-50 text-amber-700 border border-amber-200/70"
                                : e.decision === "REJECTED"
                                ? "bg-rose-50 text-rose-700 border border-rose-200/70"
                                : "bg-sky-50 text-[#0077b6] border border-sky-200/70"
                            }`}
                          >
                            {e.decision === "PENDING" ? e.status : e.decision}
                          </span>
                          {e.decisionReference && (
                            <div className="text-[10px] font-mono text-slate-500 mt-0.5">{e.decisionReference}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2">
                          {isOfficer && e.decision === "PENDING" && (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedEot(e);
                                  setScrutinyEotModalOpen(true);
                                }}
                                className="text-slate-600 hover:text-slate-900 font-semibold text-xs cursor-pointer"
                              >
                                Scrutinize
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedEot(e);
                                  setEotApprovedDays(String(e.requestedExtensionDays));
                                  setApproveEotModalOpen(true);
                                }}
                                className="text-purple-600 hover:text-purple-800 font-semibold text-xs cursor-pointer"
                              >
                                Sanction Order
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBTAB 3: LIQUIDATED DAMAGES (LD) */}
        {/* ============================================================== */}
        {subTab === "ld" && (
          <div className="space-y-4">
            {/* Live Potential Exposure Alert Banner */}
            {liveLdAlert && liveLdAlert.isOverdue && (
              <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-2">
                    <span>Potential Delay Exposure Alert: {liveLdAlert.delayDaysTotal} Days Overdue</span>
                    <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-amber-200/60 text-amber-800">
                      Calculated Exposure: ₹{liveLdAlert.calculatedPotentialLdAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p>
                    Important Safeguard: Overdue dates or potential calculations NEVER automatically impose Liquidated Damages.
                    Only an explicit authorized decision with valid server-side delegation produces an approved financial recovery.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <IndianRupee className="w-4 h-4 text-rose-600" />
                  Liquidated Damages (LD) Assessment & Recoveries
                </h3>
                <p className="text-xs text-slate-500">
                  Controlled contractual LD assessments, contractor representations, authorized sanctions, and bill recovery integration.
                </p>
              </div>

              {isOfficer && (
                <button
                  onClick={() => setCreateLdModalOpen(true)}
                  className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> New LD Assessment
                </button>
              )}
            </div>

            {lds.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-100 rounded-xl text-xs text-slate-500">
                No Liquidated Damages assessments initiated for this contract package.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200/80">
                    <tr>
                      <th className="py-2.5 px-3">Assessment Ref</th>
                      <th className="py-2.5 px-3">Clause & Delay Days</th>
                      <th className="py-2.5 px-3">Potential Exposure</th>
                      <th className="py-2.5 px-3">Sanctioned LD</th>
                      <th className="py-2.5 px-3">Decision Status</th>
                      <th className="py-2.5 px-3">Recovery Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lds.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-900">{l.assessmentRef}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{l.relevantContractClause}</div>
                          <div className="text-[11px] text-slate-500">
                            Total: {l.delayDaysTotal}d (Net: {l.netLdDelayDays}d, Excused: {l.excludedExcusedDays}d)
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          ₹{l.calculatedPotentialLdAmount.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-rose-600">
                          {l.approvedLdAmount ? `₹${l.approvedLdAmount.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              l.decisionStatus === "APPROVED"
                                ? "bg-rose-50 text-rose-700 border border-rose-200/70"
                                : l.decisionStatus === "WAIVED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                                : "bg-amber-50 text-amber-700 border border-amber-200/70"
                            }`}
                          >
                            {l.decisionStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {l.recoveryStatus}
                          </span>
                          {l.recoveryPayment && (
                            <div className="text-[10px] text-slate-500 mt-0.5">Bill #{l.recoveryPayment.raBillNumber}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2">
                          {isContractor && l.decisionStatus === "PROPOSED" && (
                            <button
                              onClick={() => {
                                setSelectedLd(l);
                                setRepresentLdModalOpen(true);
                              }}
                              className="text-[#0077b6] hover:text-[#005f92] font-semibold text-xs cursor-pointer"
                            >
                              Submit Defense
                            </button>
                          )}
                          {isOfficer && l.decisionStatus !== "APPROVED" && l.decisionStatus !== "WAIVED" && (
                            <button
                              onClick={() => {
                                setSelectedLd(l);
                                setLdApprovedAmount(String(l.calculatedPotentialLdAmount));
                                setApproveLdModalOpen(true);
                              }}
                              className="text-rose-600 hover:text-rose-800 font-semibold text-xs cursor-pointer"
                            >
                              Authorise Sanction
                            </button>
                          )}
                          {isOfficer && l.decisionStatus === "APPROVED" && l.recoveryStatus === "PENDING_RECOVERY" && (
                            <button
                              onClick={() => {
                                setSelectedLd(l);
                                setAttachLdModalOpen(true);
                              }}
                              className="text-emerald-700 hover:text-emerald-900 font-semibold text-xs cursor-pointer"
                            >
                              Attach to Bill
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBTAB 4: VARIATIONS & CHANGE ORDERS */}
        {/* ============================================================== */}
        {subTab === "variations" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#0077b6]" />
                  Variations & Change-Order Management
                </h3>
                <p className="text-xs text-slate-500">
                  Controlled scope adjustments, additions/omissions, rate revisions, and authorized contract ceiling updates.
                </p>
              </div>

              <button
                onClick={() => setCreateVoModalOpen(true)}
                className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Create Variation Proposal
              </button>
            </div>

            {variations.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-100 rounded-xl text-xs text-slate-500">
                No contract variations or change orders recorded for this package.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200/80">
                    <tr>
                      <th className="py-2.5 px-3">Variation Ref</th>
                      <th className="py-2.5 px-3">Title & Party</th>
                      <th className="py-2.5 px-3">Scope Items</th>
                      <th className="py-2.5 px-3">Financial Impact</th>
                      <th className="py-2.5 px-3">Time Impact</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {variations.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-900">{v.variationRef}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{v.title}</div>
                          <div className="text-[11px] text-slate-500">{v.originatingParty.replace("_", " ")}</div>
                        </td>
                        <td className="py-2.5 px-3">{v.items?.length || 0} items modified</td>
                        <td className="py-2.5 px-3 font-bold">
                          <span className={v.financialImpact >= 0 ? "text-emerald-700" : "text-rose-600"}>
                            {v.financialImpact >= 0 ? "+" : ""}₹{v.financialImpact.toLocaleString("en-IN")}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          {v.timeImpactDays > 0 ? `+${v.timeImpactDays} days` : "No time impact"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              v.status === "APPROVED" || v.status === "RATIFIED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                                : v.status === "REJECTED"
                                ? "bg-rose-50 text-rose-700 border border-rose-200/70"
                                : "bg-sky-50 text-[#0077b6] border border-sky-200/70"
                            }`}
                          >
                            {v.status}
                          </span>
                          {v.decisionReference && (
                            <div className="text-[10px] font-mono text-slate-500 mt-0.5">{v.decisionReference}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2">
                          {isOfficer && v.status !== "APPROVED" && v.status !== "RATIFIED" && v.status !== "REJECTED" && (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedVo(v);
                                  setScrutinyVoModalOpen(true);
                                }}
                                className="text-slate-600 hover:text-slate-900 font-semibold text-xs cursor-pointer"
                              >
                                Scrutiny
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedVo(v);
                                  setApproveVoModalOpen(true);
                                }}
                                className="text-[#0077b6] hover:text-[#005f92] font-semibold text-xs cursor-pointer"
                              >
                                Approve & Ratify
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBTAB 5: SECURITIES & BANK GUARANTEES */}
        {/* ============================================================== */}
        {subTab === "securities" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Bank Guarantee & Security Lifecycle
                </h3>
                <p className="text-xs text-slate-500">
                  Verification, renewal tracking, value reductions, invocation notices, and exoneration releases.
                </p>
              </div>

              <button
                onClick={() => setRegisterBgModalOpen(true)}
                className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Register Security Instrument
              </button>
            </div>

            {securities.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-100 rounded-xl text-xs text-slate-500">
                No bank guarantees or security instruments registered for this package.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200/80">
                    <tr>
                      <th className="py-2.5 px-3">BG Number & Bank</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Secured Amount</th>
                      <th className="py-2.5 px-3">Validity & Claim Date</th>
                      <th className="py-2.5 px-3">Status & Alerts</th>
                      <th className="py-2.5 px-3 text-right">Lifecycle Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {securities.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-slate-900">{s.bgNumber}</div>
                          <div className="text-[11px] text-slate-500">
                            {s.issuingBank} {s.branchName ? `(${s.branchName})` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {s.instrumentCategory || s.type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">₹{s.amount.toLocaleString("en-IN")}</div>
                          {s.originalAmount && s.originalAmount !== s.amount && (
                            <div className="text-[10px] text-slate-400">Orig: ₹{s.originalAmount.toLocaleString("en-IN")}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-900">{format(new Date(s.expiryDate), "dd MMM yyyy")}</div>
                          <div className="text-[10px] text-slate-400">
                            Claim: {s.claimExpiryDate ? format(new Date(s.claimExpiryDate), "dd MMM yyyy") : "N/A"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                s.status === "RELEASED"
                                  ? "bg-slate-100 text-slate-600"
                                  : s.status === "INVOKED"
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : s.evaluation?.isExpiringSoon30Days
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              }`}
                            >
                              {s.status}
                            </span>
                            {s.isVerified ? (
                              <span className="text-[10px] text-emerald-600 flex items-center gap-1 font-medium">
                                <CheckCircle2 className="w-3 h-3" /> Bank Verified
                              </span>
                            ) : (
                              <span className="text-[10px] text-amber-600 flex items-center gap-1 font-medium">
                                <Clock className="w-3 h-3" /> Unverified
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                          {isOfficer && !s.isVerified && (
                            <button
                              onClick={async () => {
                                if (confirm(`Confirm verification for BG #${s.bgNumber}?`)) {
                                  await fetch(`/api/projects/${project.id}/contract-admin/securities`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ action: "VERIFY", bankGuaranteeId: s.id }),
                                  });
                                  fetchContractAdminData();
                                }
                              }}
                              className="text-emerald-700 hover:text-emerald-900 font-semibold text-xs cursor-pointer"
                            >
                              Verify
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedBg(s);
                              setRenewBgModalOpen(true);
                            }}
                            className="text-purple-600 hover:text-purple-800 font-semibold text-xs cursor-pointer"
                          >
                            Extend
                          </button>
                          <button
                            onClick={() => {
                              setSelectedBg(s);
                              setAmendBgModalOpen(true);
                            }}
                            className="text-slate-600 hover:text-slate-900 font-semibold text-xs cursor-pointer"
                          >
                            Reduce Value
                          </button>
                          {isOfficer && s.status !== "RELEASED" && s.status !== "INVOKED" && (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedBg(s);
                                  setInvokeBgModalOpen(true);
                                }}
                                className="text-rose-600 hover:text-rose-800 font-semibold text-xs cursor-pointer"
                              >
                                Invoke
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedBg(s);
                                  setReleaseBgModalOpen(true);
                                }}
                                className="text-emerald-700 hover:text-emerald-900 font-semibold text-xs cursor-pointer"
                              >
                                Release
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: RECORD DELAY EVENT */}
      {/* ============================================================== */}
      {recordDelayModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" /> Record Delay Event
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Delay Title</label>
                <input
                  type="text"
                  value={delayTitle}
                  onChange={(e) => setDelayTitle(e.target.value)}
                  placeholder="e.g. Inundation of Penstock Trench due to Flash Flood"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl focus:outline-[#0077b6]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700">Detailed Description & Evidence</label>
                <textarea
                  value={delayDesc}
                  onChange={(e) => setDelayDesc(e.target.value)}
                  rows={3}
                  placeholder="Describe causes, site observations, affected activities..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl focus:outline-[#0077b6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Start Date</label>
                  <input
                    type="date"
                    value={delayStart}
                    onChange={(e) => setDelayStart(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">End Date (leave blank if ongoing)</label>
                  <input
                    type="date"
                    value={delayEnd}
                    onChange={(e) => setDelayEnd(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Cause Category</label>
                  <Select
                    value={delayCause}
                    onValueChange={(val) => setDelayCause(val)}
                    triggerClassName="mt-1 py-2 text-xs rounded-xl"
                    options={[
                      { value: "WEATHER_FLOOD", label: "Weather / Flood" },
                      { value: "SITE_HANDOVER_DELAY", label: "Site Handover Delay" },
                      { value: "DESIGN_APPROVAL_DELAY", label: "Design Approval Delay" },
                      { value: "DRAWING_DELAY", label: "Drawing Delay" },
                      { value: "MATERIAL_SHORTAGE", label: "Material Shortage" },
                      { value: "CLIENT_INSTRUCTION", label: "Client Instruction" },
                      { value: "FORCE_MAJEURE", label: "Force Majeure" },
                      { value: "UTILITY_SHIFTING", label: "Utility Shifting" },
                      { value: "OTHER", label: "Other" },
                    ]}
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Attribution Classification</label>
                  <Select
                    value={delayClass}
                    onValueChange={(val) => setDelayClass(val)}
                    triggerClassName="mt-1 py-2 text-xs rounded-xl"
                    options={[
                      { value: "UNDETERMINED_DISPUTED", label: "Undetermined / Disputed" },
                      { value: "CONTRACTOR_ATTRIBUTABLE", label: "Contractor Attributable" },
                      { value: "JKSPDC_ATTRIBUTABLE", label: "JKSPDC Attributable" },
                      { value: "FORCE_MAJEURE", label: "Force Majeure" },
                      { value: "CONCURRENT_DELAY", label: "Concurrent Delay" },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Responsible Party (if proven)</label>
                  <input
                    type="text"
                    value={delayParty}
                    onChange={(e) => setDelayParty(e.target.value)}
                    placeholder="e.g. Civil Contractor / Power Grid"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Estimated Impact (Days)</label>
                  <input
                    type="number"
                    value={delayImpact}
                    onChange={(e) => setDelayImpact(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setRecordDelayModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!delayTitle || !delayDesc || !delayStart) {
                    alert("Please fill required fields (title, description, start date)");
                    return;
                  }
                  await fetch(`/api/projects/${project.id}/contract-admin/delays`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      title: delayTitle,
                      description: delayDesc,
                      eventStartDate: delayStart,
                      eventEndDate: delayEnd || null,
                      causeCategory: delayCause,
                      delayClassification: delayClass,
                      responsibleParty: delayParty || null,
                      potentialImpactDays: delayImpact,
                    }),
                  });
                  setRecordDelayModalOpen(false);
                  fetchContractAdminData();
                }}
                className="px-4 py-2 bg-[#0077b6] hover:bg-[#00669e] text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                Save Delay Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: SUBMIT EOT REQUEST */}
      {/* ============================================================== */}
      {submitEotModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-purple-600" /> Apply for Extension of Time (EOT)
            </h3>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Requested Extension (Days)</label>
                  <input
                    type="number"
                    value={eotRequestedDays}
                    onChange={(e) => setEotRequestedDays(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Contractual Clause Reference</label>
                  <input
                    type="text"
                    value={eotClause}
                    onChange={(e) => setEotClause(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700">Justification & Grounds</label>
                <textarea
                  value={eotJustification}
                  onChange={(e) => setEotJustification(e.target.value)}
                  rows={4}
                  placeholder="Detail reasons, critical path CPM impact, unhindered site availability delays..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setSubmitEotModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!eotJustification || !eotRequestedDays) {
                    alert("Please provide justification and requested extension days.");
                    return;
                  }
                  await fetch(`/api/projects/${project.id}/contract-admin/eot`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      requestedExtensionDays: eotRequestedDays,
                      justification: eotJustification,
                      governingClauseRef: eotClause,
                    }),
                  });
                  setSubmitEotModalOpen(false);
                  fetchContractAdminData();
                  if (onRefresh) onRefresh();
                }}
                className="px-4 py-2 bg-[#0077b6] hover:bg-[#00669e] text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                Submit EOT Application
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: APPROVE EOT SANCTION ORDER */}
      {/* ============================================================== */}
      {approveEotModalOpen && selectedEot && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-purple-600" /> Sanction Extension of Time (EOT) Order
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-purple-50 rounded-xl text-purple-900">
                <div className="font-semibold">Application Ref: {selectedEot.eotRef}</div>
                <div>Requested Extension: {selectedEot.requestedExtensionDays} Calendar Days</div>
              </div>

              <div>
                <label className="font-semibold text-slate-700">Formally Approved Extension Days</label>
                <input
                  type="number"
                  value={eotApprovedDays}
                  onChange={(e) => setEotApprovedDays(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-bold text-purple-700"
                />
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Revised completion date is calculated strictly from this sanctioned duration.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Sanction Order Reference</label>
                  <input
                    type="text"
                    value={eotDecisionRef}
                    onChange={(e) => setEotDecisionRef(e.target.value)}
                    placeholder="e.g. JKSPDC/PDC/CE/EOT/2026/89"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Delegation Order Reference</label>
                  <input
                    type="text"
                    value={eotDelegationRef}
                    onChange={(e) => setEotDelegationRef(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700">Sanction Order Remarks</label>
                <textarea
                  value={eotDecisionRemarks}
                  onChange={(e) => setEotDecisionRemarks(e.target.value)}
                  rows={2}
                  placeholder="Record authority observations, conditionality, interim/final EOT status..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setApproveEotModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await fetch(`/api/projects/${project.id}/contract-admin/eot/${selectedEot.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "APPROVE",
                        approvedExtensionDays: eotApprovedDays,
                        decisionReference: eotDecisionRef,
                        decisionRemarks: eotDecisionRemarks,
                        delegation: {
                          delegationOrderRef: eotDelegationRef,
                          permittedActions: ["APPROVE_EOT", "CONTRACT_ADMIN_SANCTION", "*"],
                          maxSanctionLimitRupees: 0,
                          scope: "ALL",
                          validFrom: "2026-01-01",
                          validUntil: "2027-12-31",
                        },
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error);
                    setApproveEotModalOpen(false);
                    fetchContractAdminData();
                    if (onRefresh) onRefresh();
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
                className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                Issue Formal Sanction Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: CREATE LD ASSESSMENT */}
      {/* ============================================================== */}
      {createLdModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-rose-600" /> New Liquidated Damages (LD) Assessment
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Governing Contract Clause</label>
                <input
                  type="text"
                  value={ldClause}
                  onChange={(e) => setLdClause(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Delay Days</label>
                  <input
                    type="number"
                    value={ldDays}
                    onChange={(e) => setLdDays(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Excused Days</label>
                  <input
                    type="number"
                    value={ldExcluded}
                    onChange={(e) => setLdExcluded(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Concurrent Days</label>
                  <input
                    type="number"
                    value={ldConcurrent}
                    onChange={(e) => setLdConcurrent(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Daily LD Rate (e.g. 0.005)</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={ldRate}
                    onChange={(e) => setLdRate(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Contractual Cap % (e.g. 10.0)</label>
                  <input
                    type="number"
                    value={ldCap}
                    onChange={(e) => setLdCap(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setCreateLdModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await fetch(`/api/projects/${project.id}/contract-admin/ld`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      relevantContractClause: ldClause,
                      delayDaysTotal: ldDays,
                      excludedExcusedDays: ldExcluded,
                      concurrentDelayDays: ldConcurrent,
                      applicableLdRateDaily: ldRate,
                      contractualCapPercentage: ldCap,
                    }),
                  });
                  setCreateLdModalOpen(false);
                  fetchContractAdminData();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                Calculate Potential LD Assessment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: AUTHORISE LD SANCTION */}
      {/* ============================================================== */}
      {approveLdModalOpen && selectedLd && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-rose-600" /> Sanction Liquidated Damages Recovery
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-rose-50 rounded-xl text-rose-900">
                <div className="font-semibold">Assessment Ref: {selectedLd.assessmentRef}</div>
                <div>Potential Exposure: ₹{selectedLd.calculatedPotentialLdAmount.toLocaleString("en-IN")}</div>
              </div>

              <div>
                <label className="font-semibold text-slate-700">Formally Approved LD Amount (₹)</label>
                <input
                  type="number"
                  value={ldApprovedAmount}
                  onChange={(e) => setLdApprovedAmount(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-bold text-rose-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Sanction Reference</label>
                  <input
                    type="text"
                    value={ldSanctionRef}
                    onChange={(e) => setLdSanctionRef(e.target.value)}
                    placeholder="e.g. JKSPDC/MD/LD/2026/04"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Delegation Order Reference</label>
                  <input
                    type="text"
                    value={ldDelegationRef}
                    onChange={(e) => setLdDelegationRef(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setApproveLdModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await fetch(`/api/projects/${project.id}/contract-admin/ld/${selectedLd.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "APPROVE_LD",
                        approvedLdAmount: ldApprovedAmount,
                        decisionReference: ldSanctionRef,
                        delegation: {
                          delegationOrderRef: ldDelegationRef,
                          permittedActions: ["APPROVE_LD", "CONTRACT_ADMIN_SANCTION", "*"],
                          maxSanctionLimitRupees: 0,
                          scope: "ALL",
                          validFrom: "2026-01-01",
                          validUntil: "2027-12-31",
                        },
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error);
                    setApproveLdModalOpen(false);
                    fetchContractAdminData();
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                Confirm Formal Sanction
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 6: CREATE VARIATION ORDER */}
      {/* ============================================================== */}
      {createVoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#0077b6]" /> Create Contract Variation Proposal
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Variation Title</label>
                <input
                  type="text"
                  value={voTitle}
                  onChange={(e) => setVoTitle(e.target.value)}
                  placeholder="e.g. Additional Tunnel Rock Bolting and Shotcreting"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Reason</label>
                  <input
                    type="text"
                    value={voReason}
                    onChange={(e) => setVoReason(e.target.value)}
                    placeholder="e.g. Geotechnical Fault Zone encountered"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Time Impact (Days)</label>
                  <input
                    type="number"
                    value={voTimeImpact}
                    onChange={(e) => setVoTimeImpact(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700">Justification & Contractual Basis</label>
                <textarea
                  value={voJustification}
                  onChange={(e) => setVoJustification(e.target.value)}
                  rows={2}
                  placeholder="Explain necessity, safety requirements, technical sanction..."
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700">Line Items to Modify / Add</label>
                <div className="space-y-2 mt-1">
                  {voItems.map((item, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500">Action</label>
                          <Select
                            value={item.itemAction}
                            onChange={(e) => {
                              const updated = [...voItems];
                              updated[idx].itemAction = e.target.value;
                              setVoItems(updated);
                            }}
                            className="w-full"
                            triggerClassName="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs font-medium"
                            aria-label="Scope item action"
                          >
                            <option value="REVISE_QUANTITY_RATE">Revise Qty / Rate</option>
                            <option value="ADD_NEW_ITEM">Add New Scope Item</option>
                            <option value="OMIT_ITEM">Omit Item</option>
                          </Select>
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">Item No</label>
                          <input
                            type="text"
                            value={item.itemNumber}
                            onChange={(e) => {
                              const updated = [...voItems];
                              updated[idx].itemNumber = e.target.value;
                              setVoItems(updated);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs"
                          >
                          </input>
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">Unit</label>
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) => {
                              const updated = [...voItems];
                              updated[idx].unit = e.target.value;
                              setVoItems(updated);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500">Orig Qty</label>
                          <input
                            type="number"
                            value={item.originalQuantity}
                            onChange={(e) => {
                              const updated = [...voItems];
                              updated[idx].originalQuantity = parseFloat(e.target.value);
                              setVoItems(updated);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">Rev Qty</label>
                          <input
                            type="number"
                            value={item.revisedQuantity}
                            onChange={(e) => {
                              const updated = [...voItems];
                              updated[idx].revisedQuantity = parseFloat(e.target.value);
                              setVoItems(updated);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">Accepted Rate</label>
                          <input
                            type="number"
                            value={item.originalRate}
                            onChange={(e) => {
                              const updated = [...voItems];
                              updated[idx].originalRate = parseFloat(e.target.value);
                              setVoItems(updated);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">Rev Rate</label>
                          <input
                            type="number"
                            value={item.revisedRate}
                            onChange={(e) => {
                              const updated = [...voItems];
                              updated[idx].revisedRate = parseFloat(e.target.value);
                              setVoItems(updated);
                            }}
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setCreateVoModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await fetch(`/api/projects/${project.id}/contract-admin/variations`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      title: voTitle,
                      reason: voReason,
                      justification: voJustification,
                      contractualClauseRef: voClause,
                      timeImpactDays: voTimeImpact,
                      items: voItems,
                    }),
                  });
                  setCreateVoModalOpen(false);
                  fetchContractAdminData();
                }}
                className="px-4 py-2 bg-[#0077b6] hover:bg-[#00669e] text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                Save Variation Draft
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 7: APPROVE & RATIFY VARIATION */}
      {/* ============================================================== */}
      {approveVoModalOpen && selectedVo && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#0077b6]" /> Formally Approve & Ratify Variation
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-sky-50 rounded-xl text-sky-900">
                <div className="font-semibold">Variation Ref: {selectedVo.variationRef}</div>
                <div>Net Financial Impact: ₹{selectedVo.financialImpact.toLocaleString("en-IN")}</div>
                <div>Time Impact: {selectedVo.timeImpactDays} Days</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Signed Order Reference</label>
                  <input
                    type="text"
                    value={voOrderRef}
                    onChange={(e) => setVoOrderRef(e.target.value)}
                    placeholder="e.g. JKSPDC/MD/VO/2026/12"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Delegation Order Reference</label>
                  <input
                    type="text"
                    value={voDelegationRef}
                    onChange={(e) => setVoDelegationRef(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setApproveVoModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await fetch(`/api/projects/${project.id}/contract-admin/variations/${selectedVo.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "APPROVE_VARIATION",
                        decisionReference: voOrderRef,
                        delegation: {
                          delegationOrderRef: voDelegationRef,
                          permittedActions: ["APPROVE_VARIATION", "CONTRACT_ADMIN_SANCTION", "*"],
                          maxSanctionLimitRupees: 0,
                          scope: "ALL",
                          validFrom: "2026-01-01",
                          validUntil: "2027-12-31",
                        },
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error);
                    setApproveVoModalOpen(false);
                    fetchContractAdminData();
                    if (onRefresh) onRefresh();
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
                className="px-4 py-2 bg-[#0077b6] hover:bg-[#00669e] text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                Approve & Ratify Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 8: REGISTER BANK GUARANTEE */}
      {/* ============================================================== */}
      {registerBgModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Register Security Instrument / BG
            </h3>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">BG Number</label>
                  <input
                    type="text"
                    value={bgNumber}
                    onChange={(e) => setBgNumber(e.target.value)}
                    placeholder="e.g. 0541BG202600123"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Category</label>
                  <Select
                    value={bgCategory}
                    onChange={(e) => setBgCategory(e.target.value)}
                    className="w-full mt-1"
                    triggerClassName="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium"
                    aria-label="Bank guarantee category"
                  >
                    <option value="PERFORMANCE_BG">Performance Security (PBG)</option>
                    <option value="ADDITIONAL_PERFORMANCE_BG">Additional Performance Security</option>
                    <option value="ADVANCE_PAYMENT_BG">Advance Payment Security</option>
                    <option value="RETENTION_MONEY_BG">Retention Money Security</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Issuing Bank</label>
                  <input
                    type="text"
                    value={bgBank}
                    onChange={(e) => setBgBank(e.target.value)}
                    placeholder="e.g. J&K Bank / SBI"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Amount (₹)</label>
                  <input
                    type="number"
                    value={bgAmount}
                    onChange={(e) => setBgAmount(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Expiry Date</label>
                  <input
                    type="date"
                    value={bgExpiryDate}
                    onChange={(e) => setBgExpiryDate(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Claim Expiry Date</label>
                  <input
                    type="date"
                    value={bgClaimExpiryDate}
                    onChange={(e) => setBgClaimExpiryDate(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setRegisterBgModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await fetch(`/api/projects/${project.id}/contract-admin/securities`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "REGISTER_BG",
                      bgNumber,
                      issuingBank: bgBank,
                      instrumentCategory: bgCategory,
                      amount: bgAmount,
                      expiryDate: bgExpiryDate,
                      claimExpiryDate: bgClaimExpiryDate,
                      securedObligation: bgObligation,
                    }),
                  });
                  setRegisterBgModalOpen(false);
                  fetchContractAdminData();
                }}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                Register Instrument
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

