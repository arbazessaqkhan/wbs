"use client";

import { useState } from "react";
import { PhaseDTO } from "@/types";
import { Clock, Play, CheckCircle2 } from "lucide-react";

interface ProgressUpdateModalProps {
  projectId: string;
  phases: PhaseDTO[];
  onSuccess?: () => void;
}

export function ProgressUpdateModal({ projectId, phases, onSuccess }: ProgressUpdateModalProps) {
  const [selectedPhaseId, setSelectedPhaseId] = useState(phases[0]?.id || "");
  const [status, setStatus] = useState("IN_PROGRESS");
  const [actualStart, setActualStart] = useState("");
  const [actualEnd, setActualEnd] = useState("");
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
        alert("Phase execution progress updated successfully!");
        if (onSuccess) onSuccess();
      } else {
        alert(data.error || "Failed to update progress (Check gate dependency rules).");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
      <div>
        <span className="text-[10px] text-[#533afd] uppercase font-bold tracking-wider">Contractor Execution Action</span>
        <h3 className="text-sm font-semibold text-[#0d253d]">Update Actual Execution Progress & Status</h3>
        <p className="text-xs text-[#64748d]">Record actual start/end dates and field execution status for active phases</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Target Phase</label>
          <select
            value={selectedPhaseId}
            onChange={(e) => setSelectedPhaseId(e.target.value)}
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          >
            {phases.map((p) => (
              <option key={p.id} value={p.id}>
                Phase {p.sequenceOrder}: {p.title} ({p.status})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Phase Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            >
              <option value="STARTED">STARTED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="SUBMITTED">SUBMITTED FOR REVIEW</option>
              <option value="COMPLETED">COMPLETED</option>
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
          <label className="block text-xs font-medium text-[#64748d] mb-1">Execution Remarks / Field Notes</label>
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
            className="bg-[#533afd] text-white text-xs font-semibold px-6 py-2 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-2"
          >
            <Play className="w-3.5 h-3.5" />
            {loading ? "Updating..." : "Submit Actual Progress Update"}
          </button>
        </div>
      </form>
    </div>
  );
}
