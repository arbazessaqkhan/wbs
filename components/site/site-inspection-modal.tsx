"use client";

import { useState } from "react";
import { MilestoneDTO } from "@/types";
import { HardHat, CheckCircle2, AlertCircle } from "lucide-react";

interface SiteInspectionModalProps {
  projectId: string;
  milestones: MilestoneDTO[];
  onSuccess?: () => void;
}

export function SiteInspectionModal({ projectId, milestones, onSuccess }: SiteInspectionModalProps) {
  const [selectedMilestoneId, setSelectedMilestoneId] = useState(milestones[0]?.id || "");
  const [verified, setVerified] = useState(true);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`/api/projects/${projectId}/milestones/${selectedMilestoneId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verifiedBySiteEng: verified,
          siteEngRemarks: remarks,
        }),
      });

      if (res.ok) {
        alert("Site Engineer field verification recorded successfully!");
        setRemarks("");
        if (onSuccess) onSuccess();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to log site inspection");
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
        <span className="text-[10px] text-[#ea2261] uppercase font-bold tracking-wider">Site Engineer Field Inspection</span>
        <h3 className="text-sm font-semibold text-[#0d253d]">On-Site Physical Progress Verification Log</h3>
        <p className="text-xs text-[#64748d]">Verify contractor's physical ground execution before milestone payment gate release</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Select Target Milestone</label>
          <select
            value={selectedMilestoneId}
            onChange={(e) => setSelectedMilestoneId(e.target.value)}
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          >
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} (Status: {m.status} · Verified: {m.verifiedBySiteEng ? "Yes" : "No"})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4 bg-[#f6f9fc] p-3 rounded-lg border border-[#e3e8ee]">
          <span className="text-xs font-medium text-[#0d253d]">Physical Execution Ground Verification:</span>
          <label className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold cursor-pointer">
            <input
              type="radio"
              name="verified"
              checked={verified === true}
              onChange={() => setVerified(true)}
            />
            PASSED & VERIFIED
          </label>
          <label className="flex items-center gap-1.5 text-xs text-rose-700 font-semibold cursor-pointer">
            <input
              type="radio"
              name="verified"
              checked={verified === false}
              onChange={() => setVerified(false)}
            />
            FAILED / DEFECT FOUND
          </label>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Site Inspection Remarks & Field Observations</label>
          <textarea
            required
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Verified physical water markings, tested automatic alarm hooter trigger level on site..."
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="bg-[#1c1e54] text-white text-xs font-semibold px-6 py-2 rounded-full hover:bg-[#0d253d] transition-all flex items-center gap-2"
          >
            <HardHat className="w-3.5 h-3.5" />
            {loading ? "Recording..." : "Log Physical Verification Check"}
          </button>
        </div>
      </form>
    </div>
  );
}
