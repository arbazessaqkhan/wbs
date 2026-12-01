"use client";

import React, { useState, useEffect } from "react";
import {
  Activity,
  BookOpen,
  ShieldAlert,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Filter,
  Check,
  X,
  ExternalLink,
  ChevronRight,
  Eye,
  Edit2,
  ArrowRight,
  AlertCircle,
  FileCheck,
  UserCheck,
  Send,
  Layers,
  Upload,
  Paperclip,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { determineMeasurementMethod } from "@/lib/measurement-units";
import { Select } from "@/components/ui/select";

interface Props {
  project: any;
  userRole: string;
  onRefresh: () => void;
}

export function ExecutionMonitoringWorkspace({ project, userRole, onRefresh }: Props) {
  const [subTab, setSubTab] = useState<"schedule" | "mb" | "inspections" | "technical">("schedule");
  const [loading, setLoading] = useState(false);

  // Data states
  const [scheduleData, setScheduleData] = useState<any>(null);
  const [mbData, setMbData] = useState<any>(null);
  const [inspectionData, setInspectionData] = useState<any>(null);
  const [technicalData, setTechnicalData] = useState<any>(null);

  // Modals
  const [addActivityModal, setAddActivityModal] = useState(false);
  const [reportProgressModal, setReportProgressModal] = useState<any>(null);
  const [progressEvidenceUrl, setProgressEvidenceUrl] = useState("");
  const [progressEvidenceUploading, setProgressEvidenceUploading] = useState(false);
  const [verifyProgressModal, setVerifyProgressModal] = useState<any>(null);

  const [addMbModal, setAddMbModal] = useState(false);
  const [selectedScopeItemIdForMb, setSelectedScopeItemIdForMb] = useState<string>("");
  const [reviseMbModal, setReviseMbModal] = useState<any>(null);
  const [viewMbRevisionsModal, setViewMbRevisionsModal] = useState<any>(null);

  const [addInspectionModal, setAddInspectionModal] = useState(false);
  const [inspectionActionModal, setInspectionActionModal] = useState<any>(null);
  const [closureEvidenceUrlVal, setClosureEvidenceUrlVal] = useState("");
  const [closureEvidenceUploading, setClosureEvidenceUploading] = useState(false);
  const [viewAuditLogsModal, setViewAuditLogsModal] = useState<any>(null);

  const [addTechRecordModal, setAddTechRecordModal] = useState(false);
  const [updateTechModal, setUpdateTechModal] = useState<any>(null);

  // Fetch functions
  const fetchSchedule = async () => {
    try {
      const res = await fetch(`/api/projects/${project.id}/execution/schedule`);
      if (res.ok) setScheduleData(await res.json());
    } catch (_) {}
  };

  const fetchMb = async () => {
    try {
      const res = await fetch(`/api/projects/${project.id}/execution/mb`);
      if (res.ok) setMbData(await res.json());
    } catch (_) {}
  };

  const fetchInspections = async () => {
    try {
      const res = await fetch(`/api/projects/${project.id}/execution/inspections`);
      if (res.ok) setInspectionData(await res.json());
    } catch (_) {}
  };

  const fetchTechnical = async () => {
    try {
      const res = await fetch(`/api/projects/${project.id}/execution/technical`);
      if (res.ok) setTechnicalData(await res.json());
    } catch (_) {}
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchSchedule(), fetchMb(), fetchInspections(), fetchTechnical()]).finally(() =>
      setLoading(false)
    );
  }, [project.id]);

  const isContractor = userRole === "CONTRACTOR";
  const canVerify = ["ADMIN", "MANAGEMENT", "NODAL_OFFICER", "SITE_ENGINEER"].includes(userRole);
  const isCivil = ["CIVIL", "CAPITAL_WORKS"].includes(project.contractCategory || project.workType || "");
  const isEmOrIt = ["E_AND_M", "HYDRO_MECHANICAL", "ELECTRICAL", "IT_SYSTEMS", "AMC"].includes(
    project.contractCategory || project.workType || ""
  );

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              DELIVERY B3
            </span>
            <span className="text-xs text-slate-500 font-medium">Execution & Technical Monitoring Engine</span>
          </div>
          <h2 className="text-xl font-bold text-[#0d253d] mt-1.5 flex items-center gap-2">
            Execution Workspace: {project.title}
          </h2>
          <p className="text-xs text-[#64748d] mt-0.5">
            Package Code: <span className="font-mono font-bold text-slate-800">{project.code}</span> | Contractor:{" "}
            <span className="font-semibold text-slate-800">{project.contractorName}</span> | Category:{" "}
            <span className="font-mono font-semibold text-emerald-700">{project.contractCategory || "WORKS"}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setLoading(true);
              Promise.all([fetchSchedule(), fetchMb(), fetchInspections(), fetchTechnical()]).finally(() =>
                setLoading(false)
              );
            }}
            disabled={loading}
            className="p-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition-all cursor-pointer"
            title="Refresh execution records"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setSubTab("schedule")}
          className={`pb-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
            subTab === "schedule"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Activity className="w-4 h-4" />
          WBS & Execution Schedule
          {scheduleData?.summary?.totalMilestones > 0 && (
            <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-full">
              {scheduleData.summary.totalMilestones}
            </span>
          )}
        </button>

        <button
          onClick={() => setSubTab("mb")}
          className={`pb-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
            subTab === "mb"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Civil Measurement Book (MB)
          {mbData?.summary?.totalEntries > 0 && (
            <span className="font-mono text-[10px] bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded-full">
              {mbData.summary.totalEntries}
            </span>
          )}
        </button>

        <button
          onClick={() => setSubTab("inspections")}
          className={`pb-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
            subTab === "inspections"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Site Inspections & NCRs
          {inspectionData?.summary?.openNcrs > 0 && (
            <span className="font-mono text-[10px] bg-rose-100 text-rose-800 font-bold px-1.5 py-0.5 rounded-full">
              {inspectionData.summary.openNcrs} Open NCR
            </span>
          )}
        </button>

        <button
          onClick={() => setSubTab("technical")}
          className={`pb-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
            subTab === "technical"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Cpu className="w-4 h-4" />
          E&M, FAT/SAT & IT Execution
          {technicalData?.totalRecords > 0 && (
            <span className="font-mono text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded-full">
              {technicalData.totalRecords}
            </span>
          )}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 1: WBS & EXECUTION SCHEDULE */}
      {/* ========================================================================= */}
      {subTab === "schedule" && (
        <div className="space-y-6">
          {/* Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Avg Verified Progress</span>
              <p className="text-xl font-bold font-mono text-emerald-700 mt-0.5">
                {scheduleData?.summary?.avgVerifiedProgress ?? 0}%
              </p>
              <span className="text-[10px] text-slate-400">Inspecting officer confirmed</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Reported Progress</span>
              <p className="text-xl font-bold font-mono text-sky-700 mt-0.5">
                {scheduleData?.summary?.avgReportedProgress ?? 0}%
              </p>
              <span className="text-[10px] text-slate-400">Claimed by contractor/site staff</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Critical Path Activities</span>
              <p className="text-xl font-bold font-mono text-rose-700 mt-0.5">
                {scheduleData?.summary?.criticalPathCount ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Zero slack (CPM network)</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Total Tracked Stages</span>
              <p className="text-xl font-bold font-mono text-slate-800 mt-0.5">
                {scheduleData?.summary?.totalMilestones ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">{scheduleData?.summary?.totalPhases ?? 0} Phases</span>
            </div>
          </div>

          {/* Activities Header */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-700" />
                  Hierarchical WBS Activities & Dependency Schedule
                </h3>
                <p className="text-xs text-slate-500">
                  Tracks planned baseline dates, forecast completions, predecessor dependencies, and verified progress.
                </p>
              </div>

              {!isContractor && (
                <button
                  onClick={() => setAddActivityModal(true)}
                  className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Activity / Milestone
                </button>
              )}
            </div>

            {/* Activities Table */}
            {(!scheduleData?.milestones || scheduleData.milestones.length === 0) ? (
              <div className="p-12 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No execution milestones configured. Click &quot;Add Activity / Milestone&quot; to define the project execution schedule.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-3">Activity / Milestone</th>
                      <th className="py-3 px-2 text-center">Predecessors</th>
                      <th className="py-3 px-2 text-center">Baseline Dates</th>
                      <th className="py-3 px-2 text-center">Forecast Dates</th>
                      <th className="py-3 px-2 text-center">Progress (Reported / Verified)</th>
                      <th className="py-3 px-2 text-center">CPM Slack</th>
                      <th className="py-3 px-2 text-center">Status</th>
                      <th className="py-3 px-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scheduleData.milestones.map((m: any) => {
                      const isCritical = m.isCritical;
                      return (
                        <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">{m.title}</span>
                              {isCritical && (
                                <span className="text-[9px] font-mono font-bold uppercase bg-rose-100 text-rose-800 px-1.5 py-0.2 rounded border border-rose-200">
                                  Critical
                                </span>
                              )}
                            </div>
                            {m.description && <p className="text-[11px] text-slate-500 mt-0.5">{m.description}</p>}
                            <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-400">
                              <span>Phase: {m.phaseTitle}</span>
                              <span>Responsible: {m.responsibleParty}</span>
                            </div>
                          </td>

                          <td className="py-3 px-2 text-center">
                            {m.parsedPredecessors && m.parsedPredecessors.length > 0 ? (
                              <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                {m.parsedPredecessors.length} Predecessors
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">—</span>
                            )}
                          </td>

                          <td className="py-3 px-2 text-center font-mono text-[11px] text-slate-600">
                            {m.baselineStartDate ? format(new Date(m.baselineStartDate), "dd MMM yy") : "—"}
                            {" → "}
                            {m.baselineEndDate ? format(new Date(m.baselineEndDate), "dd MMM yy") : "—"}
                          </td>

                          <td className="py-3 px-2 text-center font-mono text-[11px] text-slate-800 font-semibold">
                            {m.forecastEndDate ? format(new Date(m.forecastEndDate), "dd MMM yy") : "—"}
                          </td>

                          <td className="py-3 px-2 text-center">
                            <div className="w-32 mx-auto space-y-1">
                              <div className="flex justify-between text-[10px] font-mono font-bold">
                                <span className="text-sky-700">{m.reportedProgressPercent || 0}% Rep</span>
                                <span className="text-emerald-700">{m.verifiedProgressPercent || 0}% Ver</span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
                                <div
                                  className="h-full bg-emerald-600"
                                  style={{ width: `${m.verifiedProgressPercent || 0}%` }}
                                />
                                <div
                                  className="h-full bg-sky-400 opacity-60"
                                  style={{
                                    width: `${Math.max(0, (m.reportedProgressPercent || 0) - (m.verifiedProgressPercent || 0))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-2 text-center font-mono text-xs">
                            <span
                              className={`font-bold ${
                                m.slack === 0 ? "text-rose-600" : "text-slate-600"
                              }`}
                            >
                              {m.slack}d
                            </span>
                          </td>

                          <td className="py-3 px-2 text-center">
                            <span
                              className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                                m.verificationStatus === "VERIFIED"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : m.verificationStatus === "SUBMITTED"
                                  ? "bg-sky-50 text-sky-800 border-sky-200"
                                  : m.verificationStatus === "REJECTED"
                                  ? "bg-rose-50 text-rose-800 border-rose-200"
                                  : "bg-slate-50 text-slate-700 border-slate-200"
                              }`}
                            >
                              {m.verificationStatus}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => setReportProgressModal(m)}
                                className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded text-[10px] font-semibold cursor-pointer"
                                title="Report progress with supporting evidence"
                              >
                                Report
                              </button>
                              {canVerify && (
                                <button
                                  onClick={() => setVerifyProgressModal(m)}
                                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-[10px] font-semibold cursor-pointer"
                                  title="Verify reported progress as inspecting officer"
                                >
                                  Verify
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: CIVIL MEASUREMENT BOOK (MB) */}
      {/* ========================================================================= */}
      {subTab === "mb" && (
        <div className="space-y-6">
          {/* MB Overview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Total MB Entries</span>
              <p className="text-xl font-bold font-mono text-slate-800 mt-0.5">
                {mbData?.summary?.totalEntries ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Formal measurements logged</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Scope Items Measured</span>
              <p className="text-xl font-bold font-mono text-emerald-700 mt-0.5">
                {mbData?.summary?.itemsMeasuredCount ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Reconciled to BOQ schedules</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Excess Flags</span>
              <p className="text-xl font-bold font-mono text-amber-700 mt-0.5">
                {mbData?.scopeItemAggregates?.filter((a: any) => a.hasExcess).length ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Explicitly identified</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Active Records</span>
              <p className="text-xl font-bold font-mono text-slate-800 mt-0.5">
                {mbData?.summary?.activeEntries ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Excludes superseded entries</span>
            </div>
          </div>

          {/* Scope Item Cumulative Reconciliation Overview */}
          {mbData?.scopeItemAggregates && mbData.scopeItemAggregates.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
                Contractual Quantity vs. Cumulative Measured Status
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {mbData.scopeItemAggregates.map((agg: any) => (
                  <div key={agg.scopeItemId} className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded">
                          Item {agg.itemNumber}
                        </span>
                        <p className="text-xs font-semibold text-slate-900 line-clamp-1 mt-1">{agg.description}</p>
                      </div>
                      {agg.hasExcess && (
                        <span className="font-mono text-[9px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 rounded">
                          Excess Recorded
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-[10px] pt-1 border-t border-slate-200 font-mono">
                      <div>
                        <span className="text-slate-400 block uppercase">Contract</span>
                        <span className="font-bold text-slate-700">{agg.contractualQuantity.toLocaleString("en-IN")} {agg.unit}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block uppercase">Measured</span>
                        <span className="font-bold text-emerald-800">{agg.totalMeasuredQuantity.toLocaleString("en-IN")} {agg.unit}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block uppercase">Balance</span>
                        <span className={`font-bold ${agg.balanceQuantity === 0 ? "text-emerald-700" : "text-slate-700"}`}>
                          {agg.balanceQuantity.toLocaleString("en-IN")} {agg.unit}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MB Entries Register */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-700" />
                  Civil Measurement Book Register
                </h3>
                <p className="text-xs text-slate-500">
                  Detailed site measurement entries with dimensions, cumulative balances, officer checks, and revision audit history.
                </p>
              </div>

              {canVerify && (
                <button
                  onClick={() => setAddMbModal(true)}
                  className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Record MB Entry
                </button>
              )}
            </div>

            {(!mbData?.entries || mbData.entries.length === 0) ? (
              <div className="p-12 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No Measurement Book entries recorded yet. Technical officers can click &quot;Record MB Entry&quot; to log verified civil measurements.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-3">MB Ref & Page</th>
                      <th className="py-3 px-2">Date</th>
                      <th className="py-3 px-3">BOQ Item & Location</th>
                      <th className="py-3 px-2 text-right">Dimensions & Method</th>
                      <th className="py-3 px-2 text-right">Measured Qty</th>
                      <th className="py-3 px-2 text-center">B4 Billing Status</th>
                      <th className="py-3 px-2 text-right">Cumulative / Balance</th>
                      <th className="py-3 px-2 text-center">Officers</th>
                      <th className="py-3 px-2 text-center">Channel</th>
                      <th className="py-3 px-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mbData.entries.map((e: any) => {
                      const isSuperseded = e.status === "SUPERSEDED";
                      const isBillable = e.billingEligibility?.isEligibleForBilling ?? (e.checkedByName && (!e.excessQuantity || e.isExcessAuthorized));
                      const isExcessUnauth = e.billingEligibility?.statusCategory === "UNAUTHORIZED_EXCESS" || (e.excessQuantity && !e.isExcessAuthorized);
                      return (
                        <tr key={e.id} className={`hover:bg-slate-50/70 transition-colors ${isSuperseded ? "opacity-60 bg-slate-50/50" : ""}`}>
                          <td className="py-3 px-3">
                            <span className="font-mono font-bold text-slate-900 block">{e.mbNumber}</span>
                            <span className="font-mono text-[10px] text-slate-500">Page {e.pageNumber}</span>
                            {e.revisions && e.revisions.length > 0 && (
                              <button
                                onClick={() => setViewMbRevisionsModal(e)}
                                className="font-mono text-[9px] font-bold bg-slate-200 hover:bg-slate-300 text-slate-800 px-1.5 py-0.2 rounded mt-0.5 cursor-pointer"
                              >
                                v{e.revisions.length + 1} history
                              </button>
                            )}
                          </td>

                          <td className="py-3 px-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {format(new Date(e.entryDate), "dd MMM yyyy")}
                          </td>

                          <td className="py-3 px-3">
                            <p className="font-semibold text-slate-900 line-clamp-1">
                              Item {e.scopeItem?.itemNumber || "—"}: {e.description}
                            </p>
                            <p className="text-[10px] text-slate-500 font-mono mt-0.5">Loc: {e.workLocation}</p>
                            {e.isExcessAuthorized && (
                              <span className="font-mono text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300 px-1 py-0.2 rounded mt-0.5 inline-block">
                                Excess Authorized ({e.excessQuantity} {e.unit})
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-2 text-right font-mono text-[11px] text-slate-600">
                            {e.dimensionLength !== null && e.dimensionBreadth !== null ? (
                              <div>
                                <span>
                                  {e.dimensionLength} × {e.dimensionBreadth}
                                  {e.dimensionDepth !== null ? ` × ${e.dimensionDepth}` : ""}
                                </span>
                                <span className="text-[9px] text-slate-400 block font-sans">
                                  {e.formulaLabel || (e.dimensionDepth ? "L × B × D" : "L × B")}
                                </span>
                              </div>
                            ) : (
                              <div>
                                <span>{e.dimensionParticulars || "Direct"}</span>
                                {e.formulaLabel && (
                                  <span className="text-[9px] text-slate-400 block font-sans">
                                    {e.formulaLabel}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-2 text-right font-mono font-bold text-emerald-800">
                            {e.measuredQuantity.toLocaleString("en-IN")} {e.unit}
                          </td>

                          <td className="py-3 px-2 text-center">
                            {isSuperseded ? (
                              <span className="font-mono text-[9px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                                SUPERSEDED
                              </span>
                            ) : isBillable ? (
                              <span className="font-mono text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 px-1.5 py-0.5 rounded" title="Verified by officer & eligible for billing">
                                BILLABLE
                              </span>
                            ) : isExcessUnauth ? (
                              <span className="font-mono text-[9px] font-bold bg-rose-100 text-rose-800 border border-rose-300 px-1.5 py-0.5 rounded" title="Unauthorized excess volume - not billable without VO">
                                UNAUTH EXCESS
                              </span>
                            ) : (
                              <span className="font-mono text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 rounded" title="Pending officer check - not billable yet">
                                UNVERIFIED
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-2 text-right font-mono text-[11px]">
                            <span className="font-bold text-slate-900 block">
                              {e.cumulativeQuantity.toLocaleString("en-IN")} {e.unit}
                            </span>
                            <span className="text-[10px] text-slate-500 block">
                              Bal: {e.balanceQuantity !== null ? e.balanceQuantity.toLocaleString("en-IN") : "—"}
                            </span>
                          </td>

                          <td className="py-3 px-2 text-center text-[10px]">
                            <span className="font-semibold text-slate-800 block">By: {e.measuredByName}</span>
                            {e.checkedByName && (
                              <span className="text-emerald-700 font-semibold block">Chk: {e.checkedByName}</span>
                            )}
                            {e.contractorAcknowledged && (
                              <span className="text-sky-700 block">Cont. Acked</span>
                            )}
                          </td>

                          <td className="py-3 px-2 text-center">
                            <span className="font-mono text-[9px] font-semibold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                              {e.submissionChannel}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-center">
                            {canVerify && !isSuperseded && (
                              <button
                                onClick={() => setReviseMbModal(e)}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-semibold cursor-pointer"
                                title="Revise/correct MB entry with audit history"
                              >
                                Revise
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: SITE INSPECTIONS & QUALITY RECORDS (NCRS) */}
      {/* ========================================================================= */}
      {subTab === "inspections" && (
        <div className="space-y-6">
          {/* Inspection Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Total Inspections</span>
              <p className="text-xl font-bold font-mono text-slate-800 mt-0.5">
                {inspectionData?.summary?.totalInspections ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Formal quality audits conducted</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Compliant Inspections</span>
              <p className="text-xl font-bold font-mono text-emerald-700 mt-0.5">
                {inspectionData?.summary?.compliantInspections ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Passed quality standards</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">NCRs Issued</span>
              <p className="text-xl font-bold font-mono text-rose-700 mt-0.5">
                {inspectionData?.summary?.ncrsIssued ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Non-conformance reports</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Open NCRs Pending</span>
              <p className="text-xl font-bold font-mono text-amber-700 mt-0.5">
                {inspectionData?.summary?.openNcrs ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Awaiting reinspection / closure</span>
            </div>
          </div>

          {/* Historical Inspection Log */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-emerald-700" />
                  Historical Inspection Log & Quality Management
                </h3>
                <p className="text-xs text-slate-500">
                  Comprehensive audit trail of site inspections, test observations, NCRs, reinspections, and closure evidence.
                </p>
              </div>

              {canVerify && (
                <button
                  onClick={() => setAddInspectionModal(true)}
                  className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Record Site Inspection
                </button>
              )}
            </div>

            {(!inspectionData?.inspections || inspectionData.inspections.length === 0) ? (
              <div className="p-12 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No site inspections recorded yet. Technical officers can click &quot;Record Site Inspection&quot; to log quality audits.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-3">Inspection Ref & Date</th>
                      <th className="py-3 px-2">Type & Location</th>
                      <th className="py-3 px-2">Inspecting Officer</th>
                      <th className="py-3 px-4">Observations & Findings</th>
                      <th className="py-3 px-2 text-center">Compliance Result</th>
                      <th className="py-3 px-2 text-center">NCR Status</th>
                      <th className="py-3 px-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inspectionData.inspections.map((insp: any) => {
                      return (
                        <tr key={insp.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="font-mono font-bold text-slate-900 block">{insp.inspectionRef}</span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {format(new Date(insp.inspectionDate), "dd MMM yyyy")}
                            </span>
                            <button
                              onClick={() => setViewAuditLogsModal(insp)}
                              className="font-mono text-[9px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded mt-0.5 cursor-pointer block"
                            >
                              Audit Log ({insp.auditLogs?.length || 0})
                            </button>
                          </td>

                          <td className="py-3 px-2">
                            <span className="font-semibold text-slate-800 block">{insp.inspectionType.replace(/_/g, " ")}</span>
                            <span className="text-[10px] text-slate-500 font-mono block">Loc: {insp.location}</span>
                          </td>

                          <td className="py-3 px-2">
                            <span className="font-bold text-slate-800 block">{insp.inspectingOfficerName}</span>
                            <span className="text-[10px] text-slate-500 block">{insp.inspectingOfficerDesignation || "Engineer"}</span>
                          </td>

                          <td className="py-3 px-4">
                            <p className="text-slate-800 font-medium">{insp.observations}</p>
                            {insp.isNcrIssued && insp.correctiveActionRequired && (
                              <p className="text-[11px] text-rose-700 font-medium mt-1">
                                <span className="font-bold">Corrective Action:</span> {insp.correctiveActionRequired}
                              </p>
                            )}
                            {insp.reinspectionNotes && (
                              <p className="text-[10px] text-slate-600 mt-1 italic">
                                Reinspection: {insp.reinspectionNotes}
                              </p>
                            )}
                          </td>

                          <td className="py-3 px-2 text-center whitespace-nowrap">
                            <span
                              className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                                insp.complianceResult === "COMPLIANT"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : insp.complianceResult === "NON_COMPLIANT"
                                  ? "bg-rose-50 text-rose-800 border-rose-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {insp.complianceResult}
                            </span>
                          </td>

                          <td className="py-3 px-2 text-center whitespace-nowrap">
                            {insp.isNcrIssued ? (
                              insp.isClosed ? (
                                <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  NCR Closed
                                </span>
                              ) : (
                                <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                                  NCR #{insp.ncrNumber || "Open"}
                                </span>
                              )
                            ) : (
                              <span className="text-[10px] text-slate-400">None</span>
                            )}
                          </td>

                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {canVerify && insp.isNcrIssued && !insp.isClosed && (
                              <button
                                onClick={() => setInspectionActionModal(insp)}
                                className="px-2.5 py-1 bg-[#0077b6] hover:bg-[#00669e] text-white rounded text-[10px] font-semibold cursor-pointer"
                              >
                                Reinspect / Close
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 4: E&M, FAT/SAT & IT TECHNICAL EXECUTION */}
      {/* ========================================================================= */}
      {subTab === "technical" && (
        <div className="space-y-6">
          {/* Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Material Receipt</span>
              <p className="text-xl font-bold font-mono text-slate-800 mt-0.5">
                {technicalData?.countsByType?.MATERIAL_RECEIPT ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">MICC records logged</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Factory Acceptance (FAT)</span>
              <p className="text-xl font-bold font-mono text-purple-700 mt-0.5">
                {technicalData?.countsByType?.FAT ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">OEM factory test protocols</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Site Acceptance (SAT)</span>
              <p className="text-xl font-bold font-mono text-emerald-700 mt-0.5">
                {technicalData?.countsByType?.SAT ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Site installation testing</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">IT / Configuration</span>
              <p className="text-xl font-bold font-mono text-sky-700 mt-0.5">
                {technicalData?.countsByType?.IT_CONFIGURATION ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Software & network tests</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Commissioning</span>
              <p className="text-xl font-bold font-mono text-emerald-800 mt-0.5">
                {technicalData?.countsByType?.COMMISSIONING ?? 0}
              </p>
              <span className="text-[10px] text-slate-400">Commercial handover stages</span>
            </div>
          </div>

          {/* Technical Execution Register */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-emerald-700" />
                  E&M, Electrical & IT Technical Execution Register
                </h3>
                <p className="text-xs text-slate-500">
                  Captures material receipts (MICC), FAT/SAT test protocols, OEM factory inspections, and IT configuration handovers.
                </p>
              </div>

              <button
                onClick={() => setAddTechRecordModal(true)}
                className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Technical Record
              </button>
            </div>

            {(!technicalData?.records || technicalData.records.length === 0) ? (
              <div className="p-12 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No technical execution or test records registered yet. Click &quot;Add Technical Record&quot; to log material receipts or FAT/SAT results.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-3">Equipment / Item</th>
                      <th className="py-3 px-2 text-center">Type</th>
                      <th className="py-3 px-2">Date & Location</th>
                      <th className="py-3 px-2">Procedure / Spec Ref</th>
                      <th className="py-3 px-4">Observations & Outcome</th>
                      <th className="py-3 px-2 text-center">Certificate Ref</th>
                      <th className="py-3 px-2 text-center">Defect Status</th>
                      <th className="py-3 px-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {technicalData.records.map((r: any) => {
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900 block">{r.equipmentReference}</span>
                            {r.serialNumber && <span className="font-mono text-[10px] text-slate-500 block">S/N: {r.serialNumber}</span>}
                            {r.supplierOem && <span className="font-mono text-[10px] text-purple-700 block">OEM: {r.supplierOem}</span>}
                          </td>

                          <td className="py-3 px-2 text-center whitespace-nowrap">
                            <span className="font-mono text-[10px] font-bold uppercase bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                              {r.recordType.replace(/_/g, " ")}
                            </span>
                          </td>

                          <td className="py-3 px-2 whitespace-nowrap">
                            <span className="font-mono text-[11px] text-slate-700 block">
                              {format(new Date(r.eventDate), "dd MMM yyyy")}
                            </span>
                            <span className="text-[10px] text-slate-500 block">{r.location || "Site"}</span>
                          </td>

                          <td className="py-3 px-2 font-mono text-[11px] text-slate-700">
                            {r.procedureReference || "—"}
                          </td>

                          <td className="py-3 px-4">
                            <p className="text-slate-800">{r.observations}</p>
                            {r.witnesses && (
                              <p className="text-[10px] text-slate-500 mt-0.5 italic">Witnesses: {r.witnesses}</p>
                            )}
                          </td>

                          <td className="py-3 px-2 text-center whitespace-nowrap">
                            {r.certificateReference ? (
                              <span className="font-mono text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                {r.certificateReference}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">—</span>
                            )}
                          </td>

                          <td className="py-3 px-2 text-center whitespace-nowrap">
                            <span
                              className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                                r.outcomeResult === "ACCEPTED"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : r.outcomeResult === "REJECTED"
                                  ? "bg-rose-50 text-rose-800 border-rose-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {r.outcomeResult}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <button
                              onClick={() => setUpdateTechModal(r)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-semibold cursor-pointer"
                            >
                              Update / Cert
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD ACTIVITY / MILESTONE */}
      {/* ========================================================================= */}
      {addActivityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Add WBS Activity / Milestone</h3>
              <button onClick={() => setAddActivityModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                try {
                  const res = await fetch(`/api/projects/${project.id}/execution/schedule`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      title: formData.get("title"),
                      description: formData.get("description"),
                      baselineStartDate: formData.get("baselineStartDate"),
                      baselineEndDate: formData.get("baselineEndDate"),
                      responsibleParty: formData.get("responsibleParty"),
                      scopeItemId: formData.get("scopeItemId") || null,
                    }),
                  });
                  if (!res.ok) {
                    const d = await res.json();
                    throw new Error(d.error || "Failed to create activity");
                  }
                  setAddActivityModal(false);
                  fetchSchedule();
                  onRefresh();
                } catch (err: any) {
                  alert(err.message);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Activity Title *</label>
                <input
                  name="title"
                  required
                  placeholder="e.g. Turbine Alignment & Shaft Realignment"
                  className="w-full border rounded-lg p-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <textarea name="description" rows={2} className="w-full border rounded-lg p-2" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Baseline Start Date *</label>
                  <input name="baselineStartDate" type="date" required className="w-full border rounded-lg p-2" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Baseline Finish Date *</label>
                  <input name="baselineEndDate" type="date" required className="w-full border rounded-lg p-2" />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Responsible Party</label>
                <input
                  name="responsibleParty"
                  defaultValue="CONTRACTOR"
                  placeholder="e.g. M/s Voith-Andritz / EIC Team"
                  className="w-full border rounded-lg p-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setAddActivityModal(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e]">
                  Save Activity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: REPORT PROGRESS */}
      {/* ========================================================================= */}
      {reportProgressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Report Activity Physical Progress</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">{reportProgressModal.title}</p>
              </div>
              <button onClick={() => setReportProgressModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                try {
                  const res = await fetch(
                    `/api/projects/${project.id}/execution/milestones/${reportProgressModal.id}/progress`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        reportedPercent: formData.get("reportedPercent"),
                        submissionChannel: formData.get("submissionChannel"),
                        evidenceUrl: formData.get("evidenceUrl"),
                        remarks: formData.get("remarks"),
                        forecastEndDate: formData.get("forecastEndDate") || null,
                      }),
                    }
                  );
                  if (!res.ok) {
                    const d = await res.json();
                    throw new Error(d.error || "Failed to submit progress");
                  }
                  setReportProgressModal(null);
                  fetchSchedule();
                  onRefresh();
                } catch (err: any) {
                  alert(err.message);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Reported Physical Progress (%) *</label>
                <input
                  name="reportedPercent"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  required
                  defaultValue={reportProgressModal.reportedProgressPercent || 0}
                  className="w-full border rounded-lg p-2 font-mono font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Submission Channel / Source</label>
                <Select
                  name="submissionChannel"
                  defaultValue="PORTAL"
                  className="w-full"
                  triggerClassName="w-full border rounded-lg p-2 font-semibold"
                  aria-label="Submission Channel or Source"
                >
                  <option value="PORTAL">Contractor Portal Entry</option>
                  <option value="PHYSICAL_COPY">Physical Hardcopy Measurement / Letter</option>
                  <option value="EMAIL">Official Email Submission</option>
                  <option value="JOINT_MEASUREMENT">Joint Field Measurement Protocol</option>
                  <option value="OFFICIAL_LETTER">Official Dispatch Letter</option>
                </Select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Revised Forecast Completion Date</label>
                <input
                  name="forecastEndDate"
                  type="date"
                  defaultValue={
                    reportProgressModal.forecastEndDate
                      ? new Date(reportProgressModal.forecastEndDate).toISOString().split("T")[0]
                      : ""
                  }
                  className="w-full border rounded-lg p-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Supporting Document / Inspection Photo Attachment</label>
                <input type="hidden" name="evidenceUrl" value={progressEvidenceUrl} />
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    disabled={progressEvidenceUploading}
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0];
                        setProgressEvidenceUploading(true);
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          fd.append("projectId", project.id);
                          fd.append("category", "PROGRESS_EVIDENCE");
                          fd.append("title", `Progress Evidence - ${reportProgressModal?.title || file.name}`);
                          const res = await fetch("/api/upload", { method: "POST", body: fd });
                          if (res.ok) {
                            const data = await res.json();
                            setProgressEvidenceUrl(data.fileUrl);
                          }
                        } catch (err) {
                          console.error(err);
                        } finally {
                          setProgressEvidenceUploading(false);
                        }
                      }
                    }}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-200 rounded-lg p-1.5 cursor-pointer"
                  />
                </div>
                {progressEvidenceUploading && (
                  <p className="text-[11px] text-[#0077b6] flex items-center gap-1 mt-1 font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" /> Uploading photo/evidence...
                  </p>
                )}
                {progressEvidenceUrl && !progressEvidenceUploading && (
                  <p className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Attached: <a href={progressEvidenceUrl} target="_blank" rel="noreferrer" className="underline font-mono">{progressEvidenceUrl}</a>
                  </p>
                )}
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Progress Remarks</label>
                <textarea
                  name="remarks"
                  rows={2}
                  placeholder="Details of physical work completed on ground"
                  className="w-full border rounded-lg p-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setReportProgressModal(null)}
                  className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-sky-700 text-white font-bold rounded-lg hover:bg-sky-800">
                  Submit Progress
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: VERIFY PROGRESS */}
      {/* ========================================================================= */}
      {verifyProgressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Verify Activity Physical Progress</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">{verifyProgressModal.title}</p>
              </div>
              <button onClick={() => setVerifyProgressModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                try {
                  const res = await fetch(
                    `/api/projects/${project.id}/execution/milestones/${verifyProgressModal.id}/progress`,
                    {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        verifiedPercent: formData.get("verifiedPercent"),
                        verificationStatus: formData.get("verificationStatus"),
                        verificationRemarks: formData.get("verificationRemarks"),
                      }),
                    }
                  );
                  if (!res.ok) {
                    const d = await res.json();
                    throw new Error(d.error || "Failed to verify progress");
                  }
                  setVerifyProgressModal(null);
                  fetchSchedule();
                  onRefresh();
                } catch (err: any) {
                  alert(err.message);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Contractor Claimed Progress</span>
                <span className="text-base font-bold font-mono text-sky-800">
                  {verifyProgressModal.reportedProgressPercent || 0}%
                </span>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Verified Progress (%) *</label>
                <input
                  name="verifiedPercent"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  required
                  defaultValue={verifyProgressModal.reportedProgressPercent || 0}
                  className="w-full border rounded-lg p-2 font-mono font-bold text-emerald-800"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Verification Decision *</label>
                <Select
                  name="verificationStatus"
                  defaultValue="VERIFIED"
                  className="w-full"
                  triggerClassName="w-full border rounded-lg p-2 font-semibold"
                  aria-label="Verification Decision"
                >
                  <option value="VERIFIED">VERIFIED — Accepted as on-ground physical progress</option>
                  <option value="REJECTED">REJECTED — Measurements/evidence insufficient</option>
                  <option value="UNDER_REVIEW">UNDER_REVIEW — Joint site verification pending</option>
                </Select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Inspection Officer Remarks *</label>
                <textarea
                  name="verificationRemarks"
                  required
                  rows={2}
                  placeholder="State basis of verification (site inspection reference, physical measurements, etc.)"
                  className="w-full border rounded-lg p-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setVerifyProgressModal(null)}
                  className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e]"
                >
                  Confirm Verification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: RECORD CIVIL MEASUREMENT BOOK (MB) ENTRY */}
      {/* ========================================================================= */}
      {addMbModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Record Measurement Book Entry</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Captures dimension-wise civil measurements against BOQ items</p>
              </div>
              <button onClick={() => setAddMbModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                try {
                  const res = await fetch(`/api/projects/${project.id}/execution/mb`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      scopeItemId: formData.get("scopeItemId"),
                      mbNumber: formData.get("mbNumber"),
                      pageNumber: formData.get("pageNumber"),
                      entryDate: formData.get("entryDate"),
                      workLocation: formData.get("workLocation"),
                      description: formData.get("description"),
                      dimensionLength: formData.get("dimensionLength"),
                      dimensionBreadth: formData.get("dimensionBreadth"),
                      dimensionDepth: formData.get("dimensionDepth"),
                      dimensionParticulars: formData.get("dimensionParticulars"),
                      measuredQuantity: formData.get("measuredQuantity"),
                      unit: formData.get("unit"),
                      measuredByName: formData.get("measuredByName"),
                      checkedByName: formData.get("checkedByName"),
                      contractorRepresentative: formData.get("contractorRepresentative"),
                      contractorAcknowledged: formData.get("contractorAcknowledged") === "on",
                      submissionChannel: formData.get("submissionChannel"),
                      isExcessAuthorized: formData.get("isExcessAuthorized") === "on",
                      excessAuthorizationRef: formData.get("excessAuthorizationRef"),
                      documentUrl: formData.get("documentUrl"),
                      remarks: formData.get("remarks"),
                    }),
                  });
                  if (!res.ok) {
                    const d = await res.json();
                    throw new Error(d.error || "Failed to record MB entry");
                  }
                  setAddMbModal(false);
                  fetchMb();
                  onRefresh();
                } catch (err: any) {
                  alert(err.message);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Contract Scope (BOQ) Item *</label>
                <Select
                  name="scopeItemId"
                  required
                  value={selectedScopeItemIdForMb}
                  onChange={(e) => setSelectedScopeItemIdForMb(e.target.value)}
                  className="w-full"
                  triggerClassName="w-full border rounded-lg p-2 font-semibold"
                  aria-label="Contract Scope (BOQ) Item"
                  placeholder="-- Select BOQ Item --"
                >
                  <option value="">-- Select BOQ Item --</option>
                  {project.scopeItems?.map((i: any) => (
                    <option key={i.id} value={i.id}>
                      {i.itemNumber} - {i.description} (Contract: {i.quantity} {i.unit})
                    </option>
                  ))}
                </Select>
              </div>

              {selectedScopeItemIdForMb && (() => {
                const activeScopeItem = project.scopeItems?.find((i: any) => i.id === selectedScopeItemIdForMb);
                const activeMethod = determineMeasurementMethod(activeScopeItem?.unit);
                return (
                  <div className="bg-sky-50 border border-sky-200 text-sky-950 p-2.5 rounded-lg flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-sky-600"></span>
                        Measurement Method: {activeMethod.name} ({activeMethod.formulaLabel})
                      </span>
                      <span className="text-[11px] text-slate-600 block mt-0.5">
                        Unit: <span className="font-mono font-bold text-slate-800">{activeScopeItem?.unit}</span> • {activeMethod.formulaDescription}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] font-bold bg-sky-200/70 text-sky-900 px-2 py-0.5 rounded">
                      {activeMethod.method}
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">MB Number *</label>
                  <input name="mbNumber" required placeholder="e.g. MB-BGL2-01" className="w-full border rounded-lg p-2 font-mono" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Page Number *</label>
                  <input name="pageNumber" type="number" required placeholder="e.g. 15" className="w-full border rounded-lg p-2 font-mono" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Measurement Date *</label>
                  <input name="entryDate" type="date" required className="w-full border rounded-lg p-2" />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Location of Measured Work *</label>
                <input name="workLocation" required placeholder="e.g. Penstock Shaft 2, Chainage 140m to 190m" className="w-full border rounded-lg p-2" />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description of Work *</label>
                <input name="description" required placeholder="e.g. Hydro-blasting and epoxy lining on penstock interior" className="w-full border rounded-lg p-2" />
              </div>

              {(() => {
                const activeScopeItem = project.scopeItems?.find((i: any) => i.id === selectedScopeItemIdForMb);
                const activeMethod = determineMeasurementMethod(activeScopeItem?.unit);
                return (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 block text-[11px]">
                        Measurement Particulars & Dimensions ({activeMethod.formulaLabel})
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        Target Unit: {activeScopeItem?.unit || "cum / sqm / m / Nos"}
                      </span>
                    </div>

                    {activeMethod.method === "VOLUME" && (
                      <div className="grid grid-cols-4 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block">Length (m) *</label>
                          <input name="dimensionLength" type="number" step="0.01" placeholder="Length (m)" className="w-full border rounded p-1.5 font-mono text-xs" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block">Breadth (m) *</label>
                          <input name="dimensionBreadth" type="number" step="0.01" placeholder="Breadth (m)" className="w-full border rounded p-1.5 font-mono text-xs" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block">Depth (m) *</label>
                          <input name="dimensionDepth" type="number" step="0.001" placeholder="Depth (m)" className="w-full border rounded p-1.5 font-mono text-xs" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block font-bold text-emerald-800">Volume ({activeScopeItem?.unit || "cum"}) *</label>
                          <input name="measuredQuantity" type="number" step="0.01" required placeholder="Qty" className="w-full border rounded p-1.5 font-mono font-bold text-emerald-800 text-xs" />
                        </div>
                      </div>
                    )}

                    {activeMethod.method === "AREA" && (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block">Length (m) *</label>
                          <input name="dimensionLength" type="number" step="0.01" placeholder="Length (m)" className="w-full border rounded p-1.5 font-mono text-xs" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block">Breadth / Perimeter (m) *</label>
                          <input name="dimensionBreadth" type="number" step="0.01" placeholder="Breadth / Perimeter" className="w-full border rounded p-1.5 font-mono text-xs" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block font-bold text-emerald-800">Area ({activeScopeItem?.unit || "sqm"}) *</label>
                          <input name="measuredQuantity" type="number" step="0.01" required placeholder="Qty" className="w-full border rounded p-1.5 font-mono font-bold text-emerald-800 text-xs" />
                        </div>
                      </div>
                    )}

                    {activeMethod.method === "LINEAR" && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block">Running Length / Distance (m) *</label>
                          <input name="dimensionLength" type="number" step="0.01" placeholder="Length (m)" className="w-full border rounded p-1.5 font-mono text-xs" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block font-bold text-emerald-800">Length ({activeScopeItem?.unit || "m"}) *</label>
                          <input name="measuredQuantity" type="number" step="0.01" required placeholder="Qty" className="w-full border rounded p-1.5 font-mono font-bold text-emerald-800 text-xs" />
                        </div>
                      </div>
                    )}

                    {(activeMethod.method === "WEIGHT" || activeMethod.method === "COUNT" || activeMethod.method === "CUSTOM") && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block font-bold text-emerald-800">Quantity Measured ({activeScopeItem?.unit || "Unit"}) *</label>
                          <input name="measuredQuantity" type="number" step="0.001" required placeholder="Count / Weight" className="w-full border rounded p-1.5 font-mono font-bold text-emerald-800 text-xs" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block">Calculation Method Notes</label>
                          <input name="dimensionParticulars" placeholder={activeMethod.defaultParticularsHint} className="w-full border rounded p-1.5 text-xs font-mono" />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="text-[10px] text-slate-500 block mb-0.5">Engineering Particulars / Location Chainage</label>
                      <input name="dimensionParticulars" placeholder={activeMethod.defaultParticularsHint} className="w-full border rounded p-1.5 text-[11px]" />
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Measured-by Officer Name *</label>
                  <input name="measuredByName" required defaultValue="Site Engineer" className="w-full border rounded-lg p-2" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Checked/Verified-by Officer Name</label>
                  <input name="checkedByName" placeholder="e.g. Assistant Executive Engineer" className="w-full border rounded-lg p-2" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Submission Channel</label>
                  <Select
                    name="submissionChannel"
                    defaultValue="JOINT_MEASUREMENT"
                    className="w-full"
                    triggerClassName="w-full border rounded-lg p-2 font-semibold"
                    aria-label="Submission Channel"
                  >
                    <option value="JOINT_MEASUREMENT">Joint Field Measurement Protocol</option>
                    <option value="PHYSICAL_COPY">Physical Hardcopy MB</option>
                    <option value="EMAIL">Email Dispatch</option>
                    <option value="OFFICIAL_LETTER">Official Site Letter</option>
                  </Select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contractor Rep & Ack</label>
                  <div className="flex items-center gap-2 mt-2">
                    <input type="checkbox" name="contractorAcknowledged" id="contAck" className="rounded" />
                    <label htmlFor="contAck" className="text-slate-700">Contractor Representative Acknowledged</label>
                  </div>
                </div>
              </div>

              <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-200 space-y-2">
                <div className="flex items-center gap-2">
                  <input type="checkbox" name="isExcessAuthorized" id="excessAuth" className="rounded text-amber-600" />
                  <label htmlFor="excessAuth" className="font-bold text-amber-900 text-xs">
                    Authorize Contractual Excess (if measurement exceeds BOQ limit)
                  </label>
                </div>
                <input
                  name="excessAuthorizationRef"
                  placeholder="Variation Order / Technical Sanction Revision Reference"
                  className="w-full border rounded p-1.5 text-[11px] font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setAddMbModal(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e]">
                  Record Measurement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: RECORD SITE INSPECTION */}
      {/* ========================================================================= */}
      {addInspectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Record Site Inspection & Quality Log</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Formal inspection report and Non-Conformance Report (NCR) issuance</p>
              </div>
              <button onClick={() => setAddInspectionModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                try {
                  const res = await fetch(`/api/projects/${project.id}/execution/inspections`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      inspectionRef: formData.get("inspectionRef"),
                      inspectionDate: formData.get("inspectionDate"),
                      location: formData.get("location"),
                      inspectionType: formData.get("inspectionType"),
                      inspectingOfficerName: formData.get("inspectingOfficerName"),
                      participants: formData.get("participants"),
                      observations: formData.get("observations"),
                      complianceResult: formData.get("complianceResult"),
                      correctiveActionRequired: formData.get("correctiveActionRequired"),
                      responsibleParty: formData.get("responsibleParty"),
                      targetClosureDate: formData.get("targetClosureDate") || null,
                      submissionChannel: formData.get("submissionChannel"),
                    }),
                  });
                  if (!res.ok) {
                    const d = await res.json();
                    throw new Error(d.error || "Failed to record site inspection");
                  }
                  setAddInspectionModal(false);
                  fetchInspections();
                  onRefresh();
                } catch (err: any) {
                  alert(err.message);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Inspection Reference</label>
                  <input name="inspectionRef" placeholder="Auto-generated if empty" className="w-full border rounded-lg p-2 font-mono" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Inspection Date *</label>
                  <input name="inspectionDate" type="date" required className="w-full border rounded-lg p-2" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Inspection Type *</label>
                  <Select
                    name="inspectionType"
                    defaultValue="ROUTINE_QUALITY"
                    className="w-full"
                    triggerClassName="w-full border rounded-lg p-2 font-semibold"
                    aria-label="Inspection Type"
                  >
                    <option value="ROUTINE_QUALITY">Routine Quality Check</option>
                    <option value="PRE_CONCRETING">Pre-Concreting Pour Card</option>
                    <option value="MATERIAL_INSPECTION">Material Inspection</option>
                    <option value="STAGE_CLEARANCE">Stage Clearance</option>
                    <option value="SAFETY">Safety Audit</option>
                    <option value="FINAL_INSPECTION">Final Pre-Commissioning</option>
                  </Select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Location *</label>
                  <input name="location" required placeholder="e.g. Powerhouse Valve Chamber" className="w-full border rounded-lg p-2" />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Inspecting Officer Name *</label>
                <input name="inspectingOfficerName" required defaultValue="Site Quality Engineer" className="w-full border rounded-lg p-2" />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Attending Participants</label>
                <input name="participants" placeholder="e.g. AE Quality, Contractor QA/QC Lead" className="w-full border rounded-lg p-2" />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Observations & Technical Findings *</label>
                <textarea name="observations" required rows={3} placeholder="Record observations, concrete slump, weld test results, etc." className="w-full border rounded-lg p-2" />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Compliance Result *</label>
                <Select
                  name="complianceResult"
                  defaultValue="COMPLIANT"
                  className="w-full"
                  triggerClassName="w-full border rounded-lg p-2 font-bold text-emerald-800"
                  aria-label="Compliance Result"
                >
                  <option value="COMPLIANT">COMPLIANT — Conforms to technical specifications</option>
                  <option value="NON_COMPLIANT">NON_COMPLIANT — Issue Non-Conformance Report (NCR)</option>
                  <option value="CONDITIONAL_PASS">CONDITIONAL_PASS — Rectifications required</option>
                </Select>
              </div>

              <div className="bg-rose-50/80 p-3 rounded-xl border border-rose-200 space-y-2">
                <span className="font-bold text-rose-900 block text-[11px]">Non-Conformance Report (NCR) Fields</span>
                <div>
                  <label className="text-[10px] text-rose-700 block">Corrective Action Required</label>
                  <input name="correctiveActionRequired" placeholder="e.g. Grind and reweld porosity defects with DP test re-check" className="w-full border rounded p-1.5 text-[11px]" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-rose-700 block">Responsible Party</label>
                    <input name="responsibleParty" defaultValue={project.contractorName} className="w-full border rounded p-1.5 text-[11px]" />
                  </div>
                  <div>
                    <label className="text-[10px] text-rose-700 block">Target Closure Date</label>
                    <input name="targetClosureDate" type="date" className="w-full border rounded p-1.5 text-[11px]" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setAddInspectionModal(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e]">
                  Record Inspection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: REINSPECT / CLOSE NCR */}
      {/* ========================================================================= */}
      {inspectionActionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Reinspect & Close NCR</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">NCR #{inspectionActionModal.ncrNumber || inspectionActionModal.inspectionRef}</p>
              </div>
              <button onClick={() => setInspectionActionModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                try {
                  const res = await fetch(
                    `/api/projects/${project.id}/execution/inspections/${inspectionActionModal.id}`,
                    {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        reinspectionNotes: formData.get("reinspectionNotes"),
                        closureEvidenceUrl: formData.get("closureEvidenceUrl"),
                        isClosed: formData.get("isClosed") === "on",
                      }),
                    }
                  );
                  if (!res.ok) {
                    const d = await res.json();
                    throw new Error(d.error || "Failed to update inspection");
                  }
                  setInspectionActionModal(null);
                  fetchInspections();
                  onRefresh();
                } catch (err: any) {
                  alert(err.message);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Re-inspection Findings & Observations *</label>
                <textarea
                  name="reinspectionNotes"
                  required
                  rows={3}
                  placeholder="Details of physical re-inspection after corrective action completed"
                  className="w-full border rounded-lg p-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Closure Evidence Document / Report Attachment</label>
                <input type="hidden" name="closureEvidenceUrl" value={closureEvidenceUrlVal} />
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    disabled={closureEvidenceUploading}
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0];
                        setClosureEvidenceUploading(true);
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          fd.append("projectId", project.id);
                          fd.append("category", "QUALITY_CLEARANCE");
                          fd.append("title", `NCR Closure Clearance - ${file.name}`);
                          const res = await fetch("/api/upload", { method: "POST", body: fd });
                          if (res.ok) {
                            const data = await res.json();
                            setClosureEvidenceUrlVal(data.fileUrl);
                          }
                        } catch (err) {
                          console.error(err);
                        } finally {
                          setClosureEvidenceUploading(false);
                        }
                      }
                    }}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-200 rounded-lg p-1.5 cursor-pointer"
                  />
                </div>
                {closureEvidenceUploading && (
                  <p className="text-[11px] text-[#0077b6] flex items-center gap-1 mt-1 font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" /> Uploading closure evidence...
                  </p>
                )}
                {closureEvidenceUrlVal && !closureEvidenceUploading && (
                  <p className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Attached: <a href={closureEvidenceUrlVal} target="_blank" rel="noreferrer" className="underline font-mono">{closureEvidenceUrlVal}</a>
                  </p>
                )}
              </div>
              <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 flex items-center gap-2">
                <input type="checkbox" name="isClosed" id="isClosedNcr" defaultChecked className="rounded text-emerald-700" />
                <label htmlFor="isClosedNcr" className="font-bold text-emerald-900 text-xs">
                  Formally Close NCR and certify compliance
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setInspectionActionModal(null)}
                  className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e]">
                  Save & Close NCR
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 7: ADD E&M, FAT/SAT, IT TECHNICAL RECORD */}
      {/* ========================================================================= */}
      {addTechRecordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Add Technical Execution Record</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Logs Material Receipts (MICC), FAT, SAT, or IT configurations</p>
              </div>
              <button onClick={() => setAddTechRecordModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                try {
                  const res = await fetch(`/api/projects/${project.id}/execution/technical`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      recordType: formData.get("recordType"),
                      equipmentReference: formData.get("equipmentReference"),
                      scopeItemId: formData.get("scopeItemId") || null,
                      serialNumber: formData.get("serialNumber"),
                      supplierOem: formData.get("supplierOem"),
                      location: formData.get("location"),
                      eventDate: formData.get("eventDate"),
                      procedureReference: formData.get("procedureReference"),
                      observations: formData.get("observations"),
                      outcomeResult: formData.get("outcomeResult"),
                      certificateReference: formData.get("certificateReference"),
                      witnesses: formData.get("witnesses"),
                      responsibleOfficer: formData.get("responsibleOfficer"),
                    }),
                  });
                  if (!res.ok) {
                    const d = await res.json();
                    throw new Error(d.error || "Failed to record technical test");
                  }
                  setAddTechRecordModal(false);
                  fetchTechnical();
                  onRefresh();
                } catch (err: any) {
                  alert(err.message);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Record Type *</label>
                <Select
                  name="recordType"
                  defaultValue="MATERIAL_RECEIPT"
                  className="w-full"
                  triggerClassName="w-full border rounded-lg p-2 font-bold text-purple-800"
                  aria-label="Record Type"
                >
                  <option value="MATERIAL_RECEIPT">Material Receipt & Clearance (MICC)</option>
                  <option value="FAT">Factory Acceptance Testing (FAT)</option>
                  <option value="SAT">Site Acceptance Testing (SAT)</option>
                  <option value="IT_CONFIGURATION">IT / Gateway Configuration & Cyber Security</option>
                  <option value="COMMISSIONING">Commercial Trial Run & Handover</option>
                </Select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Equipment / Item Reference *</label>
                <input name="equipmentReference" required placeholder="e.g. EQ-01: 150MW Francis Turbine Runner" className="w-full border rounded-lg p-2" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Serial Number</label>
                  <input name="serialNumber" placeholder="e.g. SN-VH-2026-904" className="w-full border rounded-lg p-2 font-mono" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Supplier / OEM</label>
                  <input name="supplierOem" placeholder="e.g. Voith Hydro GmbH / Andritz" className="w-full border rounded-lg p-2 font-semibold" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Event Date *</label>
                  <input name="eventDate" type="date" required className="w-full border rounded-lg p-2" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Location *</label>
                  <input name="location" required placeholder="e.g. Heidenheim Works / Baglihar Bay" className="w-full border rounded-lg p-2" />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Test Procedure / Standard Reference</label>
                <input name="procedureReference" placeholder="e.g. IEC 60193 / ISO 9001 Protocol 3.2" className="w-full border rounded-lg p-2 font-mono text-[11px]" />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Test Observations & Results *</label>
                <textarea name="observations" required rows={3} placeholder="Observations, dynamic balancing, hydro pressure test result" className="w-full border rounded-lg p-2" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Outcome Result *</label>
                  <Select
                    name="outcomeResult"
                    defaultValue="ACCEPTED"
                    className="w-full"
                    triggerClassName="w-full border rounded-lg p-2 font-bold text-emerald-800"
                    aria-label="Outcome Result"
                  >
                    <option value="ACCEPTED">ACCEPTED — Cleared without reservation</option>
                    <option value="REJECTED">REJECTED — Defects identified</option>
                    <option value="CONDITIONAL_ACCEPTANCE">CONDITIONAL — Subject to punch list</option>
                  </Select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Certificate Reference (MICC/FAT)</label>
                  <input name="certificateReference" placeholder="e.g. MICC-JKSPDC-2026-08" className="w-full border rounded-lg p-2 font-mono" />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Witnesses & Attending Officers</label>
                <input name="witnesses" placeholder="e.g. Chief Engineer Gen, OEM Representative, Site Eng" className="w-full border rounded-lg p-2" />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setAddTechRecordModal(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e]">
                  Save Technical Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 8: VIEW REVISIONS AUDIT (MB & INSPECTION) */}
      {/* ========================================================================= */}
      {viewMbRevisionsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">MB Entry Revision Audit History</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">{viewMbRevisionsModal.mbNumber} - Page {viewMbRevisionsModal.pageNumber}</p>
              </div>
              <button onClick={() => setViewMbRevisionsModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
              {viewMbRevisionsModal.revisions?.map((rev: any) => (
                <div key={rev.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-800">Rev #{rev.revisionNumber}</span>
                    <span className="font-mono text-[10px] text-slate-400">{format(new Date(rev.createdAt), "dd MMM yy HH:mm")}</span>
                  </div>
                  <p className="font-bold text-slate-900">
                    Quantity: {rev.previousQuantity} → {rev.revisedQuantity}
                  </p>
                  <p className="text-slate-600 italic">Reason: {rev.changeReason}</p>
                  <p className="text-[10px] text-slate-400 font-mono">Authorized By: {rev.authorizedBy}</p>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2 border-t">
              <button onClick={() => setViewMbRevisionsModal(null)} className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50 text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 9: VIEW INSPECTION AUDIT LOGS */}
      {/* ========================================================================= */}
      {viewAuditLogsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Inspection Audit Log & History</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">{viewAuditLogsModal.inspectionRef}</p>
              </div>
              <button onClick={() => setViewAuditLogsModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
              {viewAuditLogsModal.auditLogs?.map((log: any) => (
                <div key={log.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-emerald-800 uppercase text-[10px]">{log.action}</span>
                    <span className="font-mono text-[10px] text-slate-400">{format(new Date(log.createdAt), "dd MMM yy HH:mm")}</span>
                  </div>
                  <p className="text-slate-800 font-medium">{log.details}</p>
                  <p className="text-[10px] text-slate-400 font-mono">By: {log.actorName} ({log.actorRole || "Officer"})</p>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2 border-t">
              <button onClick={() => setViewAuditLogsModal(null)} className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50 text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

