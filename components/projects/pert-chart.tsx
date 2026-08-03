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
} from "lucide-react";

interface PertChartProps {
  nodes: PertNodeDTO[];
  projectId?: string;
  userRole?: string;
  onRefresh?: () => void;
}

export function PertChart({ nodes, projectId, userRole = "CONTRACTOR", onRefresh }: PertChartProps) {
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

  if (!nodes || nodes.length === 0) {
    return (
      <div className="p-8 text-center bg-[#f6f9fc] border border-dashed border-[#e3e8ee] rounded-xl text-xs text-[#64748d] space-y-3">
        <Activity className="w-8 h-8 text-[#a8c3de] mx-auto" />
        <p className="font-semibold text-[#0d253d]">PERT Network & CPM Chart Not Initialized</p>
        <p className="text-[11px] text-[#64748d]">
          The Critical Path Method (CPM) diagram will automatically calculate from real project phases & sub-stages.
        </p>
        {isContractorOrNodal && (
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-[#533afd] text-white hover:bg-[#4434d4] text-xs font-semibold px-4 py-2 rounded-full transition-all shadow-xs inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add First Phase Node
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs overflow-x-auto space-y-6">
      {/* Header & Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#533afd]" />
            PERT Network & Critical Path Method (CPM)
          </h3>
          <p className="text-xs text-[#64748d]">
            Reorder nodes, select path types, and hover over node metrics for plain-English definitions
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium shrink-0">
          <div className="flex items-center gap-1.5" title="Bottleneck path with 0 days float. Delays here directly delay project handover.">
            <span className="w-3 h-3 rounded-full bg-[#ea2261]" />
            <span className="text-[#0d253d] text-[11px]">Critical Path (Slack = 0)</span>
          </div>
          <div className="flex items-center gap-1.5" title="Non-bottleneck path with float buffer days.">
            <span className="w-3 h-3 rounded-full bg-[#533afd]" />
            <span className="text-[#0d253d] text-[11px]">Non-Critical Path</span>
          </div>

          {isContractorOrNodal && (
            <button
              onClick={() => setShowAddModal(true)}
              className="bg-[#533afd] text-white hover:bg-[#4434d4] text-xs font-semibold px-3 py-1.5 rounded-full transition-all shadow-xs flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Phase Node
            </button>
          )}
        </div>
      </div>

      {/* PERT Nodes Flow Diagram */}
      <div className="flex items-center gap-6 min-w-[800px] py-4 overflow-x-auto">
        {sortedNodes.map((node, index) => {
          const isStageSubNode = node.activityName.includes("Stage:");

          return (
            <div key={node.id} className="flex items-center gap-4 shrink-0">
              <div
                className={`w-72 p-4 rounded-xl border transition-all hover:shadow-md relative ${
                  node.isCritical
                    ? "border-[#ea2261] bg-rose-50/40 hover:bg-rose-50"
                    : isStageSubNode
                    ? "border-[#a8c3de] bg-slate-50 hover:bg-white"
                    : "border-[#533afd]/30 bg-[#533afd]/5 hover:bg-[#533afd]/10"
                }`}
              >
                {/* Node Controls Top Bar */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    {/* Left / Right Shift Controls */}
                    {isContractorOrNodal && !isStageSubNode && (
                      <div className="flex items-center gap-0.5">
                        <button
                          disabled={index === 0 || reordering}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveNode(index, "LEFT");
                          }}
                          className="p-0.5 text-slate-400 hover:text-[#533afd] disabled:opacity-30 rounded hover:bg-slate-200"
                          title="Move Node Left (Earlier Sequence)"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          disabled={index === sortedNodes.length - 1 || reordering}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveNode(index, "RIGHT");
                          }}
                          className="p-0.5 text-slate-400 hover:text-[#533afd] disabled:opacity-30 rounded hover:bg-slate-200"
                          title="Move Node Right (Later Sequence)"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <span className="text-[10px] uppercase font-bold tracking-wider text-[#64748d]">
                      Node #{index + 1} {isStageSubNode ? "(Sub-Stage)" : "(Phase)"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {node.isCritical && (
                      <span className="text-[9px] bg-[#ea2261] text-white px-2 py-0.5 rounded-full font-bold">
                        CRITICAL PATH
                      </span>
                    )}

                    {/* Delete Node Trigger */}
                    {isContractorOrNodal && !isStageSubNode && node.phaseId && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteNodeFromCpm(node.phaseId, node.activityName);
                        }}
                        className="text-slate-400 hover:text-rose-600 p-0.5 rounded"
                        title="Delete node from PERT network"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Node Title */}
                <h4
                  onClick={() => {
                    if (isContractorOrNodal) {
                      setSelectedNode(node);
                      setStatus("IN_PROGRESS");
                      setActualStart(new Date().toISOString().split("T")[0]);
                    }
                  }}
                  className="text-xs font-bold text-[#0d253d] mb-2 line-clamp-2 cursor-pointer hover:text-[#533afd]"
                  title="Click to update execution status"
                >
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
                        node.slack === 0 ? "text-[#ea2261]" : "text-[#533afd]"
                      }`}
                    >
                      {node.durationDays}d ({node.slack}d Float)
                    </span>
                  </div>
                </div>
              </div>

              {/* Dependency Arrow */}
              {index < sortedNodes.length - 1 && (
                <div className="flex items-center text-[#533afd] shrink-0" title="Sequence Predecessor -> Successor Dependency Arrow">
                  <div className="w-8 h-0.5 bg-[#533afd]" />
                  <div className="w-0 h-0 border-t-4 border-t-transparent border-b-4 border-b-transparent border-l-6 border-l-[#533afd]" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ADD NODE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#533afd]" /> Add Phase Node to PERT Network
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddNodeFromCpm} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0d253d] mb-1">Node Title</label>
                <input
                  type="text"
                  required
                  value={nodeTitle}
                  onChange={(e) => setNodeTitle(e.target.value)}
                  placeholder="e.g. Civil Erection or Sensor Mounting"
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

              <div className="pt-3 border-t border-[#e3e8ee] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingNode}
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  {addingNode ? "Adding..." : "Add Phase Node"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATE EXECUTION MODAL */}
      {selectedNode && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#533afd]" /> Update Stage Execution Status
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
              <div>
                <label className="block text-xs font-medium text-[#64748d] mb-1">
                  Execution Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
                >
                  <option value="IN_PROGRESS">IN_PROGRESS — Currently Under Execution</option>
                  <option value="COMPLETED">COMPLETED — Execution & Testing Completed</option>
                  <option value="PENDING">PENDING — Not Started</option>
                </select>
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
                  onClick={() => setSelectedNode(null)}
                  className="text-xs text-[#64748d] hover:underline px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="bg-[#533afd] text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-[#4434d4] transition-all"
                >
                  {updating ? "Updating..." : "Save Execution Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
