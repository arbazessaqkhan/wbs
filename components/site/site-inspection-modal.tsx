"use client";

import { useState, useRef } from "react";
import { PhaseDTO, MilestoneDTO } from "@/types";
import {
  HardHat,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  X,
  CheckCircle,
  AlertCircle,
  Loader2,
  Layers,
  CheckSquare,
  ShieldAlert,
} from "lucide-react";
import { Select } from "@/components/ui/select";

interface SiteInspectionModalProps {
  projectId: string;
  phases?: PhaseDTO[];
  milestones?: MilestoneDTO[];
  isBaselineLocked?: boolean;
  onSuccess?: () => void;
}

export function SiteInspectionModal({
  projectId,
  phases = [],
  milestones = [],
  isBaselineLocked = false,
  onSuccess,
}: SiteInspectionModalProps) {
  // Compute initial target
  const initialTargetKey = (() => {
    if (phases.length > 0) {
      const firstPhase = phases[0];
      if (firstPhase.milestones && firstPhase.milestones.length > 0) {
        return `milestone:${firstPhase.milestones[0].id}`;
      }
      return `phase:${firstPhase.id}`;
    }
    if (milestones.length > 0) {
      return `milestone:${milestones[0].id}`;
    }
    return "";
  })();

  const [selectedTargetKey, setSelectedTargetKey] = useState<string>(initialTargetKey);
  const [verified, setVerified] = useState(true);
  const [remarks, setRemarks] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parse selected target key
  const [targetType, targetId] = selectedTargetKey.includes(":")
    ? selectedTargetKey.split(":")
    : ["milestone", selectedTargetKey];

  // Helper to find associated phaseId and milestoneId
  const getTargetContext = () => {
    if (targetType === "milestone") {
      for (const p of phases) {
        const found = p.milestones?.find((m) => m.id === targetId);
        if (found) return { phaseId: p.id, milestoneId: found.id };
      }
      return { milestoneId: targetId };
    } else {
      return { phaseId: targetId };
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setSelectedFiles((prev) => [...prev, ...filesArray]);
      setError(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      const filesArray = Array.from(e.dataTransfer.files);
      setSelectedFiles((prev) => [...prev, ...filesArray]);
      setError(null);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBaselineLocked) {
      setError("Project baseline schedule must be agreed and locked before logging site inspections.");
      return;
    }
    if (!selectedTargetKey) {
      setError("Please select a target phase or milestone to verify.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    setUploadProgress("Recording physical verification check...");

    try {
      const { phaseId, milestoneId } = getTargetContext();

      // 1. Record Physical Site Verification Check
      if (targetType === "milestone" && milestoneId) {
        const res = await fetch(`/api/projects/${projectId}/milestones/${milestoneId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            verifiedBySiteEng: verified,
            siteEngRemarks: remarks.trim(),
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to record milestone verification");
        }
      } else if (targetType === "phase" && phaseId) {
        const res = await fetch(`/api/projects/${projectId}/phases/${phaseId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            verifiedBySiteEng: verified,
            remarks: `[Site Verification] ${verified ? "PASSED" : "DEFECT FOUND"}: ${remarks.trim()}`,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to record phase verification");
        }
      }

      // 2. Upload Bulk Site Inspection Photos & Documents
      let uploadedCount = 0;
      if (selectedFiles.length > 0) {
        for (let i = 0; i < selectedFiles.length; i++) {
          const f = selectedFiles[i];
          setUploadProgress(`Uploading site inspection photo ${i + 1} of ${selectedFiles.length}...`);

          const formData = new FormData();
          formData.append("file", f);
          formData.append("projectId", projectId);
          formData.append("title", `Site Photo: ${f.name}`);
          formData.append("category", "SITE_INSPECTION_PHOTO");
          if (phaseId) formData.append("phaseId", phaseId);
          if (milestoneId) formData.append("milestoneId", milestoneId);

          const uploadRes = await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });

          if (uploadRes.ok) {
            uploadedCount++;
          } else {
            console.error(`Failed to upload ${f.name}`);
          }
        }
      }

      const msg = uploadedCount > 0
        ? `✅ Site verification recorded successfully with ${uploadedCount} site inspection file(s) uploaded to Cloud!`
        : "✅ Site verification check recorded successfully!";

      setSuccessMsg(msg);
      alert(msg);

      setRemarks("");
      setSelectedFiles([]);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to log site inspection verification");
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#e3e8ee] pb-4">
        <div>
          <span className="text-[10px] text-[#ea2261] uppercase font-bold tracking-wider flex items-center gap-1.5">
            <HardHat className="w-3.5 h-3.5 text-[#ea2261]" /> Site Engineer Field Inspection & Evidence Log
          </span>
          <h3 className="text-sm font-semibold text-[#0d253d]">On-Site Physical Progress Verification & Photo Vault</h3>
          <p className="text-xs text-[#64748d]">
            Verify ground execution across all project phases/milestones & upload bulk site verification evidence photos
          </p>
        </div>
      </div>

      {!isBaselineLocked && (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-3 shadow-2xs">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-amber-950">🔒 Baseline Schedule Pending Agreement & Lock</h4>
            <p className="text-amber-800 leading-relaxed">
              Site verification inspections are disabled because the project baseline schedule has not yet been mutually agreed and locked. Ground checks can be recorded once the baseline schedule is finalized and locked.
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset disabled={submitting || !isBaselineLocked} className="space-y-4 border-0 p-0 m-0 min-w-0">
        {/* Target Phase & Milestone Selector */}
        <div>
          <label className="block text-xs font-bold text-[#0d253d] mb-1.5">
            Select Target Phase or Milestone Step
          </label>
          <Select
            value={selectedTargetKey}
            onChange={(e) => setSelectedTargetKey(e.target.value)}
            className="w-full"
            triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-medium"
            dropdownClassName="max-h-80"
          >
            {phases.length > 0 ? (
              phases.map((p) => {
                const phaseMilestones = p.milestones || [];
                const isSiteVerified = phaseMilestones.length > 0
                  ? phaseMilestones.every((m) => m.verifiedBySiteEng)
                  : Boolean(p.remarks?.includes("PASSED"));
                const isNodalApproved = p.status === "APPROVED";
                return (
                  <optgroup key={p.id} label={`PHASE ${p.sequenceOrder}: ${p.title.toUpperCase()}`}>
                    {/* Phase-level option */}
                    <option value={`phase:${p.id}`}>
                      📍 Phase {p.sequenceOrder}: {p.title} (Site Verified: {isSiteVerified ? "YES" : "NO"} · Nodal Approved: {isNodalApproved ? "YES" : "NO"})
                    </option>

                    {/* Milestone sub-stage options */}
                    {phaseMilestones.map((m) => {
                      const isSubStageVerified = Boolean(m.verifiedBySiteEng);
                      const isSubStageApproved = m.status === "APPROVED";
                      return (
                        <option key={m.id} value={`milestone:${m.id}`}>
                          &nbsp;&nbsp;&nbsp;&nbsp;└ Sub-stage: {m.title} (Site Verified: {isSubStageVerified ? "YES" : "NO"} · Nodal Approved: {isSubStageApproved ? "YES" : "NO"})
                        </option>
                      );
                    })}
                  </optgroup>
                );
              })
            ) : milestones.length > 0 ? (
              milestones.map((m) => {
                const isSubStageVerified = Boolean(m.verifiedBySiteEng);
                const isSubStageApproved = m.status === "APPROVED";
                return (
                  <option key={m.id} value={`milestone:${m.id}`}>
                    {m.title} (Site Verified: {isSubStageVerified ? "YES" : "NO"} · Nodal Approved: {isSubStageApproved ? "YES" : "NO"})
                  </option>
                );
              })
            ) : (
              <option value="">No phases or milestones available</option>
            )}
          </Select>
        </div>

        {/* Verification Radio Status */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-[#f6f9fc] p-3.5 rounded-xl border border-[#e3e8ee]">
          <span className="text-xs font-bold text-[#0d253d]">Physical Execution Ground Verification:</span>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-xs text-emerald-700 font-bold cursor-pointer">
              <input
                type="radio"
                name="verified"
                checked={verified === true}
                onChange={() => setVerified(true)}
                className="accent-emerald-600"
              />
              PASSED & VERIFIED
            </label>
            <label className="flex items-center gap-2 text-xs text-rose-700 font-bold cursor-pointer">
              <input
                type="radio"
                name="verified"
                checked={verified === false}
                onChange={() => setVerified(false)}
                className="accent-rose-600"
              />
              FAILED / DEFECT FOUND
            </label>
          </div>
        </div>

        {/* Remarks Input */}
        <div>
          <label className="block text-xs font-bold text-[#0d253d] mb-1.5">
            Site Inspection Remarks & Field Observations
          </label>
          <textarea
            required
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Verified physical ground execution, tested alarm hooters/water markings, attached geotagged site inspection photos..."
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] focus:border-[#047857] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] focus:outline-none"
          />
        </div>

        {/* BULK FILE & SITE PHOTO UPLOAD SECTION */}
        <div className="space-y-2 pt-2 border-t border-[#e3e8ee]">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#0d253d] uppercase tracking-wider flex items-center gap-1.5">
              <UploadCloud className="w-4 h-4 text-[#047857]" />
              Attach Site Photos & Evidence Documents (Bulk Upload)
            </label>
            <span className="text-[10px] text-[#64748d]">
              {selectedFiles.length} File(s) Selected
            </span>
          </div>

          {/* Dropzone Area */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[#a8c3de] hover:border-[#047857] rounded-xl p-4 bg-[#f6f9fc] hover:bg-[#047857]/5 transition-all text-center cursor-pointer flex flex-col items-center justify-center gap-1.5"
          >
            <UploadCloud className="w-6 h-6 text-[#047857]" />
            <p className="text-xs font-semibold text-[#0d253d]">
              Drag & Drop site inspection photos or evidence documents here, or click to browse
            </p>
            <p className="text-[10px] text-[#64748d]">
              Supports PNG, JPG, JPEG, WEBP, PDF, DOCX (Select multiple files at once)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.docx,.xlsx"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {/* Selected Files Preview List */}
          {selectedFiles.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-2">
              {selectedFiles.map((file, idx) => {
                const isImage = file.type.startsWith("image/");
                const previewUrl = isImage ? URL.createObjectURL(file) : null;
                const sizeKb = Math.round(file.size / 1024);

                return (
                  <div
                    key={idx}
                    className="p-2.5 bg-white border border-[#e3e8ee] rounded-xl flex items-center justify-between gap-2 text-xs shadow-2xs group relative overflow-hidden"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      {isImage && previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={file.name}
                          className="w-9 h-9 rounded-lg object-cover border border-[#e3e8ee] shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-[#047857]/10 text-[#047857] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                      )}
                      <div className="overflow-hidden">
                        <p className="font-semibold text-[#0d253d] truncate text-[11px]">{file.name}</p>
                        <p className="text-[9px] text-[#64748d] font-mono">{sizeKb} KB</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-all shrink-0"
                      title="Remove file"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            {error}
          </div>
        )}

        {successMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-medium flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            {successMsg}
          </div>
        )}

        {/* Submit Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-[#e3e8ee]">
          <span className="text-[11px] text-[#64748d]">
            {uploadProgress ? uploadProgress : "Field report & attached photos will be logged to Vault"}
          </span>

          <button
            type="submit"
            disabled={submitting || !isBaselineLocked}
            title={!isBaselineLocked ? "Baseline schedule must be agreed and locked before logging site inspections" : undefined}
            className="bg-[#06281e] text-white hover:bg-[#0d253d] text-xs font-bold px-6 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <HardHat className="w-4 h-4" />
            )}
            {submitting
              ? "Saving Verification..."
              : selectedFiles.length > 0
              ? `Log Check & Upload ${selectedFiles.length} Photo(s)`
              : "Log Physical Verification Check"}
          </button>
        </div>
        </fieldset>
      </form>
    </div>
  );
}
