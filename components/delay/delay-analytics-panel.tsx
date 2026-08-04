"use client";

import { useState } from "react";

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
  userRole,
  onSuccess 
}: DelayAnalyticsPanelProps) {
  const [plannedDate, setPlannedDate] = useState("");
  const [actualDate, setActualDate] = useState("");
  const [delayAttribution, setDelayAttribution] = useState<"CONTRACTOR" | "JKSPDC" | "APPROVED_EXTENSION">("CONTRACTOR");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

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
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setResult(data.analysis);
        if (onSuccess) onSuccess();
      } else {
        alert(data.error || "Failed to process delay review");
      }
    } catch (err: any) {
      alert("Error submitting delay review: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[#0d253d]">Contractual Delay & LD Attribution Engine</h3>
        <p className="text-xs text-[#64748d]">Assess delay causes, compute Liquidated Damages (LD), and record Extension of Time (EOT)</p>
      </div>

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
            <label className="block text-xs font-medium text-[#64748d] mb-1">Actual / Revised End Date</label>
            <input
              type="date"
              required
              value={actualDate}
              onChange={(e) => setActualDate(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Delay Responsibility Attribution</label>
          <select
            value={delayAttribution}
            onChange={(e: any) => setDelayAttribution(e.target.value)}
            className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-semibold"
          >
            <option value="CONTRACTOR">Contractor Delay (Triggers Liquidated Damages - LD)</option>
            <option value="JKSPDC">JKSPDC Delay (Triggers Extension of Time - EOT)</option>
            <option value="APPROVED_EXTENSION">Approved Contractual Extension</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Reason & Contractual Notes</label>
          <textarea
            required
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Detailed explanation of delay cause and documentation references..."
            className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#533afd] hover:bg-[#4434d4] text-white text-xs font-semibold py-2.5 rounded-full transition-all"
        >
          {loading ? "Processing Calculation..." : "Submit Delay Review & Compute LD/EOT"}
        </button>
      </form>

      {result && (
        <div className="mt-4 p-4 border border-[#e3e8ee] rounded-xl bg-[#f6f9fc] space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#0d253d]">Classification:</span>
            <span className="text-[#533afd] uppercase">{result.classification}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-tabular pt-2 border-t border-[#e3e8ee]">
            <div>
              <span className="text-[#64748d] block text-[10px]">Delay Days:</span>
              <span className="font-bold text-[#0d253d]">{result.delayDays} day(s)</span>
            </div>
            <div>
              <span className="text-[#64748d] block text-[10px]">LD Applied Amount:</span>
              <span className="font-bold text-[#ea2261]">₹{result.ldAmount.toLocaleString("en-IN")}</span>
            </div>
          </div>
          <p className="text-[11px] text-[#64748d] italic pt-1">{result.summary}</p>
        </div>
      )}
    </div>
  );
}
