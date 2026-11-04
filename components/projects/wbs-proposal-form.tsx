"use client";

import { useState } from "react";
import { PhaseDTO } from "@/types";
import { Calendar, Save, CheckCircle, UploadCloud, FileText, Loader2 } from "lucide-react";

interface WbsProposalFormProps {
  projectId: string;
  phases: PhaseDTO[];
  onSuccess?: () => void;
}

export function WbsProposalForm({ projectId, phases, onSuccess }: WbsProposalFormProps) {
  const [phaseDates, setPhaseDates] = useState(
    phases.map((p) => ({
      id: p.id,
      title: p.title,
      plannedStart: p.plannedStart ? new Date(p.plannedStart).toISOString().split("T")[0] : "",
      plannedEnd: p.plannedEnd ? new Date(p.plannedEnd).toISOString().split("T")[0] : "",
    }))
  );
  const [wbsFiles, setWbsFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleDateChange = (id: string, field: "plannedStart" | "plannedEnd", value: string) => {
    setPhaseDates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleSaveWbs = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSaved(false);

    try {
      // Update each phase planned dates
      for (const item of phaseDates) {
        await fetch(`/api/projects/${projectId}/phases/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plannedStart: item.plannedStart,
            plannedEnd: item.plannedEnd,
          }),
        });
      }

      // Upload attached documents if any
      if (wbsFiles.length > 0) {
        for (const file of wbsFiles) {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("projectId", projectId);
          formData.append("title", file.name);
          formData.append("category", "WBS_SCHEDULE");

          await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });
        }
      }

      // Update project wbsStatus
      await fetch(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wbsStatus: "SUBMITTED_FOR_REVIEW",
          wbsSubmittedAt: new Date().toISOString(),
        }),
      });

      setSaved(true);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      alert("Failed to save WBS schedule proposal: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] text-[#047857] uppercase font-bold tracking-wider">Contractor WBS Action</span>
          <h3 className="text-sm font-semibold text-[#0d253d]">Propose Work Breakdown Schedule (WBS) & Submission Documents</h3>
          <p className="text-xs text-[#64748d]">Submit phase-wise planned dates and upload required initial submission documents to Nodal Officer</p>
        </div>
        {saved && (
          <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
            <CheckCircle className="w-3.5 h-3.5" /> WBS Schedule & Docs Submitted
          </span>
        )}
      </div>

      <form onSubmit={handleSaveWbs} className="space-y-4">
        <fieldset disabled={loading} className="space-y-4 border-0 p-0 m-0 min-w-0">
        <div className="space-y-3">
          {phaseDates.map((phase, idx) => (
            <div key={phase.id} className="p-3 border border-[#e3e8ee] rounded-lg bg-[#f6f9fc] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#06281e] text-white text-[11px] font-bold flex items-center justify-center">
                  {idx + 1}
                </span>
                <span className="text-xs font-medium text-[#0d253d]">{phase.title}</span>
              </div>

              <div className="flex items-center gap-3">
                <div>
                  <label className="text-[10px] text-[#64748d] block font-medium">Proposed Start</label>
                  <input
                    type="date"
                    required
                    value={phase.plannedStart}
                    onChange={(e) => handleDateChange(phase.id, "plannedStart", e.target.value)}
                    className="bg-white border border-[#a8c3de] rounded-md px-2 py-1 text-xs text-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#64748d] block font-medium">Proposed End</label>
                  <input
                    type="date"
                    required
                    value={phase.plannedEnd}
                    onChange={(e) => handleDateChange(phase.id, "plannedEnd", e.target.value)}
                    className="bg-white border border-[#a8c3de] rounded-md px-2 py-1 text-xs text-[#0d253d]"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* File attachment upload box */}
        <div className="p-4 border border-dashed border-[#a8c3de] rounded-xl bg-[#f6f9fc] space-y-2">
          <label className="block text-xs font-semibold text-[#0d253d] flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-[#047857]" /> Attach Submission Documents (WBS File, Quality Plan, Safety Plan, BG)
          </label>
          <input
            type="file"
            multiple
            onChange={(e) => {
              if (e.target.files) {
                setWbsFiles(Array.from(e.target.files));
              }
            }}
            className="w-full bg-white border border-[#a8c3de] rounded-lg p-2 text-xs text-[#0d253d]"
          />
          {wbsFiles.length > 0 && (
            <p className="text-xs text-[#047857] font-medium">{wbsFiles.length} file(s) selected for cloud upload</p>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="bg-[#047857] text-white text-xs font-semibold px-6 py-2.5 rounded-full hover:bg-[#065f46] transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {loading ? "Submitting WBS & Documents..." : "Submit WBS Schedule & Documents to Nodal Officer"}
          </button>
        </div>
        </fieldset>
      </form>
    </div>
  );
}
