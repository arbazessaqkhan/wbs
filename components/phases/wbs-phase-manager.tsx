"use client";

import { useState } from "react";
import { PhaseDTO, MilestoneDTO } from "@/types";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";
import { CAPITAL_WORKS_PHASES, OM_WORKS_PHASES } from "@/lib/wbs-defaults";
import {
  Layers,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Clock,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Calendar,
  CheckSquare,
  Sparkles,
  X,
  Loader2,
  ShieldAlert,
  Edit3,
  ArrowUp,
  ArrowDown,
  Activity,
  Flag,
  Unlock,
  GripVertical,
} from "lucide-react";
import { format, addDays, differenceInCalendarDays } from "date-fns";

interface WbsPhaseManagerProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  workType?: string;
  isBaselineLocked?: boolean;
  onRefresh?: () => void;
}

export function WbsPhaseManager({
  projectId,
  phases,
  userRole = "CONTRACTOR",
  workType = "CAPITAL_WORKS",
  isBaselineLocked = false,
  onRefresh,
}: WbsPhaseManagerProps) {
  const [expandedPhaseIds, setExpandedPhaseIds] = useState<Record<string, boolean>>({});
  const [activeTimingPhase, setActiveTimingPhase] = useState<PhaseDTO | null>(null);

  // Edit Phase Title & Dates State
  const [editingPhase, setEditingPhase] = useState<PhaseDTO | null>(null);
  const [editPhaseTitle, setEditPhaseTitle] = useState("");
  const [editPlannedStart, setEditPlannedStart] = useState("");
  const [editPlannedEnd, setEditPlannedEnd] = useState("");
  const [editIsGatePhase, setEditIsGatePhase] = useState(false);
  const [editPathOverride, setEditPathOverride] = useState("AUTO");
  const [editPhaseValue, setEditPhaseValue] = useState("");
  const [savingPhaseEdit, setSavingPhaseEdit] = useState(false);

  // New Phase Modal State
  const [showAddPhaseModal, setShowAddPhaseModal] = useState(false);
  const [phaseTitle, setPhaseTitle] = useState("");
  const [phaseType, setPhaseType] = useState("CUSTOM");
  const [isGatePhase, setIsGatePhase] = useState(false);
  const [pathOverride, setPathOverride] = useState("AUTO");
  const [plannedStart, setPlannedStart] = useState("");
  const [plannedEnd, setPlannedEnd] = useState("");
  const [phaseValue, setPhaseValue] = useState("");
  const [addingPhase, setAddingPhase] = useState(false);

  // Preset Phase Cards State & Placement Target
  const [presetCards, setPresetCards] = useState<Array<{ title: string; type: string; isGatePhase: boolean }>>(() => {
    const initial = workType === "OM_WORKS" ? OM_WORKS_PHASES : CAPITAL_WORKS_PHASES;
    return initial.map((p) => ({ title: p.title, type: p.type, isGatePhase: p.isGatePhase }));
  });
  const [placingPreset, setPlacingPreset] = useState<{ title: string; type: string; isGatePhase: boolean } | null>(null);
  const [targetSeq, setTargetSeq] = useState<number | null>(null);

  // New Sub-Stage Modal State
  const [activeSubStagePhaseId, setActiveSubStagePhaseId] = useState<string | null>(null);
  const [stageTitle, setStageTitle] = useState("");
  const [stageDescription, setStageDescription] = useState("");
  const [stagePlannedDate, setStagePlannedDate] = useState("");
  const [addingStage, setAddingStage] = useState(false);

  // Edit Sub-Stage Modal State
  const [editingSubStage, setEditingSubStage] = useState<MilestoneDTO | null>(null);
  const [editSubStageTitle, setEditSubStageTitle] = useState("");
  const [editSubStageDescription, setEditSubStageDescription] = useState("");
  const [editSubStagePlannedDate, setEditSubStagePlannedDate] = useState("");
  const [editSubStageStatus, setEditSubStageStatus] = useState("PENDING");
  const [savingSubStageEdit, setSavingSubStageEdit] = useState(false);

  // 3-Party Proposed Timeline Form State
  const [propContractorStart, setPropContractorStart] = useState("");
  const [propContractorEnd, setPropContractorEnd] = useState("");
  const [propNodalStart, setPropNodalStart] = useState("");
  const [propNodalEnd, setPropNodalEnd] = useState("");
  const [propAdminStart, setPropAdminStart] = useState("");
  const [propAdminEnd, setPropAdminEnd] = useState("");
  const [updatingTiming, setUpdatingTiming] = useState(false);

  const [reordering, setReordering] = useState(false);
  const [unlockingBaseline, setUnlockingBaseline] = useState(false);

  // Drag-and-drop reorder visual state
  const [dragOverPhaseId, setDragOverPhaseId] = useState<string | null>(null);
  const [draggingPhaseId, setDraggingPhaseId] = useState<string | null>(null);

  const isAdmin = userRole === "ADMIN";
  const isNodal = userRole === "NODAL_OFFICER";
  const isContractor = userRole === "CONTRACTOR";
  const canManagePhases = (isContractor || isNodal || isAdmin) && !isBaselineLocked;

  const handleUnlockBaseline = async () => {
    if (!isAdmin && !isNodal) {
      alert("Only Nodal Officer or System Admin can unlock a locked project baseline.");
      return;
    }
    if (
      !confirm(
        "Unlock Project Baseline?\n\nThis will allow adding, editing, reordering, or removing WBS phases."
      )
    )
      return;

    setUnlockingBaseline(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/lock-baseline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unlock" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to unlock baseline");

      alert("🔓 " + (data.message || "Project baseline unlocked successfully!"));
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error unlocking baseline: " + err.message);
    } finally {
      setUnlockingBaseline(false);
    }
  };

  const defaultPresets = workType === "OM_WORKS" ? OM_WORKS_PHASES : CAPITAL_WORKS_PHASES;

  const handleOpenAddPhaseModal = () => {
    setPhaseTitle("");
    setPhaseType("CUSTOM");
    setIsGatePhase(false);
    setPlannedStart("");
    setPlannedEnd("");
    setTargetSeq(phases.length + 1);
    setShowAddPhaseModal(true);
  };

  const handleSelectPresetToPlace = (
    preset: { title: string; type: string; isGatePhase: boolean },
    preferredSeq?: number
  ) => {
    setPlacingPreset(preset);
    setIsGatePhase(Boolean(preset.isGatePhase));
    setPlannedStart("");
    setPlannedEnd("");
    setPathOverride("AUTO");
    setTargetSeq(preferredSeq ?? null);
  };

  const handleDropPreset = (e: React.DragEvent) => {
    e.preventDefault();
    const title = e.dataTransfer.getData("presetTitle");
    const type = e.dataTransfer.getData("presetType");
    const isGate = e.dataTransfer.getData("isGate") === "true";
    if (title) {
      handleSelectPresetToPlace({ title, type: type || "CUSTOM", isGatePhase: isGate });
    }
  };

  const handleReorderExistingPhase = async (movedPhaseId: string, targetSequence: number) => {
    if (!canManagePhases || isBaselineLocked || reordering) return;
    const movedPhaseIndex = phases.findIndex((p) => p.id === movedPhaseId);
    if (movedPhaseIndex === -1) return;

    const reorderedList = [...phases];
    const [movedPhase] = reorderedList.splice(movedPhaseIndex, 1);

    let insertIndex = targetSequence - 1;
    if (insertIndex < 0) insertIndex = 0;
    if (insertIndex > reorderedList.length) insertIndex = reorderedList.length;

    reorderedList.splice(insertIndex, 0, movedPhase);

    const phaseOrders = reorderedList.map((p, idx) => ({
      phaseId: p.id,
      sequenceOrder: idx + 1,
    }));

    setReordering(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/phases/reorder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phaseOrders }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server error ${res.status}`);
      }
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error reordering phases: " + err.message);
    } finally {
      setReordering(false);
    }
  };

  const toggleExpand = (phaseId: string) => {
    setExpandedPhaseIds((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  // Save Phase Title, Dates, Cost & Path Selection Edit
  const handleSavePhaseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPhase) return;

    setSavingPhaseEdit(true);
    try {
      const valNum = editPhaseValue.trim() !== "" ? parseFloat(editPhaseValue) : null;
      const res = await fetch(`/api/projects/${projectId}/phases/${editingPhase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editPhaseTitle,
          plannedStart: editPlannedStart,
          plannedEnd: editPlannedEnd,
          isGatePhase: editIsGatePhase,
          pathOverride: editPathOverride,
          phaseValue: valNum !== null && !isNaN(valNum) ? valNum : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update phase details");

      alert("✅ Phase details, dates, cost & CPM path selection updated!");
      setEditingPhase(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingPhaseEdit(false);
    }
  };

  // Add Custom Phase directly to WBS Schedule Database
  const handleAddPhase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phaseTitle.trim()) return;

    setAddingPhase(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/phases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: phaseTitle.trim(),
          type: phaseType || "CUSTOM",
          isGatePhase,
          pathOverride,
          plannedStart: plannedStart || undefined,
          plannedEnd: plannedEnd || undefined,
          phaseValue: phaseValue.trim() !== "" && !isNaN(parseFloat(phaseValue)) ? parseFloat(phaseValue) : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add phase");

      alert("✅ Phase added to WBS Schedule!");
      setShowAddPhaseModal(false);
      setPhaseTitle("");
      setIsGatePhase(false);
      setTargetSeq(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setAddingPhase(false);
    }
  };

  // Add Custom Card to Standard Preset Palette
  const handleAddCustomPresetCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phaseTitle.trim()) return;

    const newPreset = {
      title: phaseTitle.trim(),
      type: phaseType || "CUSTOM",
      isGatePhase,
    };

    setPresetCards((prev) => [...prev, newPreset]);
    setShowAddPhaseModal(false);
    setPhaseTitle("");
    setIsGatePhase(false);
  };

  // Confirm Place Phase into Project WBS Schedule Database
  const handleConfirmPlacePhase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placingPreset) return;

    setAddingPhase(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/phases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: placingPreset.title,
          type: placingPreset.type,
          isGatePhase: isGatePhase,
          sequenceOrder: targetSeq ?? undefined,
          pathOverride,
          plannedStart: plannedStart || undefined,
          plannedEnd: plannedEnd || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to place phase in schedule");

      alert("✅ Phase added to WBS Schedule!");
      setPlacingPreset(null);
      setTargetSeq(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setAddingPhase(false);
    }
  };

  // Delete Phase
  const handleDeletePhase = async (phaseId: string, title: string) => {
    if (!canManagePhases) {
      alert("Only Contractor, Nodal Officer, or Admin can remove phases.");
      return;
    }
    if (!confirm(`Are you sure you want to remove phase '${title}' from WBS?`)) return;

    try {
      const res = await fetch(`/api/projects/${projectId}/phases/${phaseId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete phase");

      alert("Phase removed from WBS.");
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  // Add Sub-Stage Step
  const handleAddSubStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubStagePhaseId || !stageTitle.trim()) return;

    setAddingStage(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/phases/${activeSubStagePhaseId}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: stageTitle.trim(),
          description: stageDescription.trim(),
          plannedDate: stagePlannedDate || new Date().toISOString().split("T")[0],
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add sub-stage step");

      alert("✅ Sub-stage step added to phase!");
      setActiveSubStagePhaseId(null);
      setStageTitle("");
      setStageDescription("");
      setStagePlannedDate("");
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setAddingStage(false);
    }
  };

  // Update Phase Execution Status directly (0 sub-stages or completed sub-stages check)
  const handleUpdatePhaseStatus = async (phaseId: string, newStatus: string, currentMilestones: MilestoneDTO[]) => {
    if (currentMilestones.length > 0 && (newStatus === "COMPLETED" || newStatus === "APPROVED")) {
      const incomplete = currentMilestones.filter((m) => m.status !== "COMPLETED" && m.status !== "APPROVED");
      if (incomplete.length > 0) {
        alert(
          `Cannot mark phase as ${newStatus}: This phase contains ${incomplete.length} incomplete sub-stage step(s). All sub-stage steps must be marked COMPLETED first.`
        );
        return;
      }
    }

    try {
      const res = await fetch(`/api/projects/${projectId}/phases/${phaseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update phase status");

      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error updating phase status: " + err.message);
    }
  };

  // Open Edit Sub-Stage Modal
  const handleOpenEditSubStage = (m: MilestoneDTO) => {
    setEditingSubStage(m);
    setEditSubStageTitle(m.title);
    setEditSubStageDescription(m.description || "");
    const formattedDate = m.plannedDate
      ? format(new Date(m.plannedDate), "yyyy-MM-dd")
      : "";
    setEditSubStagePlannedDate(formattedDate);
    setEditSubStageStatus(m.status || "PENDING");
  };

  // Save Sub-Stage Step Edit
  const handleSaveSubStageEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubStage || !editSubStageTitle.trim()) return;

    setSavingSubStageEdit(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/milestones/${editingSubStage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editSubStageTitle.trim(),
          description: editSubStageDescription.trim(),
          plannedDate: editSubStagePlannedDate || undefined,
          status: editSubStageStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update sub-stage step");

      alert("✅ Sub-stage step updated!");
      setEditingSubStage(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingSubStageEdit(false);
    }
  };

  // Delete Sub-Stage Step
  const handleDeleteSubStage = async (milestoneId: string, title: string) => {
    if (!canManagePhases) {
      alert("Only Contractor, Nodal Officer, or Admin can remove sub-stage steps.");
      return;
    }
    if (!confirm(`Are you sure you want to remove sub-stage step '${title}'?`)) return;

    try {
      const res = await fetch(`/api/projects/${projectId}/milestones/${milestoneId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete sub-stage step");

      alert("Sub-stage step removed.");
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  // Save 3-Party Proposed Timelines
  const handleSaveProposedTimelines = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTimingPhase) return;

    setUpdatingTiming(true);
    try {
      const payload: any = {};
      if (propContractorStart) payload.contractorStart = propContractorStart;
      if (propContractorEnd) payload.contractorEnd = propContractorEnd;
      if (propNodalStart) payload.nodalStart = propNodalStart;
      if (propNodalEnd) payload.nodalEnd = propNodalEnd;
      if (propAdminStart) payload.adminStart = propAdminStart;
      if (propAdminEnd) payload.adminEnd = propAdminEnd;

      const res = await fetch(`/api/projects/${projectId}/phases/${activeTimingPhase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save timeline proposal");

      alert("✅ Proposed phase timelines saved!");
      setActiveTimingPhase(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setUpdatingTiming(false);
    }
  };

  const getResponsibleRoleLabel = (status?: string | null, role?: string | null) => {
    if (status === "APPROVED") {
      return { label: "Approved & Finalized", color: "bg-emerald-50 text-emerald-800 border-emerald-300 font-bold" };
    }
    if (status === "COMPLETED") {
      return { label: "Awaiting Nodal Officer Approval", color: "bg-amber-50 text-amber-900 border-amber-300 font-bold" };
    }
    if (status === "REJECTED" || status === "PENDING_REVISION") {
      return { label: "Awaiting Contractor Revision", color: "bg-rose-50 text-rose-800 border-rose-300 font-bold" };
    }
    switch (role) {
      case "NODAL_OFFICER":
        return { label: "Awaiting Nodal Officer Review", color: "bg-[#533afd]/10 text-[#533afd] border-[#533afd]/20" };
      case "SITE_ENGINEER":
        return { label: "Awaiting Site Verification", color: "bg-purple-50 text-purple-700 border-purple-200" };
      case "FINANCE_OFFICER":
        return { label: "Awaiting Finance Disbursement", color: "bg-[#00c9a7]/10 text-[#00c9a7] border-[#00c9a7]/20" };
      case "CONTRACTOR":
      default:
        if (status === "IN_PROGRESS" || status === "STARTED") {
          return { label: "Contractor Executing", color: "bg-blue-50 text-blue-700 border-blue-200" };
        }
        return { label: "Awaiting Contractor Action", color: "bg-blue-50 text-blue-700 border-blue-200" };
    }
  };

  // Computed Overall Lifecycle Metrics for Tracking Banner
  const allTimestamps: number[] = [];
  const delayMap = new Map<string, any>();
  (phases || []).forEach((p: any) => {
    if (p.plannedStart) allTimestamps.push(new Date(p.plannedStart).getTime());
    if (p.plannedEnd) allTimestamps.push(new Date(p.plannedEnd).getTime());
    (p.milestones || []).forEach((m: any) => {
      if (m.plannedDate) allTimestamps.push(new Date(m.plannedDate).getTime());
    });
    (p.delayAnalytics || []).forEach((r: any) => {
      if (r.id) delayMap.set(r.id, r);
    });
  });

  const projectWideEotDays = Array.from(delayMap.values()).reduce(
    (sum, r) => (r.scope === "ENTIRE_PROJECT" || !r.phaseId ? sum + (r.extensionDaysGranted || 0) : sum),
    0
  );

  const nowMs = new Date().getTime();
  const hasPhases = allTimestamps.length > 0;
  const minStart = hasPhases ? Math.min(...allTimestamps) : nowMs;
  const rawMaxEnd = hasPhases ? Math.max(...allTimestamps) : nowMs;
  const maxEnd = rawMaxEnd + projectWideEotDays * 24 * 60 * 60 * 1000;
  const startStr = hasPhases ? format(new Date(minStart), "MMM dd, yyyy") : "N/A";
  const endStr = hasPhases ? format(new Date(maxEnd), "MMM dd, yyyy") : "N/A";

  const totalLifecycleDays = hasPhases && maxEnd > minStart
    ? Math.max(0, differenceInCalendarDays(new Date(maxEnd), new Date(minStart)))
    : null; // null = N/A when no phases

  const today = new Date();
  const remainingDays = hasPhases && maxEnd > today.getTime()
    ? Math.max(0, differenceInCalendarDays(new Date(maxEnd), today))
    : hasPhases ? 0 : null; // null = N/A when no phases

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDropPreset}
      className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-6"
    >
      {/* Project Lifecycle & Milestone Execution Tracking Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#f6f9fc] border border-[#e3e8ee] p-3 rounded-xl flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-[#533afd] flex items-center justify-center shrink-0 border border-indigo-100">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
              Overall Schedule
            </span>
            <span className="text-xs font-bold text-[#0d253d]">
              {startStr} → {endStr}
            </span>
          </div>
        </div>

        <div className="bg-[#f6f9fc] border border-[#e3e8ee] p-3 rounded-xl flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-purple-50 text-[#533afd] flex items-center justify-center shrink-0 border border-purple-100">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
              Total Lifecycle
            </span>
            <span className="text-xs font-bold text-[#0d253d]">
              {totalLifecycleDays !== null ? `${totalLifecycleDays} Days Total` : "N/A"}
            </span>
          </div>
        </div>

        <div className="bg-[#f6f9fc] border border-[#e3e8ee] p-3 rounded-xl flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
            <Flag className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider block">
              Time Remaining
            </span>
            <span className="text-xs font-bold text-[#0d253d]">
              {remainingDays !== null ? `${remainingDays} Days Remaining` : "N/A"}
            </span>
          </div>
        </div>
      </div>

      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-[#e3e8ee]">
        <div>
          <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#533afd]" />
            WBS Phase & Sub-Stage Execution Manager
          </h3>
          <p className="text-xs text-[#64748d]">
            Reorder phase sequence, select Critical/Non-Critical paths, and manage phase execution schedules
          </p>
        </div>

        {canManagePhases && !isBaselineLocked ? (
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenAddPhaseModal}
              className="bg-[#533afd] text-white hover:bg-[#4434d4] text-xs font-semibold px-4 py-2 rounded-full transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Phase
            </button>
          </div>
        ) : (
          isBaselineLocked && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-2xs">
                <Activity className="w-3.5 h-3.5 text-amber-600" /> Baseline Approved & Locked
              </span>

              {(isAdmin || isNodal) && (
                <button
                  onClick={handleUnlockBaseline}
                  disabled={unlockingBaseline}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                  title="Unlock Baseline to allow adding, editing, or removing phases"
                >
                  {unlockingBaseline ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                  {unlockingBaseline ? "Unlocking..." : "Unlock Project Baseline"}
                </button>
              )}
            </div>
          )
        )}
      </div>

      {/* STANDARD DEFAULT PHASES PALETTE */}
      {canManagePhases && !isBaselineLocked && (
        <div className="bg-[#f6f9fc] border border-[#e3e8ee] rounded-xl p-4 space-y-3 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="text-xs font-bold text-[#0d253d] uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#533afd]" /> Standard Preset Phase Cards
            </span>
            <span className="text-[10px] text-[#64748d]">
              Click or drag any preset card to add it to your WBS schedule and set dates
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {presetCards.map((preset) => (
              <div
                key={preset.title}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("presetTitle", preset.title);
                  e.dataTransfer.setData("presetType", preset.type);
                  e.dataTransfer.setData("isGate", String(preset.isGatePhase));
                }}
                onClick={() => handleSelectPresetToPlace(preset)}
                className="p-2.5 bg-white hover:bg-[#533afd]/5 border border-[#e3e8ee] hover:border-[#533afd] rounded-xl transition-all cursor-pointer shadow-2xs group flex flex-col justify-between text-left h-full"
                title={`Click or drag to add '${preset.title}' and edit start & completion dates`}
              >
                <div className="h-4 flex items-center justify-end mb-1">
                  {preset.isGatePhase && (
                    <span className="text-[8px] bg-amber-50 text-amber-700 px-1.5 py-0.2 rounded font-bold border border-amber-200">
                      Gate
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-semibold text-[#0d253d] group-hover:text-[#533afd] line-clamp-2 leading-tight">
                  {preset.title}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-[9px] text-[#533afd] font-medium opacity-80 group-hover:opacity-100 pt-1.5 border-t border-[#f1f5f9]">
                  <span className="flex items-center gap-0.5">
                    <Plus className="w-2.5 h-2.5" /> Select & Set Dates
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {phases.length === 0 ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDragEnter={(e) => e.preventDefault()}
          onDrop={handleDropPreset}
          className="p-8 text-center bg-[#f6f9fc] border-2 border-dashed border-[#a8c3de] hover:border-[#533afd] hover:bg-[#533afd]/5 rounded-xl text-xs text-[#64748d] space-y-2 transition-all cursor-pointer"
        >
          <Layers className="w-8 h-8 text-[#a8c3de] mx-auto" />
          <p className="font-semibold text-[#0d253d]">No WBS Phases Configured</p>
          <p className="text-[11px] text-[#64748d]">
            Drag & drop any preset phase card here or click "+ Add Phase" above to start building your project schedule.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {phases.map((phase, phaseIndex) => {
            const isExpanded = Boolean(expandedPhaseIds[phase.id]);
            const milestones = phase.milestones || [];
            const completedCount = milestones.filter((m) => m.status === "COMPLETED" || m.status === "APPROVED").length;
            const progressPercent = milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;
            const isPhaseCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";
            const respRole = getResponsibleRoleLabel(phase.status, phase.nextResponsibleRole);

            const plannedStartStr = phase.plannedStart ? format(new Date(phase.plannedStart), "MMM dd, yyyy") : "N/A";
            const plannedEndStr = phase.plannedEnd ? format(new Date(phase.plannedEnd), "MMM dd, yyyy") : "N/A";

            const isCriticalOverride = phase.pathOverride === "CRITICAL";
            const isNonCriticalOverride = phase.pathOverride === "NON_CRITICAL";

            return (
              <div key={phase.id}>
              {/* Drop indicator line above this phase */}
              {dragOverPhaseId === phase.id && draggingPhaseId !== phase.id && (
                <div className="relative h-1 mx-2 -mb-2">
                  <div className="absolute inset-x-0 top-0 h-1 bg-[#533afd] rounded-full shadow-lg shadow-[#533afd]/30 animate-pulse" />
                  <div className="absolute -left-1 -top-1 w-3 h-3 rounded-full bg-[#533afd] border-2 border-white shadow" />
                  <div className="absolute -right-1 -top-1 w-3 h-3 rounded-full bg-[#533afd] border-2 border-white shadow" />
                </div>
              )}
              <div
                draggable={canManagePhases && !isBaselineLocked}
                onDragStart={(e) => {
                  e.dataTransfer.setData("existingPhaseId", phase.id);
                  e.dataTransfer.effectAllowed = "move";
                  setDraggingPhaseId(phase.id);
                }}
                onDragEnd={() => {
                  setDraggingPhaseId(null);
                  setDragOverPhaseId(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  setDragOverPhaseId(phase.id);
                }}
                onDragLeave={(e) => {
                  // Only clear if leaving this element entirely
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverPhaseId(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverPhaseId(null);
                  setDraggingPhaseId(null);
                  const title = e.dataTransfer.getData("presetTitle");
                  const type = e.dataTransfer.getData("presetType");
                  const isGate = e.dataTransfer.getData("isGate") === "true";
                  const existingId = e.dataTransfer.getData("existingPhaseId");
                  if (title) {
                    handleSelectPresetToPlace({ title, type: type || "CUSTOM", isGatePhase: isGate }, phase.sequenceOrder);
                  } else if (existingId && existingId !== phase.id) {
                    handleReorderExistingPhase(existingId, phase.sequenceOrder);
                  }
                }}
                className={`border rounded-2xl bg-white shadow-2xs overflow-hidden transition-all ${
                  draggingPhaseId === phase.id
                    ? "opacity-40 border-[#533afd] border-dashed scale-[0.98]"
                    : "border-[#e3e8ee] hover:border-[#533afd]"
                }`}
              >
                {/* Phase Main Row */}
                <div className="p-4 bg-[#f6f9fc]/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1">

                    <button
                      onClick={() => toggleExpand(phase.id)}
                      className="p-1 rounded-md hover:bg-slate-200 text-[#64748d] transition-all"
                    >
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>

                    {isBaselineLocked ? (
                      <span className="w-7 h-7 rounded-xl bg-[#533afd] text-white text-xs flex items-center justify-center font-extrabold shrink-0">
                        {phase.sequenceOrder}
                      </span>
                    ) : (
                      <span
                        className="w-7 h-7 rounded-xl bg-slate-100 text-slate-400 text-xs flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing hover:bg-[#533afd]/10 hover:text-[#533afd] transition-colors"
                        title="Drag to reorder"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                    )}

                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4
                          onClick={() => {
                            if (canManagePhases && !isBaselineLocked) {
                              setEditingPhase(phase);
                              setEditPhaseTitle(phase.title);
                              setEditPlannedStart(phase.plannedStart ? new Date(phase.plannedStart).toISOString().split("T")[0] : "");
                              setEditPlannedEnd(phase.plannedEnd ? new Date(phase.plannedEnd).toISOString().split("T")[0] : "");
                              setEditIsGatePhase(phase.isGatePhase);
                              setEditPathOverride(phase.pathOverride || "AUTO");
                              setEditPhaseValue(phase.phaseValue ? String(phase.phaseValue) : "");
                            }
                          }}
                          className={`text-xs font-bold text-[#0d253d] ${canManagePhases && !isBaselineLocked ? "cursor-pointer hover:text-[#533afd] hover:underline" : ""}`}
                          title={canManagePhases && !isBaselineLocked ? "Click to edit planned start & completion dates" : ""}
                        >
                          {phase.title}
                        </h4>
                        {phase.isGatePhase && (
                          <span className="text-[9px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full font-bold border border-amber-200">
                            MANDATORY GATE
                          </span>
                        )}
                        {isCriticalOverride ? (
                          <span className="text-[9px] bg-[#ea2261] text-white px-2 py-0.5 rounded-full font-bold">
                            FORCED CRITICAL
                          </span>
                        ) : isNonCriticalOverride ? (
                          <span className="text-[9px] bg-[#533afd] text-white px-2 py-0.5 rounded-full font-bold">
                            FORCED NON-CRITICAL
                          </span>
                        ) : null}
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold border ${respRole.color}`}>
                          {respRole.label}
                        </span>
                        {(() => {
                          const phaseEotDays = (phase.delayAnalytics || []).reduce(
                            (sum: number, r: any) => sum + (r.extensionDaysGranted || 0),
                            0
                          );
                          if (phaseEotDays === 0) return null;
                          return (
                            <span
                              className={`text-[9px] font-bold font-mono px-2 py-0.5 rounded-full border ${
                                phaseEotDays > 0
                                  ? "bg-blue-100 text-blue-800 border-blue-200"
                                  : "bg-emerald-100 text-emerald-800 border-emerald-200"
                              }`}
                            >
                              {phaseEotDays > 0 ? `+${phaseEotDays}` : `${phaseEotDays}`} Days EOT
                            </span>
                          );
                        })()}
                        {(() => {
                          const manualLdTotal = (phase.delayAnalytics || []).reduce(
                            (sum: number, r: any) =>
                              (r.ldApplied || r.requestStatus === "APPROVED_WITH_LD") && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED"
                                ? sum + (r.ldAmount || 0)
                                : sum,
                            0
                          );
                          const phaseEotDays = (phase.delayAnalytics || []).reduce(
                            (sum: number, r: any) => sum + (r.extensionDaysGranted || 0),
                            0
                          );
                          const isCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";
                          const today = new Date();
                          const adjustedEnd = phase.plannedEnd ? new Date(new Date(phase.plannedEnd).getTime() + phaseEotDays * 86400000) : null;
                          const isOverdue = !isCompleted && adjustedEnd && today.getTime() > adjustedEnd.getTime();
                          const autoOverdueDays = isOverdue && adjustedEnd ? Math.ceil((today.getTime() - adjustedEnd.getTime()) / (1000 * 60 * 60 * 24)) : 0;
                          
                          const ldRatePct = typeof phase.customLdPercentage === "number" ? phase.customLdPercentage : 0.5;
                          const isPhaseBasis = phase.ldCalculationBasis === "PHASE_VALUE" || phase.ldCalculationBasis === "MILESTONE_VALUE";
                          const baseAmount: number = isPhaseBasis && (phase.phaseValue || 0) > 0 ? (phase.phaseValue || 0) : 1000000;
                          const perDayRate = baseAmount > 0 && ldRatePct > 0 ? (baseAmount * (ldRatePct / 100)) / 7 : 0;
                          const autoOverdueLdAmount = isOverdue && ldRatePct > 0 ? Math.round(autoOverdueDays * perDayRate) : 0;

                          const totalPhaseLdAmount = manualLdTotal > 0 ? manualLdTotal : autoOverdueLdAmount;
                          if (totalPhaseLdAmount === 0) return null;

                          return (
                            <span className="text-[9px] font-bold font-mono px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3 text-rose-600 shrink-0" />
                              Imposed LD: ₹{totalPhaseLdAmount.toLocaleString("en-IN")}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-[10px] text-[#64748d] font-mono">
                          Planned: {plannedStartStr} → {plannedEndStr}
                        </p>
                        {canManagePhases && (
                          <button
                            onClick={() => {
                              setEditingPhase(phase);
                              setEditPhaseTitle(phase.title);
                              setEditPlannedStart(phase.plannedStart ? new Date(phase.plannedStart).toISOString().split("T")[0] : "");
                              setEditPlannedEnd(phase.plannedEnd ? new Date(phase.plannedEnd).toISOString().split("T")[0] : "");
                              setEditIsGatePhase(phase.isGatePhase);
                              setEditPathOverride(phase.pathOverride || "AUTO");
                              setEditPhaseValue(phase.phaseValue ? String(phase.phaseValue) : "");
                            }}
                            className="text-[10px] text-[#533afd] hover:underline flex items-center gap-0.5 font-semibold"
                            title="Edit Phase Title, Dates, Cost & Path Selection"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Actions & Sub-stage Rollup Progress */}
                  <div className="flex items-center gap-4 shrink-0 justify-between md:justify-end">
                    {/* Sub-Stage / Phase Progress Rollup Bar */}
                    <div className="w-36 space-y-1">
                      <div className="flex justify-between text-[10px] text-[#64748d]">
                        <span>{milestones.length > 0 ? "Sub-Stages" : "Phase"}</span>
                        <span className="font-semibold">
                          {milestones.length > 0
                            ? `${completedCount}/${milestones.length} (${progressPercent}%)`
                            : `${isPhaseCompleted ? 1 : 0}/1 (${isPhaseCompleted ? 100 : 0}%)`}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#533afd] transition-all duration-300"
                          style={{
                            width: `${
                              milestones.length > 0
                                ? progressPercent
                                : isPhaseCompleted
                                ? 100
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Direct Phase Status Update Dropdown for Contractor / Nodal / Admin */}
                    {canManagePhases ? (
                      <select
                        value={phase.status || "PENDING"}
                        onChange={(e) => handleUpdatePhaseStatus(phase.id, e.target.value, milestones)}
                        className="bg-white border border-[#a8c3de] text-[#0d253d] text-[10px] font-bold rounded-lg px-2.5 py-1 shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#533afd]"
                        title={
                          milestones.length > 0
                            ? "All sub-stages must be completed before marking phase completed."
                            : "Direct phase status update"
                        }
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="COMPLETED">COMPLETED</option>
                        {(userRole === "NODAL_OFFICER" || userRole === "ADMIN") && (
                          <option value="APPROVED">APPROVED</option>
                        )}
                      </select>
                    ) : (
                      <PhaseStatusBadge status={phase.status} />
                    )}
                    {canManagePhases && !isBaselineLocked && (
                      <button
                        onClick={() => handleDeletePhase(phase.id, phase.title)}
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-all"
                        title="Remove phase from WBS"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Sub-Stages / Steps List (Expandable Panel) */}
                {isExpanded && (
                  <div className="p-4 bg-white border-t border-[#e3e8ee] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#0d253d] uppercase tracking-wider">
                        Granular Component Steps / Sub-Stages ({milestones.length})
                      </span>
                      {canManagePhases && (
                        <button
                          onClick={() => {
                            setActiveSubStagePhaseId(phase.id);
                            setStagePlannedDate(new Date().toISOString().split("T")[0]);
                          }}
                          className="text-[11px] bg-slate-100 hover:bg-[#533afd]/10 text-[#533afd] font-semibold px-3 py-1 rounded-full transition-all flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Add Sub-Stage Step
                        </button>
                      )}
                    </div>

                    {milestones.length === 0 ? (
                      <p className="text-[11px] text-[#64748d] italic p-3 bg-[#f6f9fc] rounded-xl text-center">
                        No sub-stage steps added yet. Click "+ Add Sub-Stage Step" to track component milestones.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {milestones.map((m) => {
                          const mPlanned = m.plannedDate ? format(new Date(m.plannedDate), "MMM dd, yyyy") : "N/A";
                          const isDone = m.status === "COMPLETED" || m.status === "APPROVED";

                          return (
                            <div
                              key={m.id}
                              className="p-3 bg-[#f6f9fc] border border-[#e3e8ee] rounded-xl flex items-center justify-between text-xs transition-colors hover:border-[#a8c3de]"
                            >
                              <div className="flex items-center gap-3 overflow-hidden">
                                {isDone ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                ) : (
                                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                                )}
                                <div>
                                  <span className="font-semibold text-[#0d253d]">{m.title}</span>
                                  {m.description && (
                                    <p className="text-[10px] text-[#64748d] line-clamp-1">{m.description}</p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-4 shrink-0 font-mono text-[11px]">
                                <span className="text-[#64748d]">{mPlanned}</span>
                                <span
                                  className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${isDone ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"
                                    }`}
                                >
                                  {m.status}
                                </span>

                                {canManagePhases && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => handleOpenEditSubStage(m)}
                                      className="text-slate-400 hover:text-[#533afd] p-1 rounded"
                                      title="Edit sub-stage step"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteSubStage(m.id, m.title)}
                                      className="text-slate-400 hover:text-rose-600 p-1 rounded"
                                      title="Remove sub-stage step"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
              </div>
            );
          })}
        </div>
      )}

      {/* EDIT PHASE TITLE, DATES & PATH SELECTION MODAL */}
      {editingPhase && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#533afd]" /> Edit Phase Details & CPM Path Selection
              </h3>
              <button onClick={() => setEditingPhase(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePhaseEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">Phase Title</label>
                <input
                  type="text"
                  required
                  value={editPhaseTitle}
                  onChange={(e) => setEditPhaseTitle(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">Planned Start Date</label>
                  <input
                    type="date"
                    required
                    value={editPlannedStart}
                    onChange={(e) => setEditPlannedStart(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">Planned Completion Date</label>
                  <input
                    type="date"
                    required
                    value={editPlannedEnd}
                    onChange={(e) => setEditPlannedEnd(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  Phase Budget / Cost Allocation (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={editPhaseValue}
                  onChange={(e) => setEditPhaseValue(e.target.value)}
                  placeholder="e.g. 250000 (Phase Milestone Value)"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-mono"
                />
                <p className="text-[10px] text-[#64748d] mt-0.5">
                  Set phase value used for Phase-Wise Liquidated Damages (LD) & milestone tracking.
                </p>
              </div>

              {/* Critical / Non-Critical Path Selection */}
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  CPM Path Type Selection
                </label>
                <select
                  value={editPathOverride}
                  onChange={(e) => setEditPathOverride(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
                >
                  <option value="AUTO">⚙️ Auto-Calculate via CPM Math (Standard)</option>
                  <option value="CRITICAL">🔴 Force Critical Path (Crimson Red, 0d Float)</option>
                  <option value="NON_CRITICAL">🔵 Force Non-Critical Path (Purple)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="editGatePhaseCheck"
                  checked={editIsGatePhase}
                  onChange={(e) => setEditIsGatePhase(e.target.checked)}
                  className="rounded text-[#533afd]"
                />
                <label htmlFor="editGatePhaseCheck" className="text-xs font-medium text-[#0d253d]">
                  Mark as Mandatory Approval Gate Phase
                </label>
              </div>

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPhase(null)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPhaseEdit}
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  {savingPhaseEdit ? "Saving..." : "Save Phase Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD CUSTOM PHASE MODAL */}
      {showAddPhaseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#533afd]" /> Create Custom Phase in WBS Schedule
              </h3>
              <button onClick={() => setShowAddPhaseModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddPhase} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  Phase Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={phaseTitle}
                  onChange={(e) => setPhaseTitle(e.target.value)}
                  placeholder="e.g. Conduct of CEC or Civil Foundation Erection"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">Planned Start</label>
                  <input
                    type="date"
                    value={plannedStart}
                    onChange={(e) => setPlannedStart(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">Planned Completion</label>
                  <input
                    type="date"
                    value={plannedEnd}
                    onChange={(e) => setPlannedEnd(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  Phase Budget / Cost Allocation (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={phaseValue}
                  onChange={(e) => setPhaseValue(e.target.value)}
                  placeholder="e.g. 250000 (Phase Milestone Value)"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-mono"
                />
              </div>

              {/* Critical / Non-Critical Path Selection */}
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  CPM Path Type Selection
                </label>
                <select
                  value={pathOverride}
                  onChange={(e) => setPathOverride(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
                >
                  <option value="AUTO">⚙️ Auto-Calculate via CPM Math (Standard)</option>
                  <option value="CRITICAL">🔴 Force Critical Path (Crimson Red, 0d Float)</option>
                  <option value="NON_CRITICAL">🔵 Force Non-Critical Path (Purple)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="gatePhaseCheck"
                  checked={isGatePhase}
                  onChange={(e) => setIsGatePhase(e.target.checked)}
                  className="rounded text-[#533afd]"
                />
                <label htmlFor="gatePhaseCheck" className="text-xs font-medium text-[#0d253d]">
                  Mark as Mandatory Approval Gate Phase
                </label>
              </div>

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddPhaseModal(false)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingPhase}
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  {addingPhase ? "Adding..." : "Add Phase to Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIGURE & PLACE PRESET PHASE INTO WBS SCHEDULE MODAL */}
      {placingPreset && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#533afd]" /> Configure & Place Phase in WBS Schedule
                </h3>
                <p className="text-xs text-[#533afd] font-semibold mt-0.5">{placingPreset.title}</p>
              </div>
              <button onClick={() => setPlacingPreset(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPlacePhase} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">Planned Start</label>
                  <input
                    type="date"
                    value={plannedStart}
                    onChange={(e) => setPlannedStart(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">Planned Completion</label>
                  <input
                    type="date"
                    value={plannedEnd}
                    onChange={(e) => setPlannedEnd(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>
              </div>

              {/* Critical / Non-Critical Path Selection */}
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  CPM Path Type Selection
                </label>
                <select
                  value={pathOverride}
                  onChange={(e) => setPathOverride(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
                >
                  <option value="AUTO">⚙️ Auto-Calculate via CPM Math (Standard)</option>
                  <option value="CRITICAL">🔴 Force Critical Path (Crimson Red, 0d Float)</option>
                  <option value="NON_CRITICAL">🔵 Force Non-Critical Path (Purple)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="placePresetGateCheck"
                  checked={isGatePhase}
                  onChange={(e) => setIsGatePhase(e.target.checked)}
                  className="rounded text-[#533afd]"
                />
                <label htmlFor="placePresetGateCheck" className="text-xs font-medium text-[#0d253d]">
                  Mark as Mandatory Approval Gate Phase
                </label>
              </div>

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPlacingPreset(null)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingPhase}
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  {addingPhase ? "Placing Phase..." : "Place Phase in WBS Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD SUB-STAGE STEP MODAL */}
      {activeSubStagePhaseId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#533afd]" /> Add Granular Sub-Stage Step
              </h3>
              <button onClick={() => setActiveSubStagePhaseId(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubStage} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  Sub-Stage Step Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={stageTitle}
                  onChange={(e) => setStageTitle(e.target.value)}
                  placeholder="e.g. Concrete Pouring or Sensor Mounting"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">Description / Spec</label>
                <textarea
                  rows={2}
                  value={stageDescription}
                  onChange={(e) => setStageDescription(e.target.value)}
                  placeholder="Enter details for this step..."
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">Target Completion Date</label>
                <input
                  type="date"
                  value={stagePlannedDate}
                  onChange={(e) => setStagePlannedDate(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSubStagePhaseId(null)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingStage}
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  {addingStage ? "Saving..." : "Add Sub-stage Step"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* EDIT SUB-STAGE STEP MODAL */}
      {editingSubStage && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#533afd]" /> Edit Sub-Stage Step
              </h3>
              <button onClick={() => setEditingSubStage(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSubStageEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">
                  Sub-Stage Step Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editSubStageTitle}
                  onChange={(e) => setEditSubStageTitle(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">Description / Spec</label>
                <textarea
                  rows={2}
                  value={editSubStageDescription}
                  onChange={(e) => setEditSubStageDescription(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg p-2.5 text-xs text-[#0d253d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">Target Completion Date</label>
                  <input
                    type="date"
                    value={editSubStagePlannedDate}
                    onChange={(e) => setEditSubStagePlannedDate(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0d253d] mb-1">Status</label>
                  <select
                    value={editSubStageStatus}
                    onChange={(e) => setEditSubStageStatus(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d] font-medium"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                    {(userRole === "NODAL_OFFICER" || userRole === "ADMIN") && (
                      <option value="APPROVED">APPROVED</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSubStage(null)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSubStageEdit}
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  {savingSubStageEdit ? "Saving..." : "Save Step Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


    </div>
  );
}
