"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { AlertTriangle, Clock, Calendar, CheckCircle2, FileText, ShieldAlert } from "lucide-react";

interface DelayAnalyticsPanelProps {
  projectId: string;
  phaseId?: string;
  contractValue: number;
  userRole?: string;
  onSuccess?: () => void;
}

export function DelayAnalyticsPanel({ 
  projectId, 
  phaseId, 
  contractValue, 
  userRole = "NODAL_OFFICER", 
  onSuccess 
}: DelayAnalyticsPanelProps) {
  const [plannedDate, setPlannedDate] = useState("");
  const [actualDate, setActualDate] = useState("");
  const [delayAttribution, setDelayAttribution] = useState<"CONTRACTOR" | "JKSPDC" | "APPROVED_EXTENSION">("CONTRACTOR");
  const [customExtensionDays, setCustomExtensionDays] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [auditRecords, setAuditRecords] = useState<any[]>([]);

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
    fetchAuditRecords();
  }, [projectId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/delay-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phaseId,
          plannedDate,
          actualDate,
          contractValue,
          delayAttribution,
          reason,
          customExtensionDays,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setResult(data.analysis);
        fetchAuditRecords();
        if (onSuccess) onSuccess();
      } else {
        alert(data.error || "Failed to process delay & extension review");
      }
    } catch (err: any) {
      alert("Error submitting review: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-[#0d253d] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#533afd]" />
          Contractual Liquidated Damages (LD) & Time Extension (EOT) Engine
        </h3>
        <p className="text-xs text-[#64748d]">
          Assess contractual delay responsibilities, impose Liquidated Damages (LD) on contractor delays, or grant official Extension of Time (EOT)
        </p>
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Baseline Planned Date</label>
            <input
              type="date"
              required
              value={plannedDate}
              onChange={(e) => setPlannedDate(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Actual / Revised Completion Date</label>
            <input
              type="date"
              required
              value={actualDate}
              onChange={(e) => setActualDate(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Delay Responsibility & Attribution</label>
            <select
              value={delayAttribution}
              onChange={(e: any) => setDelayAttribution(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-semibold"
            >
              <option value="CONTRACTOR">Contractor Delay (Triggers Liquidated Damages - LD)</option>
              <option value="JKSPDC">JKSPDC Delay (Triggers Extension of Time - EOT)</option>
              <option value="APPROVED_EXTENSION">Approved Contractual Extension (EOT)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">
              Extension Days Granted (EOT Days)
            </label>
            <input
              type="number"
              min="0"
              placeholder="e.g. 15 days (Leave empty to auto-calculate)"
              value={customExtensionDays}
              onChange={(e) => setCustomExtensionDays(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Reason & Extension References</label>
          <textarea
            required
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Detailed explanation of delay cause, contractual clause reference, and approved EOT order details..."
            className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#533afd] hover:bg-[#4434d4] text-white text-xs font-semibold py-2.5 rounded-full transition-all"
        >
          {loading ? "Processing Assessment..." : "Submit Review & Apply LD / Extension of Time (EOT)"}
        </button>
      </form>

      {/* Latest Calculation Result */}
      {result && (
        <div className="p-4 border border-[#e3e8ee] rounded-xl bg-[#f6f9fc] space-y-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#0d253d]">Assessment Classification:</span>
            <span className="text-[#533afd] uppercase tracking-wider">{result.classification}</span>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs font-tabular pt-2 border-t border-[#e3e8ee]">
            <div>
              <span className="text-[#64748d] block text-[10px]">Delay Duration:</span>
              <span className="font-bold text-[#0d253d]">{result.delayDays} day(s)</span>
            </div>
            <div>
              <span className="text-[#64748d] block text-[10px]">LD Applied:</span>
              <span className="font-bold text-[#ea2261]">₹{result.ldAmount?.toLocaleString("en-IN")}</span>
            </div>
            <div>
              <span className="text-[#64748d] block text-[10px]">Extension Granted (EOT):</span>
              <span className="font-bold text-emerald-700">{result.extensionDaysGranted} day(s)</span>
            </div>
          </div>
          <p className="text-[11px] text-[#64748d] italic pt-1">{result.summary}</p>
        </div>
      )}

      {/* LD & Extension Audit History Log */}
      {auditRecords.length > 0 && (
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-bold text-[#0d253d] flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-slate-500" />
            Contractual LD & Extension Audit Records ({auditRecords.length})
          </h4>
          <div className="border border-[#e3e8ee] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8fafc] text-[#64748d] font-bold border-b border-[#e3e8ee]">
                  <tr>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Phase</th>
                    <th className="p-2.5">Attribution</th>
                    <th className="p-2.5">Delay</th>
                    <th className="p-2.5">LD Amount</th>
                    <th className="p-2.5">Extension (EOT)</th>
                    <th className="p-2.5">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e3e8ee]">
                  {auditRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono text-[11px] text-[#64748d]">
                        {format(new Date(r.createdAt), "MMM dd, yyyy")}
                      </td>
                      <td className="p-2.5 font-semibold text-[#0d253d]">
                        {r.phase?.title ? `Phase #${r.phase.sequenceOrder}: ${r.phase.title}` : "Project Baseline"}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`text-[9px] font-extrabold px-2 py-0.5 rounded border ${
                            r.ldApplied
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : r.extensionDaysGranted > 0
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-50 text-slate-700 border-slate-200"
                          }`}
                        >
                          {r.classification}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono font-bold text-[#0d253d]">{r.delayDays}d</td>
                      <td className="p-2.5 font-mono font-bold text-[#ea2261]">
                        ₹{r.ldAmount?.toLocaleString("en-IN")}
                      </td>
                      <td className="p-2.5 font-mono font-bold text-emerald-700">
                        {r.extensionDaysGranted}d EOT
                      </td>
                      <td className="p-2.5 text-[11px] text-[#64748d] max-w-[200px] truncate" title={r.reason}>
                        {r.reason}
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
