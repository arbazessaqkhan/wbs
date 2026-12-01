"use client";

import React, { useState, useEffect } from "react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";
import {
  CheckCircle2,
  AlertTriangle,
  FileText,
  ShieldCheck,
  ShieldAlert,
  Layers,
  Plus,
  RefreshCw,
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
  History,
  Lock,
  Wrench,
  Clock,
  Activity,
  Award,
  Box,
  Truck,
  ClipboardCheck,
  Flame,
  FileCode,
} from "lucide-react";

interface CompletionWorkspaceProps {
  project: any;
  userRole: string;
  onRefresh?: () => void;
}

export function CompletionWorkspace({
  project,
  userRole,
  onRefresh,
}: CompletionWorkspaceProps) {
  const [subTab, setSubTab] = useState<
    "readiness" | "technical" | "certificates" | "handover" | "warranties" | "amc" | "discharge" | "closure"
  >("readiness");

  // State holders
  const [readinessData, setReadinessData] = useState<any>(null);
  const [technicalData, setTechnicalData] = useState<any[]>([]);
  const [certificates, setCertificates] = useState<any[]>([]);
  const [handovers, setHandovers] = useState<any[]>([]);
  const [warranties, setWarranties] = useState<any[]>([]);
  const [defects, setDefects] = useState<any[]>([]);
  const [amcs, setAmcs] = useState<any[]>([]);
  const [dischargeData, setDischargeData] = useState<any>(null);
  const [closureData, setClosureData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Modals state
  const [readinessModalOpen, setReadinessModalOpen] = useState(false);
  const [recordTechAcceptModalOpen, setRecordTechAcceptModalOpen] = useState(false);
  const [createCertModalOpen, setCreateCertModalOpen] = useState(false);
  const [issueCertModalOpen, setIssueCertModalOpen] = useState(false);
  const [selectedCert, setSelectedCert] = useState<any>(null);
  const [initiateHandoverModalOpen, setInitiateHandoverModalOpen] = useState(false);
  const [acceptHandoverModalOpen, setAcceptHandoverModalOpen] = useState(false);
  const [selectedHandover, setSelectedHandover] = useState<any>(null);
  const [recordWarrantyModalOpen, setRecordWarrantyModalOpen] = useState(false);
  const [notifyDefectModalOpen, setNotifyDefectModalOpen] = useState(false);
  const [closeDefectModalOpen, setCloseDefectModalOpen] = useState(false);
  const [selectedDefect, setSelectedDefect] = useState<any>(null);
  const [recordAmcModalOpen, setRecordAmcModalOpen] = useState(false);
  const [recordVisitModalOpen, setRecordVisitModalOpen] = useState(false);
  const [selectedAmc, setSelectedAmc] = useState<any>(null);
  const [retentionDischargeModalOpen, setRetentionDischargeModalOpen] = useState(false);
  const [packageClosureModalOpen, setPackageClosureModalOpen] = useState(false);
  const [trialRunRequired, setTrialRunRequired] = useState(false);
  const [credsHanded, setCredsHanded] = useState(false);

  // Form states
  const [delegationRef, setDelegationRef] = useState("JKSPDC/DOF/2026/EXEC-01");
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const isContractor = userRole === "CONTRACTOR";
  const isOfficer = ["NODAL_OFFICER", "ADMIN", "MANAGEMENT", "FINANCE_OFFICER"].includes(userRole);

  useEffect(() => {
    fetchAllData();
  }, [project.id]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [rRes, tRes, cRes, hRes, wRes, dRes, aRes, dcRes, clRes] = await Promise.all([
        fetch(`/api/projects/${project.id}/completion/readiness`),
        fetch(`/api/projects/${project.id}/completion/technical-acceptance`),
        fetch(`/api/projects/${project.id}/completion/certificates`),
        fetch(`/api/projects/${project.id}/completion/handover`),
        fetch(`/api/projects/${project.id}/completion/warranty`),
        fetch(`/api/projects/${project.id}/completion/defects`),
        fetch(`/api/projects/${project.id}/completion/amc`),
        fetch(`/api/projects/${project.id}/completion/discharge`),
        fetch(`/api/projects/${project.id}/completion/closure`),
      ]);

      if (rRes.ok) setReadinessData(await rRes.json());
      if (tRes.ok) setTechnicalData(await tRes.json());
      if (cRes.ok) setCertificates(await cRes.json());
      if (hRes.ok) setHandovers(await hRes.json());
      if (wRes.ok) setWarranties(await wRes.json());
      if (dRes.ok) setDefects(await dRes.json());
      if (aRes.ok) setAmcs(await aRes.json());
      if (dcRes.ok) setDischargeData(await dcRes.json());
      if (clRes.ok) setClosureData(await clRes.json());
    } catch (err) {
      console.error("Error fetching completion data:", err);
    } finally {
      setLoading(false);
    }
  };

  const notifyUser = (msg: string, isErr = false) => {
    if (isErr) {
      setActionError(msg);
      setTimeout(() => setActionError(null), 6000);
    } else {
      setActionSuccess(msg);
      setTimeout(() => setActionSuccess(null), 4000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Title */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-xl bg-[#0077b6]/10 text-[#0077b6]">
                <Award className="w-6 h-6" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Delivery C — Completion & Post-Completion Management
                </h1>
                <p className="text-sm text-slate-500">
                  Package: <strong className="text-slate-800">{project.code}</strong> — {project.title}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchAllData}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Global Notifications */}
        {actionError && (
          <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}
        {actionSuccess && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Sub-Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          {[
            { id: "readiness", label: "1. Readiness (C1)", icon: ClipboardCheck },
            { id: "technical", label: "2. Technical Acceptance (C2)", icon: Activity },
            { id: "certificates", label: "3. Certificates (C3)", icon: FileCheck },
            { id: "handover", label: "4. Taking-Over / Handover (C4)", icon: Truck },
            { id: "warranties", label: "5. DLP & Warranties (C5)", icon: ShieldCheck },
            { id: "amc", label: "6. AMC & Operations (C6)", icon: Wrench },
            { id: "discharge", label: "7. Financial Discharge (C7)", icon: IndianRupee },
            { id: "closure", label: "8. Contractual Closure (C8)", icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id as any)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all ${
                  active
                    ? "bg-[#0077b6] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: READINESS (C1) */}
      {subTab === "readiness" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Readiness Score</span>
              <div className="mt-2 text-2xl font-black text-[#0077b6]">
                {readinessData?.liveEvaluation?.overallScorePercent ?? 0}%
              </div>
              <p className="text-xs text-slate-400 mt-1">Weighted assessment across 8 dimensions</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Assessment Status</span>
              <div className="mt-2">
                <span className="px-2.5 py-1 text-xs font-bold rounded-lg bg-blue-100 text-blue-800">
                  {readinessData?.liveEvaluation?.readinessStatus || "NOT_STARTED"}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">Live closeout evaluation</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Critical NCRs</span>
              <div className="mt-2 text-2xl font-black text-rose-600">
                {readinessData?.liveEvaluation?.openCriticalNcrsCount ?? 0}
              </div>
              <p className="text-xs text-slate-400 mt-1">Open quality non-conformances</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Mandatory Failures</span>
              <div className="mt-2 text-2xl font-black text-amber-600">
                {readinessData?.liveEvaluation?.mandatoryFailedCount ?? 0}
              </div>
              <p className="text-xs text-slate-400 mt-1">Blocking closeout conditions</p>
            </div>
          </div>

          {/* Blocking Reasons Alert */}
          {readinessData?.liveEvaluation?.blockingReasons?.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-900 text-sm">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Completion Closeout Blocked by Outstanding Conditions:
              </div>
              <ul className="list-disc list-inside mt-2 space-y-1 text-xs">
                {readinessData.liveEvaluation.blockingReasons.map((r: string, idx: number) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Checklist Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900">Completion Readiness Checklist</h3>
                <p className="text-xs text-slate-500">Configured specifically for {project.contractCategory || "CIVIL"} contracts</p>
              </div>
              {isOfficer && (
                <button
                  onClick={() => setReadinessModalOpen(true)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0077b6] hover:bg-[#005f92] rounded-xl transition-all shadow-xs"
                >
                  Update Readiness Assessment
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Requirement</th>
                    <th className="px-5 py-3">Target</th>
                    <th className="px-5 py-3">Current Assessment</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(readinessData?.liveEvaluation?.checklist || []).map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-50/50">
                      <td className="px-5 py-3 font-semibold text-slate-700">{item.category}</td>
                      <td className="px-5 py-3">
                        <div className="font-bold text-slate-900">{item.title}</div>
                        <div className="text-[11px] text-slate-500">{item.description}</div>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{item.targetValue}</td>
                      <td className="px-5 py-3 text-slate-900 font-medium">{item.assessedValue || "—"}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            item.status === "PASSED"
                              ? "bg-emerald-100 text-emerald-800"
                              : item.status === "FAILED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TECHNICAL ACCEPTANCE (C2) */}
      {subTab === "technical" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900">Technical Acceptance & Commissioning</h3>
              <p className="text-xs text-slate-500">Uninterrupted trial runs, performance tests, and technical observations</p>
            </div>
            {isOfficer && (
              <button
                onClick={() => setRecordTechAcceptModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0077b6] hover:bg-[#005f92] rounded-xl transition-all shadow-xs"
              >
                <Plus className="w-4 h-4" /> Record Technical Acceptance / Trial Run
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Ref & Type</th>
                    <th className="px-5 py-3">Title</th>
                    <th className="px-5 py-3">Trial Run Hours</th>
                    <th className="px-5 py-3">Decision</th>
                    <th className="px-5 py-3">Conditions</th>
                    <th className="px-5 py-3">Sanction Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {technicalData.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                        No technical acceptance records yet recorded.
                      </td>
                    </tr>
                  ) : (
                    technicalData.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 font-mono font-bold text-[#0077b6]">
                          {t.acceptanceRef}
                          <div className="text-[10px] text-slate-400 font-normal">{t.acceptanceType}</div>
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-800">{t.title}</td>
                        <td className="px-5 py-3 text-slate-700">
                          {t.trialRunHours ? `${t.trialRunHours} hrs (Target: ${t.uninterruptedHoursTarget || 72}h)` : "N/A"}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              t.decisionStatus === "ACCEPTED"
                                ? "bg-emerald-100 text-emerald-800"
                                : t.decisionStatus === "CONDITIONAL_ACCEPTED"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {t.decisionStatus}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-500">
                          {t.isConditional ? (
                            <span className="text-amber-700 font-medium">Conditional: {t.decisionRemarks || "See order"}</span>
                          ) : (
                            "Unconditional"
                          )}
                        </td>
                        <td className="px-5 py-3 font-mono text-[11px] text-slate-600">
                          {t.decisionReference || t.delegationRef || "Pending"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COMPLETION CERTIFICATES (C3) */}
      {subTab === "certificates" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900">Completion Certificates</h3>
              <p className="text-xs text-slate-500">Work, Package, and Technical Completion Certification</p>
            </div>
            {isOfficer && (
              <button
                onClick={() => setCreateCertModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0077b6] hover:bg-[#005f92] rounded-xl transition-all shadow-xs"
              >
                <Plus className="w-4 h-4" /> Create Draft Certificate
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Certificate Number</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Actual Completion</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Issuing Authority</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {certificates.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                        No completion certificates generated yet.
                      </td>
                    </tr>
                  ) : (
                    certificates.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 font-mono font-bold text-[#0077b6]">{c.certificateNumber}</td>
                        <td className="px-5 py-3 text-slate-700">{c.certificateType}</td>
                        <td className="px-5 py-3 text-slate-900 font-medium">
                          {format(new Date(c.actualCompletionDate), "MMM dd, yyyy")}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              c.status === "ISSUED"
                                ? "bg-emerald-100 text-emerald-800"
                                : c.status === "RECOMMENDED"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-slate-100 text-slate-800"
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-600">
                          {c.issuedByName ? `${c.issuedByName} (${c.issuedByDesignation || c.issuedByRole})` : "Unissued (Draft)"}
                        </td>
                        <td className="px-5 py-3">
                          {isOfficer && c.status !== "ISSUED" && (
                            <button
                              onClick={() => {
                                setSelectedCert(c);
                                setIssueCertModalOpen(true);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-all"
                            >
                              Formally Issue
                            </button>
                          )}
                          {c.status === "ISSUED" && (
                            <span className="text-emerald-700 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Officially Issued
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TAKING-OVER & HANDOVER (C4) */}
      {subTab === "handover" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900">Taking-Over & Handover Management</h3>
              <p className="text-xs text-slate-500">Asset and facility transfer to JKSPDC operating unit</p>
            </div>
            {isOfficer && (
              <button
                onClick={() => setInitiateHandoverModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0077b6] hover:bg-[#005f92] rounded-xl transition-all shadow-xs"
              >
                <Plus className="w-4 h-4" /> Initiate Handover Record
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Handover Ref</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Receiving Unit & Officer</th>
                    <th className="px-5 py-3">Inventory / Deliverables</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {handovers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                        No handover records initiated yet.
                      </td>
                    </tr>
                  ) : (
                    handovers.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 font-mono font-bold text-[#0077b6]">{h.handoverRef}</td>
                        <td className="px-5 py-3 text-slate-900">
                          {format(new Date(h.handoverDate), "MMM dd, yyyy")}
                        </td>
                        <td className="px-5 py-3">
                          <div className="font-bold text-slate-900">{h.receivingDepartmentName}</div>
                          <div className="text-[11px] text-slate-500">{h.receivingOfficerName}</div>
                        </td>
                        <td className="px-5 py-3 text-slate-600">
                          <div className="flex gap-1.5 flex-wrap">
                            {h.asBuiltDrawingsHanded && <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px]">As-Built</span>}
                            {h.omManualsHanded && <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px]">O&M</span>}
                            {h.sparePartsHanded && <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px]">Spares</span>}
                            {h.trainingCompleted && <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px]">Training</span>}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              h.status === "FORMALLY_ACCEPTED"
                                ? "bg-emerald-100 text-emerald-800"
                                : h.status === "ACKNOWLEDGED"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {h.status}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          {isOfficer && h.status !== "FORMALLY_ACCEPTED" && (
                            <button
                              onClick={() => {
                                setSelectedHandover(h);
                                setAcceptHandoverModalOpen(true);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-all"
                            >
                              Formal Acceptance
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DLP, WARRANTIES & DEFECTS (C5) */}
      {subTab === "warranties" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900">Defects Liability & Warranty Obligations</h3>
              <p className="text-xs text-slate-500">Track independent DLP, equipment warranties, and post-completion defect register</p>
            </div>
            {isOfficer && (
              <div className="flex gap-2">
                <button
                  onClick={() => setNotifyDefectModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-all"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Notify Defect
                </button>
                <button
                  onClick={() => setRecordWarrantyModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0077b6] hover:bg-[#005f92] rounded-xl transition-all shadow-xs"
                >
                  <Plus className="w-4 h-4" /> Add Warranty Obligation
                </button>
              </div>
            )}
          </div>

          {/* Warranty Obligations Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {warranties.map((w) => (
              <div key={w.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-[#0077b6]/10 text-[#0077b6]">
                      {w.obligationType}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 mt-1">{w.title}</h4>
                    <p className="text-xs text-slate-500">{w.contractClause}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                      w.evaluation?.status === "ACTIVE"
                        ? "bg-emerald-100 text-emerald-800"
                        : w.evaluation?.status === "DEFECTS_PENDING"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {w.evaluation?.status || w.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Trigger</span>
                    <span className="font-semibold text-slate-800">{w.triggeringEvent}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Duration</span>
                    <span className="font-semibold text-slate-800">{w.durationMonths} Months</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">End Date</span>
                    <span className="font-semibold text-slate-800">{format(new Date(w.endDate), "MMM dd, yyyy")}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Defect Register Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h4 className="text-sm font-bold text-slate-900">Post-Completion Defect Register</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Defect Ref</th>
                    <th className="px-5 py-3">Title & Description</th>
                    <th className="px-5 py-3">Severity</th>
                    <th className="px-5 py-3">Deadline</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {defects.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                        No defects currently reported during warranty period.
                      </td>
                    </tr>
                  ) : (
                    defects.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 font-mono font-bold text-[#0077b6]">{d.defectRef}</td>
                        <td className="px-5 py-3">
                          <div className="font-bold text-slate-900">{d.title}</div>
                          <div className="text-[11px] text-slate-500">{d.description}</div>
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              d.severity === "CRITICAL"
                                ? "bg-rose-100 text-rose-800"
                                : d.severity === "MAJOR"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {d.severity}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <div className={d.isOverdue ? "text-rose-600 font-bold" : "text-slate-800"}>
                            {format(new Date(d.rectificationDeadline), "MMM dd, yyyy")}
                            {d.isOverdue && <span className="block text-[10px] uppercase text-rose-500">Overdue</span>}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              d.status === "CLOSED"
                                ? "bg-emerald-100 text-emerald-800"
                                : d.status === "CONTRACTOR_COMPLETED"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          {isOfficer && d.status !== "CLOSED" && (
                            <button
                              onClick={() => {
                                setSelectedDefect(d);
                                setCloseDefectModalOpen(true);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-all"
                            >
                              Verify & Close
                            </button>
                          )}
                          {d.status === "CLOSED" && (
                            <span className="text-emerald-700 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Closed
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: AMC & OPERATIONS (C6) */}
      {subTab === "amc" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900">Operations & Maintenance (AMC) Obligations</h3>
              <p className="text-xs text-slate-500">Contractual service visits, SLA compliance, and bill integration</p>
            </div>
            {isOfficer && (
              <div className="flex gap-2">
                <button
                  onClick={() => setRecordVisitModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0077b6] bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" /> Record Service Visit
                </button>
                <button
                  onClick={() => setRecordAmcModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0077b6] hover:bg-[#005f92] rounded-xl transition-all shadow-xs"
                >
                  <Plus className="w-4 h-4" /> Add AMC Contract
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {amcs.map((a) => (
              <div key={a.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#0077b6]">{a.amcRef}</span>
                    <h4 className="text-sm font-bold text-slate-900 mt-1">{a.title}</h4>
                    <p className="text-xs text-slate-500">{a.scopeCovered}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                    {a.status}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Frequency</span>
                    <span className="font-semibold text-slate-800">{a.intervalFrequency}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Target Uptime</span>
                    <span className="font-semibold text-slate-800">{a.targetUptimePercentage}%</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">SLA Compliance</span>
                    <span className="font-bold text-emerald-600">{a.evaluation?.slaCompliancePercent}%</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Visits</span>
                    <span className="font-semibold text-slate-800">{a.serviceVisits?.length || 0}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: FINANCIAL DISCHARGE (C7) */}
      {subTab === "discharge" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900">Final Financial & Security Discharge</h3>
              <p className="text-xs text-slate-500">Reconcile final accounts, retention release eligibility, and guarantee exoneration</p>
            </div>
            {isOfficer && dischargeData?.reconciliation?.isEligibleForRetentionRelease && (
              <button
                onClick={() => setRetentionDischargeModalOpen(true)}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-all shadow-xs"
              >
                Authorize Retention Discharge
              </button>
            )}
          </div>

          {/* Reconciliation Metric Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Revised Contract Value</span>
              <div className="mt-2 text-xl font-black text-slate-900">
                ₹{(dischargeData?.reconciliation?.revisedAuthorizedValue || 0).toLocaleString("en-IN")}
              </div>
              <p className="text-xs text-slate-400 mt-1">Inclusive of approved variations</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Total Net Paid</span>
              <div className="mt-2 text-xl font-black text-emerald-600">
                ₹{(dischargeData?.reconciliation?.totalNetDisbursed || 0).toLocaleString("en-IN")}
              </div>
              <p className="text-xs text-slate-400 mt-1">Disbursed to contractor</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Net Retention Held</span>
              <div className="mt-2 text-xl font-black text-amber-600">
                ₹{(dischargeData?.reconciliation?.netRetentionHeld || 0).toLocaleString("en-IN")}
              </div>
              <p className="text-xs text-slate-400 mt-1">Pending DLP completion</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Active Bank Guarantees</span>
              <div className="mt-2 text-xl font-black text-[#0077b6]">
                ₹{(dischargeData?.reconciliation?.activeSecuritiesAmount || 0).toLocaleString("en-IN")}
              </div>
              <p className="text-xs text-slate-400 mt-1">Security coverage</p>
            </div>
          </div>

          {/* Discharge Eligibility Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                {dischargeData?.reconciliation?.isEligibleForRetentionRelease ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                )}
                Retention Release Eligibility
              </h4>
              <p className="text-xs text-slate-600">
                {dischargeData?.reconciliation?.isEligibleForRetentionRelease
                  ? "All DLP conditions satisfied. Eligible for formal retention release authorization."
                  : dischargeData?.reconciliation?.retentionReleaseIneligibilityReason}
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                {dischargeData?.reconciliation?.isEligibleForSecurityExoneration ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                )}
                Bank Guarantee Exoneration
              </h4>
              <p className="text-xs text-slate-600">
                {dischargeData?.reconciliation?.isEligibleForSecurityExoneration
                  ? "All performance obligations completed. Eligible for BG exoneration letter."
                  : dischargeData?.reconciliation?.securityExonerationIneligibilityReason}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: CONTRACTUAL CLOSURE (C8) */}
      {subTab === "closure" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900">Final Contractual Package Closure</h3>
              <p className="text-xs text-slate-500">10-Point Contractual Closure Gate & Formal Archival</p>
            </div>
            {isOfficer && (
              <button
                onClick={() => setPackageClosureModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0077b6] hover:bg-[#005f92] rounded-xl transition-all shadow-xs"
              >
                Formally Close Package
              </button>
            )}
          </div>

          {/* Closure Status Banner */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs uppercase font-bold text-slate-400">Package Closure Gate</span>
                <h4 className="text-xl font-black text-slate-900 mt-1">
                  {closureData?.closureRecord?.status || (closureData?.gateEvaluation?.canBeClosed ? "READY_FOR_CLOSURE" : "CONDITIONS_PENDING")}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Satisfied: {closureData?.gateEvaluation?.satisfiedConditionsCount || 0} of {closureData?.gateEvaluation?.totalConditionsCount || 10} conditions
                </p>
              </div>

              <div className="text-right">
                <span className="text-xs uppercase font-bold text-slate-400">Closure Reference</span>
                <div className="font-mono font-bold text-[#0077b6] text-sm mt-1">
                  {closureData?.closureRecord?.closureRef || "PENDING"}
                </div>
              </div>
            </div>

            {/* 10-Point Gate Checklist */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3 pt-6 border-t border-slate-100">
              {[
                { label: "1. Technical Acceptance Approved", key: "technicalAcceptance" },
                { label: "2. Formal Completion Certificate Issued", key: "completionCertificate" },
                { label: "3. Taking-Over / Handover Acknowledged", key: "takingOver" },
                { label: "4. DLP & Warranties Satisfied", key: "dlpSatisfied" },
                { label: "5. AMC Obligations Resolved", key: "amcSatisfied" },
                { label: "6. Final Bill Reconciled & Settled", key: "finalBillSettled" },
                { label: "7. Retention Discharged / Resolved", key: "retentionDischarged" },
                { label: "8. Bank Guarantees Released / Exonerated", key: "securitiesDischarged" },
                { label: "9. Contractual Disputes Resolved", key: "disputesResolved" },
                { label: "10. As-Built Drawings & Records Archived", key: "asBuiltDocsArchived" },
              ].map((c) => {
                const satisfied = closureData?.gateEvaluation?.conditions?.[c.key];
                return (
                  <div key={c.key} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                    <span className="font-semibold text-slate-700">{c.label}</span>
                    {satisfied ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                        Satisfied
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-100 text-amber-800">
                        Pending
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: UPDATE READINESS ASSESSMENT */}
      {readinessModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Update Completion Readiness Assessment</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setFormSubmitting(true);
                const fd = new FormData(e.currentTarget);
                try {
                  const res = await fetch(`/api/projects/${project.id}/completion/readiness`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      status: fd.get("status"),
                      reviewRemarks: fd.get("remarks"),
                      actionRequiredRemarks: fd.get("actionRemarks"),
                      delegation: { delegationOrderRef: delegationRef },
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || "Failed to update readiness");
                  notifyUser("Readiness assessment updated successfully!");
                  setReadinessModalOpen(false);
                  fetchAllData();
                } catch (err: any) {
                  notifyUser(err.message, true);
                } finally {
                  setFormSubmitting(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Status</label>
                <Select
                  name="status"
                  defaultValue="IN_PROGRESS"
                  triggerClassName="p-2.5 text-xs font-semibold rounded-xl"
                  options={[
                    { value: "IN_PROGRESS", label: "IN_PROGRESS" },
                    { value: "READY_FOR_REVIEW", label: "READY_FOR_REVIEW" },
                    { value: "RETURNED_FOR_ACTION", label: "RETURNED_FOR_ACTION" },
                    { value: "ACCEPTED_FOR_COMPLETION", label: "ACCEPTED_FOR_COMPLETION" },
                  ]}
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Review Remarks</label>
                <textarea name="remarks" rows={3} className="w-full border border-slate-300 rounded-xl p-2.5" placeholder="Documented findings..." />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Action Required (if returned)</label>
                <input name="actionRemarks" className="w-full border border-slate-300 rounded-xl p-2.5" placeholder="Actionable punch-list..." />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setReadinessModalOpen(false)} className="px-4 py-2 border rounded-xl text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={formSubmitting} className="px-4 py-2 bg-[#0077b6] text-white rounded-xl font-bold">
                  {formSubmitting ? "Saving..." : "Save Assessment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: FORMALLY ISSUE CERTIFICATE */}
      {issueCertModalOpen && selectedCert && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Formally Issue Completion Certificate</h3>
            <p className="text-xs text-slate-500">Certificate No: {selectedCert.certificateNumber}</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setFormSubmitting(true);
                const fd = new FormData(e.currentTarget);
                try {
                  const res = await fetch(`/api/projects/${project.id}/completion/certificates/${selectedCert.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "ISSUE",
                      designation: fd.get("designation"),
                      approvingAuthority: fd.get("authority"),
                      delegation: { delegationOrderRef: delegationRef },
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || "Failed to issue certificate");
                  notifyUser("Completion certificate officially issued!");
                  setIssueCertModalOpen(false);
                  fetchAllData();
                } catch (err: any) {
                  notifyUser(err.message, true);
                } finally {
                  setFormSubmitting(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Authorizing Designation</label>
                <input name="designation" defaultValue="Superintending Engineer / Authorized Authority" className="w-full border border-slate-300 rounded-xl p-2.5" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Approving Authority</label>
                <input name="authority" defaultValue="Chief Engineer, JKSPDC" className="w-full border border-slate-300 rounded-xl p-2.5" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIssueCertModalOpen(false)} className="px-4 py-2 border rounded-xl text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={formSubmitting} className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold">
                  {formSubmitting ? "Issuing..." : "Confirm Formal Issuance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PACKAGE CLOSURE */}
      {packageClosureModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Formally Close Contract Package</h3>
            <p className="text-xs text-slate-500">Requires server-side delegated sanction authority</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setFormSubmitting(true);
                const fd = new FormData(e.currentTarget);
                try {
                  const res = await fetch(`/api/projects/${project.id}/completion/closure`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      exceptionsAllowed: fd.get("exceptionsAllowed") === "on",
                      authorizedExceptionOrderRef: fd.get("exceptionRef"),
                      exceptionsJustification: fd.get("justification"),
                      closureRemarks: fd.get("remarks"),
                      delegation: { delegationOrderRef: delegationRef },
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || "Failed to close package");
                  notifyUser("Contract package formally closed!");
                  setPackageClosureModalOpen(false);
                  fetchAllData();
                } catch (err: any) {
                  notifyUser(err.message, true);
                } finally {
                  setFormSubmitting(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="flex items-center gap-2">
                <input type="checkbox" id="exceptionsAllowed" name="exceptionsAllowed" />
                <label htmlFor="exceptionsAllowed" className="font-semibold text-slate-800">
                  Allow Closure with Exceptions (Requires Institutional Order)
                </label>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Exception Order Ref (if applicable)</label>
                <input name="exceptionRef" className="w-full border border-slate-300 rounded-xl p-2.5" placeholder="e.g. ORDER/MD/EXC/2026/01" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Exceptions Justification</label>
                <textarea name="justification" rows={2} className="w-full border border-slate-300 rounded-xl p-2.5" placeholder="Documented justification..." />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Closure Remarks</label>
                <textarea name="remarks" rows={2} className="w-full border border-slate-300 rounded-xl p-2.5" placeholder="Final closure notes..." />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPackageClosureModalOpen(false)} className="px-4 py-2 border rounded-xl text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={formSubmitting} className="px-4 py-2 bg-[#0077b6] text-white rounded-xl font-bold">
                  {formSubmitting ? "Executing..." : "Confirm Formal Closure"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: RECORD TECHNICAL ACCEPTANCE & COMMISSIONING */}
      {recordTechAcceptModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900">Record Technical Acceptance / Commissioning</h3>
            <p className="text-xs text-slate-500">Record final inspection, performance tests, and contract-specific trial run parameters.</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setFormSubmitting(true);
                const fd = new FormData(e.currentTarget);
                try {
                  const targetHours = trialRunRequired && fd.get("targetHours") ? parseFloat(fd.get("targetHours") as string) : null;
                  const achievedHours = trialRunRequired && fd.get("achievedHours") ? parseFloat(fd.get("achievedHours") as string) : null;

                  const res = await fetch(`/api/projects/${project.id}/completion/technical-acceptance`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      title: fd.get("title"),
                      acceptanceType: fd.get("acceptanceType"),
                      trialRunRequired,
                      uninterruptedHoursTarget: targetHours,
                      uninterruptedHoursAchieved: achievedHours,
                      observations: fd.get("observations"),
                      isConditional: fd.get("isConditional") === "on",
                      conditions: fd.get("conditions") ? [{ condition: fd.get("conditions") }] : [],
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || "Failed to record technical acceptance");
                  notifyUser("Technical acceptance record registered successfully!");
                  setRecordTechAcceptModalOpen(false);
                  fetchAllData();
                } catch (err: any) {
                  notifyUser(err.message, true);
                } finally {
                  setFormSubmitting(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Inspection / Test Protocol Title *</label>
                <input name="title" required placeholder="e.g. 72-Hour Full-Load Reliability Run & Performance Acceptance" className="w-full border border-slate-300 rounded-xl p-2.5" />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Acceptance Type *</label>
                <Select
                  name="acceptanceType"
                  defaultValue="TRIAL_OPERATION"
                  triggerClassName="p-2.5 text-xs font-semibold rounded-xl"
                  options={[
                    { value: "TRIAL_OPERATION", label: "TRIAL_OPERATION (Trial Run / Continuous Test)" },
                    { value: "COMMISSIONING", label: "COMMISSIONING (Final Technical Commissioning)" },
                    { value: "FINAL_INSPECTION", label: "FINAL_INSPECTION (Site Completion Inspection)" },
                    { value: "PERFORMANCE_TEST", label: "PERFORMANCE_TEST (Contract Guarantee Test)" },
                  ]}
                />
              </div>

              {/* SAFEGUARD (Matter 4): Contract-Specific Trial Run Option */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={trialRunRequired}
                    onChange={(e) => setTrialRunRequired(e.target.checked)}
                    className="rounded text-[#0077b6]"
                  />
                  <span>Trial Run Stipulated under Contract Terms</span>
                </label>
                <p className="text-[11px] text-slate-500">
                  Enable only if contract agreement explicitly requires a continuous trial run. Do not invent trial run requirements for contracts that do not mandate them.
                </p>

                {trialRunRequired ? (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Contract Target Hours</label>
                      <input name="targetHours" type="number" step="0.5" placeholder="e.g. 72 or 24" defaultValue="72" className="w-full border border-slate-300 rounded-xl p-2 font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Achieved Uninterrupted Hours</label>
                      <input name="achievedHours" type="number" step="0.5" placeholder="e.g. 72" className="w-full border border-slate-300 rounded-xl p-2 font-mono" />
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400 italic">
                    Not required under contract scope (e.g. Civil construction, Supply or Consultancy package).
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Technical Observations</label>
                <textarea name="observations" rows={2} placeholder="Observations, bearing temperature readings, efficiency metrics..." className="w-full border border-slate-300 rounded-xl p-2.5" />
              </div>

              <div className="border-t border-slate-100 pt-2 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-amber-900 font-semibold">
                  <input type="checkbox" name="isConditional" className="rounded text-amber-600" />
                  <span>Conditional Acceptance (Subject to Minor Punch List / Non-Critical Rectification)</span>
                </label>
                <div>
                  <input name="conditions" placeholder="Specify binding condition and remediation deadline..." className="w-full border border-slate-300 rounded-xl p-2" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRecordTechAcceptModalOpen(false)} className="px-4 py-2 border rounded-xl text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={formSubmitting} className="px-4 py-2 bg-[#0077b6] text-white rounded-xl font-bold">
                  {formSubmitting ? "Recording..." : "Save Technical Acceptance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: INITIATE / RECORD TAKING-OVER & HANDOVER */}
      {initiateHandoverModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900">Initiate Taking-Over / Handover Record</h3>
            <p className="text-xs text-slate-500">Record asset custody transfer to JKSPDC operating unit with document & key inventory.</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setFormSubmitting(true);
                const fd = new FormData(e.currentTarget);
                try {
                  const res = await fetch(`/api/projects/${project.id}/completion/handover`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      handoverDate: fd.get("handoverDate"),
                      facilityLocation: fd.get("facilityLocation"),
                      receivingDepartmentName: fd.get("receivingDepartmentName"),
                      receivingOfficerName: fd.get("receivingOfficerName"),
                      receivingOfficerDesignation: fd.get("receivingOfficerDesignation"),
                      releasingOfficerName: fd.get("releasingOfficerName"),
                      asBuiltDrawingsHanded: fd.get("asBuiltDrawingsHanded") === "on",
                      omManualsHanded: fd.get("omManualsHanded") === "on",
                      sparePartsHanded: fd.get("sparePartsHanded") === "on",
                      keysAccessCardsHanded: fd.get("keysAccessCardsHanded") === "on",
                      softwareCredentialsHanded: credsHanded,
                      credentialCategoryRef: credsHanded ? fd.get("credentialCategoryRef") : null,
                      credentialVaultRef: credsHanded ? fd.get("credentialVaultRef") : null,
                      handoverRemarks: fd.get("remarks"),
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || "Failed to initiate handover record");
                  notifyUser("Handover record initiated successfully!");
                  setInitiateHandoverModalOpen(false);
                  fetchAllData();
                } catch (err: any) {
                  notifyUser(err.message, true);
                } finally {
                  setFormSubmitting(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Handover Date *</label>
                  <input name="handoverDate" type="date" required defaultValue={new Date().toISOString().split("T")[0]} className="w-full border border-slate-300 rounded-xl p-2.5" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Facility / Asset Location</label>
                  <input name="facilityLocation" placeholder="e.g. Powerhouse & Machine Hall" className="w-full border border-slate-300 rounded-xl p-2.5" />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Receiving Department / Operating Unit *</label>
                <input name="receivingDepartmentName" required placeholder="e.g. Generation Wing Baglihar" className="w-full border border-slate-300 rounded-xl p-2.5" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Receiving Officer Name *</label>
                  <input name="receivingOfficerName" required placeholder="e.g. Er. Farooq Ahmad" className="w-full border border-slate-300 rounded-xl p-2.5" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Officer Designation</label>
                  <input name="receivingOfficerDesignation" placeholder="e.g. Superintending Engineer (E)" className="w-full border border-slate-300 rounded-xl p-2.5" />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Releasing Officer Name (Contractor/EIC)</label>
                <input name="releasingOfficerName" placeholder="e.g. Er. Rajesh Sharma (Lead Project Engineer)" className="w-full border border-slate-300 rounded-xl p-2.5" />
              </div>

              {/* Handover Checklist */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                <span className="font-bold text-slate-800 block text-[11px] uppercase tracking-wide">Document & Physical Inventory Checklist</span>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" name="asBuiltDrawingsHanded" className="rounded text-[#0077b6]" />
                    <span>As-Built Drawings</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" name="omManualsHanded" className="rounded text-[#0077b6]" />
                    <span>O&M Manuals</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" name="sparePartsHanded" className="rounded text-[#0077b6]" />
                    <span>Mandatory Spares</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" name="keysAccessCardsHanded" className="rounded text-[#0077b6]" />
                    <span>Physical Keys & RFID Cards</span>
                  </label>
                </div>
              </div>

              {/* SAFEGUARD (Matter 3): Secure Handling of SCADA Credentials */}
              <div className="border border-sky-200 bg-sky-50/50 rounded-xl p-3 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={credsHanded}
                    onChange={(e) => setCredsHanded(e.target.checked)}
                    className="rounded text-[#0077b6]"
                  />
                  <span>Secure SCADA / Software Credentials Handed Over</span>
                </label>
                <p className="text-[11px] text-slate-600">
                  Records verification of digital handover without exposing passwords or keys.
                </p>

                {credsHanded && (
                  <div className="space-y-2 pt-1 border-t border-sky-100">
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-[11px] text-amber-800">
                      <strong>Security Policy:</strong> Do NOT store plaintext passwords, private keys, or tokens in this record. Enter only authorized vault or physical custody references.
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Credential Category / System Reference</label>
                      <input name="credentialCategoryRef" placeholder="e.g. SCADA RTU & Automation Station Engineering Access" className="w-full border border-slate-300 rounded-xl p-2 bg-white" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Secure Vault / Physical Custody Transfer Reference</label>
                      <input name="credentialVaultRef" placeholder="e.g. JKSPDC Corporate Safe Sealed Packet #SP-2026-09" className="w-full border border-slate-300 rounded-xl p-2 bg-white" />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">General Handover Remarks</label>
                <textarea name="remarks" rows={2} placeholder="Site condition, mutual custody notes..." className="w-full border border-slate-300 rounded-xl p-2.5" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setInitiateHandoverModalOpen(false)} className="px-4 py-2 border rounded-xl text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={formSubmitting} className="px-4 py-2 bg-[#0077b6] text-white rounded-xl font-bold">
                  {formSubmitting ? "Initiating..." : "Initiate Handover"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
