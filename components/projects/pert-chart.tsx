"use client";

import { useState } from "react";
import { PertNodeDTO } from "@/types";
import {
  Activity,
  CheckCircle2,
  Clock,
  PlayCircle,
  Edit3,
  X,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Loader2,
} from "lucide-react";
import { Select } from "@/components/ui/select";

interface PertChartProps {
  nodes: PertNodeDTO[];
  projectId?: string;
  userRole?: string;
  isBaselineLocked?: boolean;
  onRefresh?: () => void;
  additionalEotDays?: number;
  totalLdAmount?: number;
}

export function PertChart({
  nodes,
  projectId,
  userRole = "CONTRACTOR",
  isBaselineLocked = false,
  onRefresh,
  additionalEotDays = 0,
  totalLdAmount = 0,
}: PertChartProps) {
  const [selectedNode, setSelectedNode] = useState<PertNodeDTO | null>(null);
  const [status, setStatus] = useState<string>("IN_PROGRESS");
  const [actualStart, setActualStart] = useState<string>("");
  const [actualEnd, setActualEnd] = useState<string>("");
  const [updating, setUpdating] = useState(false);
  const [reordering, setReordering] = useState(false);

  // New Node Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [nodeTitle, setNodeTitle] = useState("");
  const [pathOverride, setPathOverride] = useState("AUTO");
  const [plannedStart, setPlannedStart] = useState("");
  const [plannedEnd, setPlannedEnd] = useState("");
  const [addingNode, setAddingNode] = useState(false);

  const isContractorOrNodal = userRole === "CONTRACTOR" || userRole === "NODAL_OFFICER" || userRole === "ADMIN";

  const sortedNodes = [...nodes].sort((a, b) => a.earliestStart - b.earliestStart);

  // Reorder Nodes (Move Left / Move Right)
  const handleMoveNode = async (index: number, direction: "LEFT" | "RIGHT") => {
    if (!isContractorOrNodal || !projectId || reordering) return;
    const targetIndex = direction === "LEFT" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sortedNodes.length) return;

    const list = [...sortedNodes];
    const [moved] = list.splice(index, 1);
    list.splice(targetIndex, 0, moved);

    // Deduplicate: multiple PERT nodes can share the same phaseId (phase + its milestones)
    const seen = new Map<string, number>();
    let seq = 1;
    for (const n of list) {
      if (n.phaseId && !seen.has(n.phaseId)) {
        seen.set(n.phaseId, seq++);
      }
    }

    const phaseOrders = Array.from(seen.entries()).map(([phaseId, sequenceOrder]) => ({
      phaseId,
      sequenceOrder,
    }));

    if (phaseOrders.length === 0) return;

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
      alert("Error reordering nodes: " + err.message);
    } finally {
      setReordering(false);
    }
  };


  // Add Phase Node from CPM Tab
  const handleAddNodeFromCpm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !nodeTitle) return;

    setAddingNode(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/phases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: nodeTitle,
          pathOverride,
          plannedStart: plannedStart || new Date().toISOString().split("T")[0],
          plannedEnd: plannedEnd || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add node");

      alert("✅ Phase node added to PERT network!");
      setShowAddModal(false);
      setNodeTitle("");
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setAddingNode(false);
    }
  };

  // Delete Node from CPM Tab
  const handleDeleteNodeFromCpm = async (phaseId?: string | null, name?: string) => {
    if (!isContractorOrNodal || !projectId || !phaseId) return;
    if (!confirm(`Delete node '${name}' from PERT network?`)) return;

    try {
      const res = await fetch(`/api/projects/${projectId}/phases/${phaseId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server error ${res.status}`);
      }

      alert("Node deleted from PERT network.");
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Error deleting node: " + err.message);
    }
  };


  // Update Node Execution Status
  const handleUpdateExecution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode || !projectId) return;

    setUpdating(true);
    try {
      if (selectedNode.phaseId) {
        const res = await fetch(`/api/projects/${projectId}/phases/${selectedNode.phaseId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            actualStart: actualStart || undefined,
            actualEnd: actualEnd || undefined,
          }),
        });

        if (res.ok) {
          alert("✅ Execution status updated!");
          setSelectedNode(null);
          if (onRefresh) onRefresh();
        } else {
          const err = await res.json();
          alert("❌ Update failed: " + (err.error || `Status ${res.status}`));
        }
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setUpdating(false);
    }
  };

  if (!isBaselineLocked || !nodes || nodes.length === 0) {
    return (
      <div className="p-8 text-center bg-[#f6f9fc] border border-dashed border-[#e3e8ee] rounded-xl text-xs text-[#64748d] space-y-3">
        <Activity className="w-8 h-8 text-[#a8c3de] mx-auto" />
        <p className="font-semibold text-[#0d253d]">PERT Network & CPM Chart Inactive</p>
        <p className="text-[11px] text-[#64748d]">
          The Project Baseline is currently unlocked. The Critical Path Method (CPM) diagram will automatically calculate once the baseline is locked and approved by the Nodal Officer or Admin.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs overflow-x-auto space-y-6">
      {/* Header & Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#047857]" />
            PERT Network & Critical Path Method (CPM)
          </h3>
          <p className="text-xs text-[#64748d]">
            Approved baseline schedule metrics — hover over node values for plain-English definitions
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5" title="Bottleneck path with 0 days float. Delays here directly delay project handover.">
            <span className="w-3 h-3 rounded-full bg-[#ea2261]" />
            <span className="text-[#0d253d] text-[11px]">Critical Path (Slack = 0)</span>
          </div>
          <div className="flex items-center gap-1.5" title="Non-bottleneck path with float buffer days.">
            <span className="w-3 h-3 rounded-full bg-[#047857]" />
            <span className="text-[#0d253d] text-[11px]">Non-Critical Path</span>
          </div>
          <div className="flex items-center gap-1.5 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-bold border border-blue-200">
            ⏱️ EOT Buffer: +{additionalEotDays || 0} Days
          </div>
          <div className="flex items-center gap-1.5 bg-rose-50 text-rose-700 px-3 py-1 rounded-full text-xs font-bold border border-rose-200">
            📉 LD Imposed: ₹{(totalLdAmount || 0).toLocaleString("en-IN")}
          </div>
          <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Baseline Locked
          </div>
        </div>
      </div>

      {/* PERT Nodes Flow Diagram */}
      <div className="flex items-center gap-6 min-w-[800px] py-4 overflow-x-auto">
        {sortedNodes.map((node, index) => {
          const isStageSubNode = node.activityName.includes("Stage:");

          return (
            <div key={node.id} className="flex items-center gap-4 shrink-0">
              <div
                className={`w-72 p-4 rounded-xl border transition-all relative ${
                  node.isCritical
                    ? "bg-[#ea2261]/5 border-[#ea2261] shadow-xs"
                    : "bg-[#047857]/5 border-[#047857] shadow-xs"
                }`}
              >
                {/* Node Top Header */}
                <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-[#e3e8ee]">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[#64748d]">
                    Node #{index + 1} {isStageSubNode ? "(Sub-Stage)" : "(Phase)"}
                  </span>

                  {node.isCritical ? (
                    <span className="text-[9px] bg-[#ea2261] text-white px-2 py-0.5 rounded-full font-bold">
                      CRITICAL PATH
                    </span>
                  ) : (
                    <span className="text-[9px] bg-[#047857] text-white px-2 py-0.5 rounded-full font-bold">
                      NON-CRITICAL
                    </span>
                  )}
                </div>

                {/* Node Title (Read-Only) */}
                <h4 className="text-xs font-bold text-[#0d253d] mb-2 line-clamp-2">
                  {node.activityName}
                </h4>

                {/* Node Metrics Grid with Interactive Hover Tooltips */}
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-tabular bg-white p-2.5 rounded-lg border border-[#e3e8ee] text-[#0d253d] shadow-2xs">
                  {/* ES / EF Tooltip */}
                  <div title="Earliest Start (ES) & Earliest Finish (EF): The earliest possible day this phase can start and finish based on precedent sequence.">
                    <span className="text-[#64748d] text-[9px] uppercase font-bold flex items-center gap-0.5">
                      Earliest (ES / EF) <HelpCircle className="w-2.5 h-2.5 text-slate-400" />
                    </span>
                    <span className="font-semibold">{node.earliestStart}d</span> /{" "}
                    <span className="font-semibold">{node.earliestFinish}d</span>
                  </div>

                  {/* LS / LF Tooltip */}
                  <div title="Latest Start (LS) & Latest Finish (LF): The latest day this phase can start and finish without delaying overall project handover.">
                    <span className="text-[#64748d] text-[9px] uppercase font-bold flex items-center gap-0.5">
                      Latest (LS / LF) <HelpCircle className="w-2.5 h-2.5 text-slate-400" />
                    </span>
                    <span className="font-semibold">{node.latestStart}d</span> /{" "}
                    <span className="font-semibold">{node.latestFinish}d</span>
                  </div>

                  {/* Duration & Float Tooltip */}
                  <div
                    className="col-span-2 pt-1.5 border-t border-[#e3e8ee] flex justify-between items-center"
                    title="Duration is total working days. Float (Slack) is cushion time. 0d Float means any 1-day delay will delay total project completion."
                  >
                    <span className="text-[#64748d] text-[10px] flex items-center gap-0.5">
                      Duration / Float: <HelpCircle className="w-2.5 h-2.5 text-slate-400" />
                    </span>
                    <span
                      className={`font-extrabold ${
                        node.slack === 0 ? "text-[#ea2261]" : "text-[#047857]"
                      }`}
                    >
                      {node.durationDays}d ({node.slack}d Float)
                    </span>
                  </div>
                </div>
              </div>

              {/* Dependency Arrow */}
              {index < sortedNodes.length - 1 && (
                <div className="flex items-center text-[#047857] shrink-0" title="Sequence Predecessor -> Successor Dependency Arrow">
                  <div className="w-8 h-0.5 bg-[#047857]" />
                  <div className="w-0 h-0 border-t-4 border-t-transparent border-b-4 border-b-transparent border-l-6 border-l-[#047857]" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* UPDATE EXECUTION MODAL */}
      {selectedNode && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#047857]" /> Update Stage Execution Status
              </h3>
              <button
                onClick={() => setSelectedNode(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#0d253d]">{selectedNode.activityName}</p>
              <p className="text-[11px] text-[#64748d]">
                Earliest Start: {selectedNode.earliestStart}d | Duration: {selectedNode.durationDays} days
              </p>
            </div>

            <form onSubmit={handleUpdateExecution} className="space-y-4">
              <fieldset disabled={updating} className="space-y-4 border-0 p-0 m-0 min-w-0">
                <div>
                  <label className="block text-xs font-medium text-[#64748d] mb-1">
                    Execution Status
                  </label>
                  <Select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full"
                    triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                  >
                    <option value="IN_PROGRESS">IN_PROGRESS — Currently Under Execution</option>
                    <option value="COMPLETED">COMPLETED — Execution & Testing Completed</option>
                    <option value="PENDING">PENDING — Not Started</option>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#64748d] mb-1">
                      Actual Start Date
                    </label>
                    <input
                      type="date"
                      value={actualStart}
                      onChange={(e) => setActualStart(e.target.value)}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748d] mb-1">
                      Actual Finish Date
                    </label>
                    <input
                      type="date"
                      value={actualEnd}
                      onChange={(e) => setActualEnd(e.target.value)}
                      className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => setSelectedNode(null)}
                    className="text-xs text-[#64748d] hover:underline px-4 py-2 disabled:opacity-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updating}
                    className="bg-[#047857] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#065f46] transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {updating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {updating ? "Updating..." : "Save Execution Update"}
                  </button>
                </div>
              </fieldset>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
