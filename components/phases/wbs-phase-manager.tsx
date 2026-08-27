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
  IndianRupee,
  PieChart,
  Tag,
  FileText,
  Lock,
  ShieldCheck,
  Percent,
  ArrowRight,
} from "lucide-react";
import { format, addDays, differenceInCalendarDays } from "date-fns";

interface WbsPhaseManagerProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  workType?: string;
  contractValue?: number;
  isBaselineLocked?: boolean;
  onRefresh?: () => void;
}

export function WbsPhaseManager({
  projectId,
  phases,
  userRole = "CONTRACTOR",
  workType = "CAPITAL_WORKS",
  contractValue = 0,
  isBaselineLocked = false,
  onRefresh,
}: WbsPhaseManagerProps) {
  const [expandedPhaseIds, setExpandedPhaseIds] = useState<Record<string, boolean>>({});
  const [activeTimingPhase, setActiveTimingPhase] = useState<PhaseDTO | null>(null);

  const currentUserRoleLabel =
    userRole === "ADMIN"
      ? "ADMIN (System Administrator)"
      : userRole === "NODAL_OFFICER"
      ? "NODAL OFFICER (JKSPDC Nodal)"
      : userRole === "CONTRACTOR"
      ? "CONTRACTOR (Executing Firm)"
      : (userRole || "ADMIN").replace("_", " ");

  // Edit Phase Title, Cost, Role, LD Basis & Dates State
  const [editingPhase, setEditingPhase] = useState<PhaseDTO | null>(null);
  const [editPhaseTitle, setEditPhaseTitle] = useState("");
  const [editPlannedStart, setEditPlannedStart] = useState("");
  const [editPlannedEnd, setEditPlannedEnd] = useState("");
  const [editIsGatePhase, setEditIsGatePhase] = useState(false);
  const [editPathOverride, setEditPathOverride] = useState("AUTO");
  const [editPhaseValue, setEditPhaseValue] = useState("");
  const [editRemarks, setEditRemarks] = useState("");
  const [editNextResponsibleRole, setEditNextResponsibleRole] = useState(userRole || "CONTRACTOR");
  const [editCustomLdPercentage, setEditCustomLdPercentage] = useState("0");
  const [editLdCalculationBasis, setEditLdCalculationBasis] = useState("NO_LD");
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
  const [remarks, setRemarks] = useState("");
  const [nextResponsibleRole, setNextResponsibleRole] = useState(userRole || "CONTRACTOR");
  const [customLdPercentage, setCustomLdPercentage] = useState("0");
  const [ldCalculationBasis, setLdCalculationBasis] = useState("NO_LD");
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
  const [stageAmount, setStageAmount] = useState("");
  const [stageWeightage, setStageWeightage] = useState("");
  const [stageIsGate, setStageIsGate] = useState(false);
  const [stageIsTriggerForPayment, setStageIsTriggerForPayment] = useState(false);
  const [addingStage, setAddingStage] = useState(false);

  // Edit Sub-Stage Modal State
  const [editingSubStage, setEditingSubStage] = useState<MilestoneDTO | null>(null);
  const [editSubStageTitle, setEditSubStageTitle] = useState("");
  const [editSubStageDescription, setEditSubStageDescription] = useState("");
  const [editSubStagePlannedDate, setEditSubStagePlannedDate] = useState("");
  const [editSubStageStatus, setEditSubStageStatus] = useState("PENDING");
  const [editSubStageAmount, setEditSubStageAmount] = useState("");
  const [editSubStageWeightage, setEditSubStageWeightage] = useState("");
  const [editSubStageIsGate, setEditSubStageIsGate] = useState(false);
  const [editSubStageIsTriggerForPayment, setEditSubStageIsTriggerForPayment] = useState(false);
  const [savingSubStageEdit, setSavingSubStageEdit] = useState(false);

  const [reordering, setReordering] = useState(false);
  const [unlockingBaseline, setUnlockingBaseline] = useState(false);

  // Drag-and-drop reorder visual state
  const [dragOverPhaseId, setDragOverPhaseId] = useState<string | null>(null);
  const [draggingPhaseId, setDraggingPhaseId] = useState<string | null>(null);

  const isAdmin = userRole === "ADMIN";
  const isNodal = userRole === "NODAL_OFFICER";
  const isContractor = userRole === "CONTRACTOR";
  const canManagePhases = (isContractor || isNodal || isAdmin) && !isBaselineLocked;

  // Real-time LD Currency Converter Preview Helper
  const getCalculatedLdPreview = (pctStr: string, basis: string, phaseValStr: string) => {
    const pct = parseFloat(pctStr);
    if (basis === "NO_LD" || isNaN(pct) || pct <= 0) {
      return { amount: 0, text: "₹0 / week (No Penalty)" };
    }
    if (basis === "PHASE_VALUE") {
      const pVal = parseFloat(phaseValStr);
      if (!isNaN(pVal) && pVal > 0) {
        const weekly = (pVal * pct) / 100;
        return {
          amount: weekly,
          text: `₹${Math.round(weekly).toLocaleString("en-IN")} / wk (on Phase ₹${Math.round(pVal).toLocaleString("en-IN")})`,
        };
      }
      return { amount: 0, text: "₹0 (Enter Phase Valuation to calculate)" };
    }
    if (basis === "TOTAL_CONTRACT_VALUE") {
      const cVal = contractValue || 0;
      if (cVal > 0) {
        const weekly = (cVal * pct) / 100;
        return {
          amount: weekly,
          text: `₹${Math.round(weekly).toLocaleString("en-IN")} / wk (on Total Project ₹${Math.round(cVal).toLocaleString("en-IN")})`,
        };
      }
      return { amount: 0, text: "₹0 (Total Contract LOA value required)" };
    }
    return { amount: 0, text: "₹0 / week" };
  };

  const handleUnlockBaseline = async () => {
    if (!isAdmin && !isNodal) {
      alert("Only Nodal Officer or System Admin can unlock a locked project baseline.");
      return;
    }
    if (
      !confirm(
        "Unlock Project Baseline?\n\nThis will restore modification rights to add, edit, reorder, or delete WBS phases. Both Contractor and Nodal Officer will need to re-agree and lock the baseline before execution resumes."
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

  const handleResetPresets = () => {
    setPresetCards(defaultPresets.map((p) => ({ title: p.title, type: p.type, isGatePhase: p.isGatePhase })));
  };

  const handleOpenPlacePreset = (preset: { title: string; type: string; isGatePhase: boolean }) => {
    setPlacingPreset(preset);
    setPhaseTitle(preset.title);
    setPhaseValue("");
    setRemarks("");
    setNextResponsibleRole(userRole || "CONTRACTOR");
    setCustomLdPercentage("0");
    setLdCalculationBasis("NO_LD");
    setIsGatePhase(preset.isGatePhase);
    setPathOverride("AUTO");
    const d = new Date();
    setPlannedStart(d.toISOString().split("T")[0]);
    const d2 = new Date();
    d2.setDate(d2.getDate() + 30);
    setPlannedEnd(d2.toISOString().split("T")[0]);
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
    setExpandedPhaseIds((prev) => {
      const isCurrentlyExpanded = prev[phaseId] !== undefined ? prev[phaseId] : true;
      return { ...prev, [phaseId]: !isCurrentlyExpanded };
    });
  };

  // Open Edit Phase Modal with full parameters
  const handleOpenEditPhase = (p: PhaseDTO) => {
    setEditingPhase(p);
    setEditPhaseTitle(p.title || "");
    setEditPlannedStart(p.plannedStart ? format(new Date(p.plannedStart), "yyyy-MM-dd") : "");
    setEditPlannedEnd(p.plannedEnd ? format(new Date(p.plannedEnd), "yyyy-MM-dd") : "");
    setEditIsGatePhase(Boolean(p.isGatePhase));
    setEditPathOverride(p.pathOverride || "AUTO");
    setEditPhaseValue(p.phaseValue !== null && p.phaseValue !== undefined ? String(p.phaseValue) : "");
    setEditRemarks(p.remarks || "");
    setEditNextResponsibleRole(p.nextResponsibleRole || userRole || "CONTRACTOR");
    
    const hasLd = p.customLdPercentage !== null && p.customLdPercentage !== undefined && p.customLdPercentage > 0;
    setEditCustomLdPercentage(hasLd ? String(p.customLdPercentage) : "0");
    setEditLdCalculationBasis(hasLd ? (p.ldCalculationBasis || "TOTAL_CONTRACT_VALUE") : "NO_LD");
  };

  // Save Phase Title, Valuation Cost, Dates, Role, LD % & LD Basis Edit
  const handleSavePhaseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPhase || !editPhaseTitle.trim()) return;

    setSavingPhaseEdit(true);
    try {
      const valNum = editPhaseValue.trim() !== "" ? parseFloat(editPhaseValue) : null;
      const ldNum = editLdCalculationBasis === "NO_LD" ? 0 : editCustomLdPercentage.trim() !== "" ? parseFloat(editCustomLdPercentage) : 0;

      const res = await fetch(`/api/projects/${projectId}/phases/${editingPhase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editPhaseTitle.trim(),
          plannedStart: editPlannedStart || undefined,
          plannedEnd: editPlannedEnd || undefined,
          isGatePhase: editIsGatePhase,
          pathOverride: editPathOverride,
          phaseValue: valNum !== null && !isNaN(valNum) ? valNum : null,
          remarks: editRemarks.trim() || null,
          nextResponsibleRole: userRole || editNextResponsibleRole,
          customLdPercentage: ldNum !== null && !isNaN(ldNum) ? ldNum : 0,
          ldCalculationBasis: editLdCalculationBasis,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update phase details");

      alert("✅ Phase details, valuation cost, LD basis & schedule updated!");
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
      const valNum = phaseValue.trim() !== "" ? parseFloat(phaseValue) : null;
      const ldNum = ldCalculationBasis === "NO_LD" ? 0 : customLdPercentage.trim() !== "" ? parseFloat(customLdPercentage) : 0;

      const res = await fetch(`/api/projects/${projectId}/phases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: phaseTitle.trim(),
          type: phaseType || "CUSTOM",
          isGatePhase,
          pathOverride,
          sequenceOrder: targetSeq ?? undefined,
          plannedStart: plannedStart || undefined,
          plannedEnd: plannedEnd || undefined,
          phaseValue: valNum !== null && !isNaN(valNum) ? valNum : undefined,
          remarks: remarks.trim() || undefined,
          nextResponsibleRole: userRole || "CONTRACTOR",
          customLdPercentage: ldNum !== null && !isNaN(ldNum) ? ldNum : 0,
          ldCalculationBasis,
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

  // Confirm Place Preset Phase into Project WBS Schedule Database
  const handleConfirmPlacePhase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placingPreset) return;

    setAddingPhase(true);
    try {
      const valNum = phaseValue.trim() !== "" ? parseFloat(phaseValue) : null;
      const ldNum = ldCalculationBasis === "NO_LD" ? 0 : customLdPercentage.trim() !== "" ? parseFloat(customLdPercentage) : 0;

      const res = await fetch(`/api/projects/${projectId}/phases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: phaseTitle.trim() || placingPreset.title,
          type: placingPreset.type,
          isGatePhase: isGatePhase,
          sequenceOrder: targetSeq ?? undefined,
          pathOverride,
          plannedStart: plannedStart || undefined,
          plannedEnd: plannedEnd || undefined,
          phaseValue: valNum !== null && !isNaN(valNum) ? valNum : undefined,
          remarks: remarks.trim() || undefined,
          nextResponsibleRole: userRole || "CONTRACTOR",
          customLdPercentage: ldNum !== null && !isNaN(ldNum) ? ldNum : 0,
          ldCalculationBasis,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to place phase in schedule");

      alert("✅ Phase added to WBS Schedule!");
      setPlacingPreset(null);
      setPhaseTitle("");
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
      const amtNum = stageAmount.trim() !== "" ? parseFloat(stageAmount) : null;
      const wtNum = stageWeightage.trim() !== "" ? parseFloat(stageWeightage) : null;

      const subStagePayload: any = {
        title: stageTitle.trim(),
        plannedDate: stagePlannedDate || new Date().toISOString().split("T")[0],
        isGateMilestone: stageIsGate,
        isTriggerForPayment: stageIsTriggerForPayment,
      };

      if (stageDescription.trim()) {
        subStagePayload.description = stageDescription.trim();
      }

      if (amtNum !== null && !isNaN(amtNum)) {
        subStagePayload.amount = amtNum;
      }

      if (wtNum !== null && !isNaN(wtNum)) {
        subStagePayload.weightage = wtNum;
      }

      const res = await fetch(`/api/projects/${projectId}/phases/${activeSubStagePhaseId}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subStagePayload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add sub-stage step");

      alert("✅ Sub-stage step added to phase!");
      setActiveSubStagePhaseId(null);
      setStageTitle("");
      setStageDescription("");
      setStagePlannedDate("");
      setStageAmount("");
      setStageWeightage("");
      setStageIsGate(false);
      setStageIsTriggerForPayment(false);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setAddingStage(false);
    }
  };

  // Open Edit Sub-Stage Step Modal
  const handleOpenEditSubStage = (m: MilestoneDTO) => {
    setEditingSubStage(m);
    setEditSubStageTitle(m.title);
    setEditSubStageDescription(m.description || "");
    const formattedDate = m.plannedDate ? format(new Date(m.plannedDate), "yyyy-MM-dd") : "";
    setEditSubStagePlannedDate(formattedDate);
    setEditSubStageStatus(m.status || "PENDING");
    setEditSubStageAmount(m.amount !== null && m.amount !== undefined ? String(m.amount) : "");
    setEditSubStageWeightage(m.weightage !== null && m.weightage !== undefined ? String(m.weightage) : "");
    setEditSubStageIsGate(Boolean(m.isGateMilestone));
    setEditSubStageIsTriggerForPayment(Boolean(m.isTriggerForPayment));
  };

  // Save Sub-Stage Step Edit
  const handleSaveSubStageEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubStage || !editSubStageTitle.trim()) return;

    setSavingSubStageEdit(true);
    try {
      const amtNum = editSubStageAmount.trim() !== "" ? parseFloat(editSubStageAmount) : null;
      const wtNum = editSubStageWeightage.trim() !== "" ? parseFloat(editSubStageWeightage) : null;

      const subStagePayload: any = {
        title: editSubStageTitle.trim(),
        status: isBaselineLocked ? editSubStageStatus : "PENDING",
        isGateMilestone: editSubStageIsGate,
        isTriggerForPayment: editSubStageIsTriggerForPayment,
      };

      if (editSubStageDescription.trim()) {
        subStagePayload.description = editSubStageDescription.trim();
      }

      if (editSubStagePlannedDate) {
        subStagePayload.plannedDate = editSubStagePlannedDate;
      }

      if (amtNum !== null && !isNaN(amtNum)) {
        subStagePayload.amount = amtNum;
      }

      if (wtNum !== null && !isNaN(wtNum)) {
        subStagePayload.weightage = wtNum;
      }

      const res = await fetch(`/api/projects/${projectId}/milestones/${editingSubStage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subStagePayload),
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

  // Update Phase Execution Status directly with Gate Dependency & Baseline Pre-validation
  const handleUpdatePhaseStatus = async (phaseId: string, newStatus: string, currentMilestones: MilestoneDTO[]) => {
    if (!isBaselineLocked) {
      alert(
        "🔒 Baseline Agreement Required!\n\nExecution progress updates are disabled during Schedule Planning Mode. Please agree and lock the project baseline schedule in the Nodal Review tab before executing phases."
      );
      return;
    }

    const currentPhase = phases.find((p) => p.id === phaseId);
    
    // Check if starting or completing execution while an earlier Gate Phase is unapproved
    if (currentPhase && (newStatus === "IN_PROGRESS" || newStatus === "COMPLETED" || newStatus === "APPROVED")) {
      const unapprovedGate = phases.find(
        (p) => p.sequenceOrder < currentPhase.sequenceOrder && p.isGatePhase && p.status !== "COMPLETED" && p.status !== "APPROVED" && !p.gateApproved
      );
      if (unapprovedGate) {
        alert(
          `🔒 Gate Dependency Blocked!\n\nMandatory Gate Phase '${unapprovedGate.title}' (Seq #${unapprovedGate.sequenceOrder}) must be COMPLETED or APPROVED before executing '${currentPhase.title}'.`
        );
        return;
      }
    }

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

  return (
    <div className="space-y-6 font-sans">
      {/* SECTION HEADER & CONTROL BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#e3e8ee] p-5 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-[#533afd]/10 text-[#533afd] text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border border-[#533afd]/20">
              WBS Phase & Sub-Stage Execution Manager
            </span>
            <span className="text-xs text-[#64748d]">
              Work Breakdown Structure, Milestone Gates, Cost Allocations & Path Controls
            </span>
          </div>
          <h2 className="text-base font-bold text-[#0d253d] mt-1 flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#533afd]" /> Project WBS Schedule ({phases.length} Phases Configured)
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isBaselineLocked ? (
            <div className="flex items-center gap-2">
              <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1.5 font-mono">
                <ShieldCheck className="w-4 h-4 text-emerald-600" /> Baseline Approved & Locked (Execution Mode)
              </span>
              {(isAdmin || isNodal) && (
                <button
                  onClick={handleUnlockBaseline}
                  disabled={unlockingBaseline}
                  className="bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold px-3 py-1.5 rounded-xl border border-amber-200 transition-all flex items-center gap-1"
                >
                  <Unlock className="w-3.5 h-3.5 text-amber-700" /> Unlock Baseline
                </button>
              )}
            </div>
          ) : (
            canManagePhases && (
              <button
                onClick={() => {
                  setPhaseTitle("");
                  setPhaseType("CUSTOM");
                  setIsGatePhase(false);
                  setPhaseValue("");
                  setRemarks("");
                  setNextResponsibleRole(userRole || "CONTRACTOR");
                  setCustomLdPercentage("0");
                  setLdCalculationBasis("NO_LD");
                  setPlannedStart(new Date().toISOString().split("T")[0]);
                  const d2 = new Date();
                  d2.setDate(d2.getDate() + 30);
                  setPlannedEnd(d2.toISOString().split("T")[0]);
                  setShowAddPhaseModal(true);
                }}
                className="bg-[#533afd] hover:bg-[#4434d4] text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Create Custom Phase
              </button>
            )
          )}
        </div>
      </div>

      {/* PLANNING MODE INFORMATIVE BANNER */}
      {!isBaselineLocked && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50/40 border border-amber-200/90 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs shadow-2xs">
          <div className="flex items-start gap-3.5">
            <div className="p-2 rounded-xl bg-amber-100/80 text-amber-800 shrink-0 mt-0.5">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-amber-950 text-sm">Schedule Planning Mode (Baseline Unlocked)</p>
              <p className="text-amber-800 text-xs mt-0.5 max-w-2xl">
                Configure your WBS phases, budgets, target dates, and granular sub-stages. Execution status updates (In-Progress, Completed, Approved) and payment release claims are locked until the project baseline schedule is mutually agreed upon by both Contractor and Nodal Officer.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PRESET STANDARD PHASES SELECTION PALETTE */}
      {canManagePhases && (
        <div className="bg-[#f6f9fc] border border-[#e3e8ee] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0d253d] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#533afd]" /> Standard Preset Phases Palette ({presetCards.length} Available)
            </span>
            <button
              onClick={handleResetPresets}
              className="text-[11px] font-semibold text-[#533afd] hover:underline"
            >
              Reset Default Preset Cards
            </button>
          </div>
          <p className="text-xs text-[#64748d]">
            Click any standard phase below to place, configure budget, custom title/rename, dates, and CPM path into your WBS schedule.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {presetCards.map((preset, idx) => {
              const isAlreadyPlaced = phases.some(
                (p) => p.title.toLowerCase() === preset.title.toLowerCase() || p.type === preset.type
              );

              return (
                <button
                  key={`preset-${preset.type}-${idx}`}
                  disabled={isAlreadyPlaced}
                  onClick={() => handleOpenPlacePreset(preset)}
                  className={`p-3 rounded-xl border text-left text-xs transition-all space-y-1 relative group ${
                    isAlreadyPlaced
                      ? "bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed"
                      : "bg-white border-[#e3e8ee] hover:border-[#533afd] hover:shadow-xs text-[#0d253d]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-extrabold uppercase bg-indigo-50 text-[#533afd] px-1.5 py-0.5 rounded font-mono border border-indigo-200">
                      {preset.type.replace("_", " ")}
                    </span>
                    {preset.isGatePhase && (
                      <span className="w-2 h-2 rounded-full bg-amber-500" title="Gate Phase" />
                    )}
                  </div>
                  <p className="font-bold line-clamp-2 text-[11px]">{preset.title}</p>
                  <span className="text-[10px] font-semibold text-[#533afd] group-hover:underline block">
                    {isAlreadyPlaced ? "✓ Placed" : "+ Configure & Place"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* CONFIGURED PHASES LIST */}
      {phases.length === 0 ? (
        <div className="p-12 text-center text-xs text-[#64748d] bg-white rounded-2xl border border-dashed border-[#a8c3de] space-y-2">
          <Layers className="w-8 h-8 text-slate-300 mx-auto" />
          <p>No WBS Phases configured yet for this project.</p>
          <p className="text-[11px] text-slate-400">
            Use the preset cards above or click "Create Custom Phase" to build your project schedule.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {phases.map((phase) => {
            const isExpanded = expandedPhaseIds[phase.id] !== false;
            const milestones = phase.milestones || [];
            const completedCount = milestones.filter(
              (m) => m.status === "COMPLETED" || m.status === "APPROVED"
            ).length;
            const progressPercent =
              milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;
            const isPhaseCompleted = phase.status === "COMPLETED" || phase.status === "APPROVED";

            // Check if there is an unapproved preceding Gate Phase
            const precedingUnapprovedGate = phases.find(
              (p) => p.sequenceOrder < phase.sequenceOrder && p.isGatePhase && p.status !== "COMPLETED" && p.status !== "APPROVED" && !p.gateApproved
            );

            const pStart = phase.plannedStart ? format(new Date(phase.plannedStart), "MMM dd, yyyy") : "N/A";
            const pEnd = phase.plannedEnd ? format(new Date(phase.plannedEnd), "MMM dd, yyyy") : "N/A";
            const durationDays =
              phase.plannedStart && phase.plannedEnd
                ? Math.max(1, differenceInCalendarDays(new Date(phase.plannedEnd), new Date(phase.plannedStart)))
                : null;

            const isDragging = draggingPhaseId === phase.id;
            const isDragOver = dragOverPhaseId === phase.id;

            const hasLd = phase.customLdPercentage !== null && phase.customLdPercentage !== undefined && phase.customLdPercentage > 0 && phase.ldCalculationBasis !== "NO_LD";

            return (
              <div
                key={phase.id}
                draggable={canManagePhases && !isBaselineLocked}
                onDragStart={() => setDraggingPhaseId(phase.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverPhaseId !== phase.id) setDragOverPhaseId(phase.id);
                }}
                onDragLeave={() => setDragOverPhaseId(null)}
                onDrop={() => {
                  if (draggingPhaseId && draggingPhaseId !== phase.id) {
                    handleReorderExistingPhase(draggingPhaseId, phase.sequenceOrder);
                  }
                  setDraggingPhaseId(null);
                  setDragOverPhaseId(null);
                }}
                className={`bg-white border rounded-2xl overflow-hidden transition-all shadow-2xs ${
                  isDragOver
                    ? "border-[#533afd] ring-2 ring-[#533afd]/20 bg-indigo-50/20"
                    : isDragging
                    ? "opacity-40 border-dashed border-[#533afd]"
                    : "border-[#e3e8ee] hover:border-[#a8c3de]"
                }`}
              >
                {/* Phase Header Card */}
                <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {/* Drag Handle & Expand Toggle */}
                    <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                      {canManagePhases && !isBaselineLocked && (
                        <div
                          className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 p-1"
                          title="Drag to reorder phase sequence"
                        >
                          <GripVertical className="w-4 h-4" />
                        </div>
                      )}

                      <button
                        onClick={() => toggleExpand(phase.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-[#0d253d] hover:bg-slate-100 transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-extrabold uppercase bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono border border-slate-200">
                          Seq #{phase.sequenceOrder}
                        </span>

                        <span className="text-[10px] font-extrabold uppercase bg-indigo-50 text-[#533afd] px-2 py-0.5 rounded font-mono border border-indigo-200">
                          {phase.type.replace("_", " ")}
                        </span>

                        {phase.isGatePhase && (
                          <span className="text-[10px] font-extrabold uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-mono border border-amber-300 flex items-center gap-1">
                            <Flag className="w-3 h-3 text-amber-600" /> Approval Gate
                          </span>
                        )}

                        {precedingUnapprovedGate && (
                          <span
                            className="text-[10px] font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded font-mono border border-amber-300 flex items-center gap-1"
                            title={`Execution blocked until Mandatory Gate Phase '${precedingUnapprovedGate.title}' (Seq #${precedingUnapprovedGate.sequenceOrder}) is COMPLETED / APPROVED`}
                          >
                            <Lock className="w-3 h-3 text-amber-600" /> Blocked by Gate #{precedingUnapprovedGate.sequenceOrder}
                          </span>
                        )}

                        {phase.pathOverride === "CRITICAL" ? (
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded font-mono border border-rose-300">
                            🔴 Critical Path
                          </span>
                        ) : phase.pathOverride === "NON_CRITICAL" ? (
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded font-mono border border-purple-300">
                            🔵 Non-Critical
                          </span>
                        ) : null}

                        {hasLd ? (
                          <span
                            className="text-[10px] font-extrabold text-rose-800 bg-rose-50 px-2 py-0.5 rounded font-mono border border-rose-200"
                            title={`LD Penalty: ${phase.customLdPercentage}%/week based on ${
                              phase.ldCalculationBasis === "PHASE_VALUE" ? "Phase Budget" : "Total Contract Value"
                            }`}
                          >
                            LD: {phase.customLdPercentage}%/wk ({phase.ldCalculationBasis === "PHASE_VALUE" ? "Phase Basis" : "Project Basis"})
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded font-mono border border-emerald-200 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" /> No LD Imposed
                          </span>
                        )}

                        {phase.nextResponsibleRole && (
                          <span className="text-[10px] font-bold text-slate-600 bg-slate-50 px-2 py-0.5 rounded font-mono border border-slate-200 flex items-center gap-1">
                            <UserCheck className="w-3 h-3 text-[#533afd]" /> Creator: {phase.nextResponsibleRole}
                          </span>
                        )}
                      </div>

                      {/* Phase Title & Financial Valuation */}
                      <div className="flex items-center gap-3 flex-wrap mt-1">
                        <h3 className="text-sm font-bold text-[#0d253d]">{phase.title}</h3>
                        {phase.phaseValue !== null && phase.phaseValue !== undefined && phase.phaseValue > 0 && (
                          <span className="bg-emerald-50 text-emerald-800 text-xs font-mono font-extrabold px-2.5 py-0.5 rounded-lg border border-emerald-200 flex items-center gap-1">
                            <IndianRupee className="w-3.5 h-3.5" /> ₹{Number(phase.phaseValue).toLocaleString("en-IN")}
                          </span>
                        )}
                      </div>

                      {/* Schedule Dates & Details */}
                      <div className="flex items-center gap-4 text-xs text-[#64748d] font-mono pt-1 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#533afd]" />
                          {pStart} → {pEnd}
                        </span>
                        {durationDays && (
                          <span className="text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                            {durationDays} Days Duration
                          </span>
                        )}

                        {phase.remarks && (
                          <span className="text-[11px] text-slate-500 italic max-w-md truncate" title={phase.remarks}>
                            Note: {phase.remarks}
                          </span>
                        )}

                        {canManagePhases && (
                          <button
                            onClick={() => handleOpenEditPhase(phase)}
                            className="text-[#533afd] text-[11px] font-bold hover:underline flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit Details
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Actions & Progress Bar */}
                  <div className="flex items-center gap-4 shrink-0 justify-between md:justify-end">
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

                    {!isBaselineLocked ? (
                      <span
                        className="bg-slate-100 text-slate-500 text-[10px] font-bold rounded-lg px-2.5 py-1 border border-slate-200 cursor-not-allowed flex items-center gap-1 font-mono"
                        title="Execution progress updates will be enabled once the project baseline is mutually agreed and locked."
                      >
                        <Lock className="w-3 h-3 text-slate-400" /> PENDING (Planning Mode)
                      </span>
                    ) : canManagePhases ? (
                      <select
                        value={phase.status || "PENDING"}
                        onChange={(e) => handleUpdatePhaseStatus(phase.id, e.target.value, milestones)}
                        className="bg-white border border-[#a8c3de] text-[#0d253d] text-[10px] font-bold rounded-lg px-2.5 py-1 shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#533afd]"
                        title={
                          precedingUnapprovedGate
                            ? `Execution blocked by Mandatory Gate Phase '${precedingUnapprovedGate.title}' (Seq #${precedingUnapprovedGate.sequenceOrder})`
                            : milestones.length > 0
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
                  <div className="p-4 sm:p-5 bg-white border-t border-[#e3e8ee] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#0d253d] uppercase tracking-wider flex items-center gap-1.5">
                        <CheckSquare className="w-3.5 h-3.5 text-[#533afd]" /> Granular Sub-Stage Steps ({milestones.length})
                      </span>
                      {canManagePhases && (
                        <button
                          onClick={() => {
                            setActiveSubStagePhaseId(phase.id);
                            setStageTitle("");
                            setStageDescription("");
                            setStageAmount("");
                            setStageWeightage("");
                            setStageIsGate(false);
                            setStageIsTriggerForPayment(false);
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
                        No sub-stage steps added yet. Click "+ Add Sub-Stage Step" to configure component milestones.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {milestones.map((m) => {
                          const mPlanned = m.plannedDate ? format(new Date(m.plannedDate), "MMM dd, yyyy") : "N/A";
                          const isDone = m.status === "COMPLETED" || m.status === "APPROVED";

                          return (
                            <div
                              key={m.id}
                              className="p-3 bg-[#f6f9fc] border border-[#e3e8ee] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors hover:border-[#a8c3de]"
                            >
                              <div className="flex items-start gap-3 overflow-hidden">
                                {isDone ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                ) : (
                                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                )}
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-[#0d253d]">{m.title}</span>

                                    {m.amount !== null && m.amount !== undefined && m.amount > 0 && (
                                      <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.2 rounded border border-emerald-200">
                                        ₹{Number(m.amount).toLocaleString("en-IN")}
                                      </span>
                                    )}

                                    {m.weightage !== null && m.weightage !== undefined && m.weightage > 0 && (
                                      <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.2 rounded border border-indigo-200">
                                        {m.weightage}% Weightage
                                      </span>
                                    )}

                                    {m.isGateMilestone && (
                                      <span className="text-[9px] font-extrabold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-200">
                                        Gate Step
                                      </span>
                                    )}

                                    {m.isTriggerForPayment && (
                                      <span className="text-[9px] font-extrabold text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded border border-emerald-200">
                                        Triggers Payment Release
                                      </span>
                                    )}
                                  </div>

                                  {m.description && (
                                    <p className="text-[10px] text-[#64748d] line-clamp-1">{m.description}</p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] justify-between sm:justify-end">
                                <span className="text-[#64748d]">{mPlanned}</span>
                                <span
                                  className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                                    isDone
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                      : "bg-amber-50 text-amber-700 border border-amber-200"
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
            );
          })}
        </div>
      )}

      {/* EDIT PHASE DETAILS MODAL */}
      {editingPhase && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200 font-sans">
          <div className="bg-white border border-[#e3e8ee] rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
              <div>
                <span className="text-[11px] uppercase font-extrabold text-[#533afd] bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200 font-mono">
                  WBS Phase Configuration
                </span>
                <h3 className="text-base font-bold text-[#0d253d] mt-1.5 flex items-center gap-2">
                  <Edit3 className="w-5 h-5 text-[#533afd]" /> Edit Phase Details & Specifications
                </h3>
              </div>
              <button
                onClick={() => setEditingPhase(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePhaseEdit} className="space-y-5 text-xs text-[#0d253d]">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Phase Title / Custom Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editPhaseTitle}
                  onChange={(e) => setEditPhaseTitle(e.target.value)}
                  placeholder="e.g. Detailed Engineering & LOA Sanction"
                  className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold transition-all shadow-2xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Phase Valuation / Budget (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={editPhaseValue}
                    onChange={(e) => setEditPhaseValue(e.target.value)}
                    placeholder="e.g. 5000000"
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-emerald-700 transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Created By / Creator Role</label>
                  <input
                    type="text"
                    disabled
                    value={currentUserRoleLabel}
                    className="w-full bg-slate-100 border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 cursor-not-allowed shadow-2xs"
                    title="Phase creator role is set automatically from your active logged-in session role"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Planned Start Date</label>
                  <input
                    type="date"
                    value={editPlannedStart}
                    onChange={(e) => setEditPlannedStart(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Planned Completion Date</label>
                  <input
                    type="date"
                    value={editPlannedEnd}
                    onChange={(e) => setEditPlannedEnd(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">CPM Path Type Selection</label>
                  <select
                    value={editPathOverride}
                    onChange={(e) => setEditPathOverride(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-medium transition-all shadow-2xs"
                  >
                    <option value="AUTO">⚙️ Auto-Calculate (Standard)</option>
                    <option value="CRITICAL">🔴 Force Critical Path (0d Float)</option>
                    <option value="NON_CRITICAL">🔵 Force Non-Critical Path</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Scope Description & Remarks</label>
                  <input
                    type="text"
                    value={editRemarks}
                    onChange={(e) => setEditRemarks(e.target.value)}
                    placeholder="Phase scope notes or guidelines..."
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>
              </div>

              {/* Liquidated Damages Policy & Real-time ₹ Preview */}
              <div className="bg-gradient-to-br from-slate-50 to-indigo-50/20 border border-slate-200/80 p-5 rounded-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#533afd]" />
                    <span className="text-xs font-bold text-slate-800">Liquidated Damages (LD) & Delay Penalty Policy</span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">Automatic weekly milestone delay penalty</span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Select LD Calculation Basis / Policy
                    </label>
                    <select
                      value={editLdCalculationBasis}
                      onChange={(e) => {
                        const newBasis = e.target.value;
                        setEditLdCalculationBasis(newBasis);
                        if (newBasis === "NO_LD") {
                          setEditCustomLdPercentage("0");
                        } else if (editCustomLdPercentage === "0" || !editCustomLdPercentage) {
                          setEditCustomLdPercentage("0.5");
                        }
                      }}
                      className="w-full bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold shadow-2xs text-[#0d253d]"
                    >
                      <option value="NO_LD">🛡️ No LD Imposed (0% Penalty — Standard for Non-Penal Phases)</option>
                      <option value="PHASE_VALUE">📊 Specific Phase Budget Basis (Calculated on this Phase's Valuation)</option>
                      <option value="TOTAL_CONTRACT_VALUE">🏛️ Whole Project Contract Basis (Calculated on Total Project LOA Contract)</option>
                    </select>
                  </div>

                  {editLdCalculationBasis !== "NO_LD" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 animate-in fade-in duration-200">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Liquidated Damages Rate (% per Week)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={editCustomLdPercentage}
                            onChange={(e) => setEditCustomLdPercentage(e.target.value)}
                            placeholder="e.g. 0.5"
                            className="w-full bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-rose-700 pr-8 shadow-2xs"
                          />
                          <span className="absolute right-3.5 top-2.5 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Calculated Weekly Deduction (₹ / Week)
                        </label>
                        <div className="bg-rose-50/70 border border-rose-200 rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-rose-800 flex items-center gap-2 shadow-2xs">
                          <IndianRupee className="w-4 h-4 text-rose-600 shrink-0" />
                          <span className="truncate" title={getCalculatedLdPreview(editCustomLdPercentage, editLdCalculationBasis, editPhaseValue).text}>
                            {getCalculatedLdPreview(editCustomLdPercentage, editLdCalculationBasis, editPhaseValue).text}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {editLdCalculationBasis === "NO_LD" && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Zero Liquidated Damages (0% penalty) configured for this phase.</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 bg-amber-50/60 border border-amber-200/80 p-3.5 rounded-2xl">
                <input
                  type="checkbox"
                  id="editGatePhaseCheck"
                  checked={editIsGatePhase}
                  onChange={(e) => setEditIsGatePhase(e.target.checked)}
                  className="w-4 h-4 rounded text-[#533afd] focus:ring-[#533afd]"
                />
                <label htmlFor="editGatePhaseCheck" className="text-xs font-semibold text-amber-900 cursor-pointer">
                  Mark as Mandatory Approval Gate Phase (Hard-locks all downstream execution until completed & approved)
                </label>
              </div>

              <div className="pt-4 border-t border-[#e3e8ee] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingPhase(null)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPhaseEdit}
                  className="bg-[#533afd] hover:bg-[#432dd4] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-98"
                >
                  {savingPhaseEdit ? "Saving Changes..." : "Save Phase Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIGURE & PLACE PRESET PHASE MODAL */}
      {placingPreset && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200 font-sans">
          <div className="bg-white border border-[#e3e8ee] rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
              <div>
                <span className="text-[11px] uppercase font-extrabold text-[#533afd] bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200 font-mono">
                  WBS Placement Setup
                </span>
                <h3 className="text-base font-bold text-[#0d253d] mt-1.5 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#533afd]" /> Configure & Place Phase in WBS Schedule
                </h3>
              </div>
              <button
                onClick={() => setPlacingPreset(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPlacePhase} className="space-y-5 text-xs text-[#0d253d]">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Phase Title / Custom Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={phaseTitle}
                  onChange={(e) => setPhaseTitle(e.target.value)}
                  placeholder={placingPreset.title}
                  className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold transition-all shadow-2xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Phase Valuation / Budget (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={phaseValue}
                    onChange={(e) => setPhaseValue(e.target.value)}
                    placeholder="e.g. 2500000"
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-emerald-700 transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Created By / Creator Role</label>
                  <input
                    type="text"
                    disabled
                    value={currentUserRoleLabel}
                    className="w-full bg-slate-100 border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 cursor-not-allowed shadow-2xs"
                    title="Phase creator role is set automatically from your active logged-in session role"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Planned Start</label>
                  <input
                    type="date"
                    value={plannedStart}
                    onChange={(e) => setPlannedStart(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Planned Completion</label>
                  <input
                    type="date"
                    value={plannedEnd}
                    onChange={(e) => setPlannedEnd(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">CPM Path Type Selection</label>
                  <select
                    value={pathOverride}
                    onChange={(e) => setPathOverride(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-medium transition-all shadow-2xs"
                  >
                    <option value="AUTO">⚙️ Auto-Calculate (Standard)</option>
                    <option value="CRITICAL">🔴 Force Critical Path (0d Float)</option>
                    <option value="NON_CRITICAL">🔵 Force Non-Critical Path</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Scope Description & Remarks</label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Phase scope notes or guidelines..."
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>
              </div>

              {/* Liquidated Damages Policy & Real-time ₹ Preview */}
              <div className="bg-gradient-to-br from-slate-50 to-indigo-50/20 border border-slate-200/80 p-5 rounded-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#533afd]" />
                    <span className="text-xs font-bold text-slate-800">Liquidated Damages (LD) & Delay Penalty Policy</span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">Automatic weekly milestone delay penalty</span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Select LD Calculation Basis / Policy
                    </label>
                    <select
                      value={ldCalculationBasis}
                      onChange={(e) => {
                        const newBasis = e.target.value;
                        setLdCalculationBasis(newBasis);
                        if (newBasis === "NO_LD") {
                          setCustomLdPercentage("0");
                        } else if (customLdPercentage === "0" || !customLdPercentage) {
                          setCustomLdPercentage("0.5");
                        }
                      }}
                      className="w-full bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold shadow-2xs text-[#0d253d]"
                    >
                      <option value="NO_LD">🛡️ No LD Imposed (0% Penalty — Standard for Non-Penal Phases)</option>
                      <option value="PHASE_VALUE">📊 Specific Phase Budget Basis (Calculated on this Phase's Valuation)</option>
                      <option value="TOTAL_CONTRACT_VALUE">🏛️ Whole Project Contract Basis (Calculated on Total Project LOA Contract)</option>
                    </select>
                  </div>

                  {ldCalculationBasis !== "NO_LD" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 animate-in fade-in duration-200">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Liquidated Damages Rate (% per Week)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={customLdPercentage}
                            onChange={(e) => setCustomLdPercentage(e.target.value)}
                            placeholder="e.g. 0.5"
                            className="w-full bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-rose-700 pr-8 shadow-2xs"
                          />
                          <span className="absolute right-3.5 top-2.5 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Calculated Weekly Deduction (₹ / Week)
                        </label>
                        <div className="bg-rose-50/70 border border-rose-200 rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-rose-800 flex items-center gap-2 shadow-2xs">
                          <IndianRupee className="w-4 h-4 text-rose-600 shrink-0" />
                          <span className="truncate" title={getCalculatedLdPreview(customLdPercentage, ldCalculationBasis, phaseValue).text}>
                            {getCalculatedLdPreview(customLdPercentage, ldCalculationBasis, phaseValue).text}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {ldCalculationBasis === "NO_LD" && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Zero Liquidated Damages (0% penalty) configured for this phase.</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 bg-amber-50/60 border border-amber-200/80 p-3.5 rounded-2xl">
                <input
                  type="checkbox"
                  id="placePresetGateCheck"
                  checked={isGatePhase}
                  onChange={(e) => setIsGatePhase(e.target.checked)}
                  className="w-4 h-4 rounded text-[#533afd] focus:ring-[#533afd]"
                />
                <label htmlFor="placePresetGateCheck" className="text-xs font-semibold text-amber-900 cursor-pointer">
                  Mark as Mandatory Approval Gate Phase (Hard-locks all downstream execution until completed & approved)
                </label>
              </div>

              <div className="pt-4 border-t border-[#e3e8ee] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPlacingPreset(null)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingPhase}
                  className="bg-[#533afd] hover:bg-[#432dd4] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-98"
                >
                  {addingPhase ? "Placing Phase..." : "Place Phase in WBS Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE CUSTOM PHASE MODAL */}
      {showAddPhaseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200 font-sans">
          <div className="bg-white border border-[#e3e8ee] rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
              <div>
                <span className="text-[11px] uppercase font-extrabold text-[#533afd] bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200 font-mono">
                  Custom WBS Phase
                </span>
                <h3 className="text-base font-bold text-[#0d253d] mt-1.5 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#533afd]" /> Create Custom Phase in WBS Schedule
                </h3>
              </div>
              <button
                onClick={() => setShowAddPhaseModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPhase} className="space-y-5 text-xs text-[#0d253d]">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Phase Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={phaseTitle}
                  onChange={(e) => setPhaseTitle(e.target.value)}
                  placeholder="e.g. Civil Foundation & Structure Erection"
                  className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold transition-all shadow-2xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Phase Work Type</label>
                  <select
                    value={phaseType}
                    onChange={(e) => setPhaseType(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold transition-all shadow-2xs"
                  >
                    <option value="CUSTOM">Custom Phase</option>
                    <option value="TENDER_LOA">Tender & LOA</option>
                    <option value="DPR_DESIGN">DPR & Design Approval</option>
                    <option value="CIVIL_WORKS">Civil Works & Foundation</option>
                    <option value="PROCUREMENT">Procurement & Supply</option>
                    <option value="INSTALLATION_COMMISSIONING">SITC & Commissioning</option>
                    <option value="TESTING_TRIAL">Testing & Trial Run</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Phase Valuation / Budget (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={phaseValue}
                    onChange={(e) => setPhaseValue(e.target.value)}
                    placeholder="e.g. 5000000"
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-emerald-700 transition-all shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Planned Start</label>
                  <input
                    type="date"
                    value={plannedStart}
                    onChange={(e) => setPlannedStart(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Planned Completion</label>
                  <input
                    type="date"
                    value={plannedEnd}
                    onChange={(e) => setPlannedEnd(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">CPM Path Type Selection</label>
                  <select
                    value={pathOverride}
                    onChange={(e) => setPathOverride(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-medium transition-all shadow-2xs"
                  >
                    <option value="AUTO">⚙️ Auto-Calculate (Standard)</option>
                    <option value="CRITICAL">🔴 Force Critical Path (0d Float)</option>
                    <option value="NON_CRITICAL">🔵 Force Non-Critical Path</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Created By / Creator Role</label>
                  <input
                    type="text"
                    disabled
                    value={currentUserRoleLabel}
                    className="w-full bg-slate-100 border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 cursor-not-allowed shadow-2xs"
                    title="Phase creator role is set automatically from your active logged-in session role"
                  />
                </div>
              </div>

              {/* Liquidated Damages Policy & Real-time ₹ Preview */}
              <div className="bg-gradient-to-br from-slate-50 to-indigo-50/20 border border-slate-200/80 p-5 rounded-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#533afd]" />
                    <span className="text-xs font-bold text-slate-800">Liquidated Damages (LD) & Delay Penalty Policy</span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">Automatic weekly milestone delay penalty</span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Select LD Calculation Basis / Policy
                    </label>
                    <select
                      value={ldCalculationBasis}
                      onChange={(e) => {
                        const newBasis = e.target.value;
                        setLdCalculationBasis(newBasis);
                        if (newBasis === "NO_LD") {
                          setCustomLdPercentage("0");
                        } else if (customLdPercentage === "0" || !customLdPercentage) {
                          setCustomLdPercentage("0.5");
                        }
                      }}
                      className="w-full bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold shadow-2xs text-[#0d253d]"
                    >
                      <option value="NO_LD">🛡️ No LD Imposed (0% Penalty — Standard for Non-Penal Phases)</option>
                      <option value="PHASE_VALUE">📊 Specific Phase Budget Basis (Calculated on this Phase's Valuation)</option>
                      <option value="TOTAL_CONTRACT_VALUE">🏛️ Whole Project Contract Basis (Calculated on Total Project LOA Contract)</option>
                    </select>
                  </div>

                  {ldCalculationBasis !== "NO_LD" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 animate-in fade-in duration-200">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Liquidated Damages Rate (% per Week)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={customLdPercentage}
                            onChange={(e) => setCustomLdPercentage(e.target.value)}
                            placeholder="e.g. 0.5"
                            className="w-full bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-rose-700 pr-8 shadow-2xs"
                          />
                          <span className="absolute right-3.5 top-2.5 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Calculated Weekly Deduction (₹ / Week)
                        </label>
                        <div className="bg-rose-50/70 border border-rose-200 rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-rose-800 flex items-center gap-2 shadow-2xs">
                          <IndianRupee className="w-4 h-4 text-rose-600 shrink-0" />
                          <span className="truncate" title={getCalculatedLdPreview(customLdPercentage, ldCalculationBasis, phaseValue).text}>
                            {getCalculatedLdPreview(customLdPercentage, ldCalculationBasis, phaseValue).text}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {ldCalculationBasis === "NO_LD" && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Zero Liquidated Damages (0% penalty) configured for this phase.</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Scope Description & Remarks</label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Phase scope notes or mandatory guidelines..."
                  className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl p-3.5 text-xs transition-all shadow-2xs"
                />
              </div>

              <div className="flex items-center gap-2.5 bg-amber-50/60 border border-amber-200/80 p-3.5 rounded-2xl">
                <input
                  type="checkbox"
                  id="gatePhaseCheck"
                  checked={isGatePhase}
                  onChange={(e) => setIsGatePhase(e.target.checked)}
                  className="w-4 h-4 rounded text-[#533afd] focus:ring-[#533afd]"
                />
                <label htmlFor="gatePhaseCheck" className="text-xs font-semibold text-amber-900 cursor-pointer">
                  Mark as Mandatory Approval Gate Phase (Hard-locks all downstream execution until completed & approved)
                </label>
              </div>

              <div className="pt-4 border-t border-[#e3e8ee] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddPhaseModal(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingPhase}
                  className="bg-[#533afd] hover:bg-[#432dd4] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-98"
                >
                  {addingPhase ? "Adding Phase..." : "Add Phase to Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD SUB-STAGE STEP MODAL */}
      {activeSubStagePhaseId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200 font-sans">
          <div className="bg-white border border-[#e3e8ee] rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
              <div>
                <span className="text-[11px] uppercase font-extrabold text-[#533afd] bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200 font-mono">
                  Granular Step Setup
                </span>
                <h3 className="text-base font-bold text-[#0d253d] mt-1.5 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#533afd]" /> Add Granular Sub-Stage Step
                </h3>
              </div>
              <button
                onClick={() => setActiveSubStagePhaseId(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubStage} className="space-y-5 text-xs text-[#0d253d]">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Sub-Stage Step Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={stageTitle}
                  onChange={(e) => setStageTitle(e.target.value)}
                  placeholder="e.g. Concrete Pouring or Sensor Mounting"
                  className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold transition-all shadow-2xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Description & Scope Specs</label>
                <textarea
                  rows={2}
                  value={stageDescription}
                  onChange={(e) => setStageDescription(e.target.value)}
                  placeholder="Enter specific technical details, equipment parameters, or acceptance criteria..."
                  className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl p-3.5 text-xs transition-all shadow-2xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Target Date</label>
                  <input
                    type="date"
                    value={stagePlannedDate}
                    onChange={(e) => setStagePlannedDate(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Cost / Value (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={stageAmount}
                    onChange={(e) => setStageAmount(e.target.value)}
                    placeholder="e.g. 250000"
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-emerald-700 transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Weightage (%)</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={stageWeightage}
                      onChange={(e) => setStageWeightage(e.target.value)}
                      placeholder="e.g. 15"
                      className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-indigo-700 transition-all shadow-2xs"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#e3e8ee]">
                <label className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 p-3.5 rounded-2xl cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={stageIsGate}
                    onChange={(e) => setStageIsGate(e.target.checked)}
                    className="w-4 h-4 rounded text-[#533afd] focus:ring-[#533afd]"
                  />
                  <div>
                    <span className="font-bold text-xs text-slate-800 block">Mandatory Approval Gate Sub-Stage Step</span>
                    <span className="text-[11px] text-slate-500">Requires dedicated approval before proceeding further</span>
                  </div>
                </label>

                <label className="flex items-center gap-3 bg-emerald-50/60 border border-emerald-200/80 p-3.5 rounded-2xl cursor-pointer hover:bg-emerald-100/60 transition-colors">
                  <input
                    type="checkbox"
                    checked={stageIsTriggerForPayment}
                    onChange={(e) => setStageIsTriggerForPayment(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="font-bold text-xs text-emerald-900 block">Triggers RA Bill Payment Release Eligibility</span>
                    <span className="text-[11px] text-emerald-700">Qualifies contractor for release of corresponding running account bill milestone</span>
                  </div>
                </label>
              </div>

              <div className="pt-4 border-t border-[#e3e8ee] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveSubStagePhaseId(null)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingStage}
                  className="bg-[#533afd] hover:bg-[#432dd4] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-98"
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
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200 font-sans">
          <div className="bg-white border border-[#e3e8ee] rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
              <div>
                <span className="text-[11px] uppercase font-extrabold text-[#533afd] bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200 font-mono">
                  Modify Sub-Stage
                </span>
                <h3 className="text-base font-bold text-[#0d253d] mt-1.5 flex items-center gap-2">
                  <Edit3 className="w-5 h-5 text-[#533afd]" /> Edit Sub-Stage Step Specifications
                </h3>
              </div>
              <button
                onClick={() => setEditingSubStage(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSubStageEdit} className="space-y-5 text-xs text-[#0d253d]">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Sub-Stage Step Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editSubStageTitle}
                  onChange={(e) => setEditSubStageTitle(e.target.value)}
                  className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold transition-all shadow-2xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Description & Technical Specs</label>
                <textarea
                  rows={2}
                  value={editSubStageDescription}
                  onChange={(e) => setEditSubStageDescription(e.target.value)}
                  className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl p-3.5 text-xs transition-all shadow-2xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Target Date</label>
                  <input
                    type="date"
                    value={editSubStagePlannedDate}
                    onChange={(e) => setEditSubStagePlannedDate(e.target.value)}
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Execution Status</label>
                  {!isBaselineLocked ? (
                    <input
                      type="text"
                      disabled
                      value="PENDING (Unlocks after Baseline Lock)"
                      className="w-full bg-slate-100 border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 cursor-not-allowed shadow-2xs"
                      title="Sub-stage step execution updates will unlock once the project baseline is mutually agreed and locked."
                    />
                  ) : (
                    <select
                      value={editSubStageStatus}
                      onChange={(e) => setEditSubStageStatus(e.target.value)}
                      className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-semibold transition-all shadow-2xs"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                      {(userRole === "NODAL_OFFICER" || userRole === "ADMIN") && (
                        <option value="APPROVED">APPROVED</option>
                      )}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Cost / Value (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={editSubStageAmount}
                    onChange={(e) => setEditSubStageAmount(e.target.value)}
                    placeholder="e.g. 250000"
                    className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-emerald-700 transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Weightage (%)</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={editSubStageWeightage}
                      onChange={(e) => setEditSubStageWeightage(e.target.value)}
                      placeholder="e.g. 15"
                      className="w-full bg-[#f8fafc] focus:bg-white border border-[#cbd5e1] focus:border-[#533afd] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-indigo-700 transition-all shadow-2xs"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#e3e8ee]">
                <label className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 p-3.5 rounded-2xl cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={editSubStageIsGate}
                    onChange={(e) => setEditSubStageIsGate(e.target.checked)}
                    className="w-4 h-4 rounded text-[#533afd] focus:ring-[#533afd]"
                  />
                  <div>
                    <span className="font-bold text-xs text-slate-800 block">Mandatory Approval Gate Sub-Stage Step</span>
                    <span className="text-[11px] text-slate-500">Requires dedicated approval before proceeding further</span>
                  </div>
                </label>

                <label className="flex items-center gap-3 bg-emerald-50/60 border border-emerald-200/80 p-3.5 rounded-2xl cursor-pointer hover:bg-emerald-100/60 transition-colors">
                  <input
                    type="checkbox"
                    checked={editSubStageIsTriggerForPayment}
                    onChange={(e) => setEditSubStageIsTriggerForPayment(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="font-bold text-xs text-emerald-900 block">Triggers RA Bill Payment Release Eligibility</span>
                    <span className="text-[11px] text-emerald-700">Qualifies contractor for release of corresponding running account bill milestone</span>
                  </div>
                </label>
              </div>

              <div className="pt-4 border-t border-[#e3e8ee] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingSubStage(null)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSubStageEdit}
                  className="bg-[#533afd] hover:bg-[#432dd4] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-98"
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
