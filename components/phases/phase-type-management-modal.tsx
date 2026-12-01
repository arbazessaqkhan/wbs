"use client";

import { useState } from "react";
import { Select } from "@/components/ui/select";
import {
  X,
  Layers,
  Plus,
  Pencil,
  Trash2,
  Check,
  AlertTriangle,
  Loader2,
  ShieldCheck,
  FolderKanban,
} from "lucide-react";

export interface PhaseTypeItem {
  value: string;
  label: string;
  description: string;
  count: number;
  isDefault?: boolean;
}

interface PhaseTypeManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  phaseTypes: PhaseTypeItem[];
  currentSelectedValue?: string;
  onSelectPhaseType: (value: string) => void;
  onRefreshPhaseTypes: () => Promise<void>;
}

export function PhaseTypeManagementModal({
  isOpen,
  onClose,
  phaseTypes,
  currentSelectedValue,
  onSelectPhaseType,
  onRefreshPhaseTypes,
}: PhaseTypeManagementModalProps) {
  const [activeTab, setActiveTab] = useState<"catalog" | "create">("catalog");

  // Create state
  const [createName, setCreateName] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit state
  const [editingValue, setEditingValue] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  // Delete state
  const [deletingItem, setDeletingItem] = useState<PhaseTypeItem | null>(null);
  const [reassignTo, setReassignTo] = useState("CIVIL_WORKS");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Handle Create
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim()) return;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/phase-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          description: createDescription.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        await onRefreshPhaseTypes();
        onSelectPhaseType(data.value);
        setCreateName("");
        setCreateDescription("");
        setActiveTab("catalog");
      } else {
        setCreateError(data.error || "Failed to create phase work type");
      }
    } catch (err: any) {
      setCreateError(err.message || "Network error creating phase work type");
    } finally {
      setCreating(false);
    }
  };

  // Start Edit
  const startEdit = (item: PhaseTypeItem) => {
    setEditingValue(item.value);
    setEditLabel(item.label);
    setEditDescription(item.description || "");
    setUpdateError(null);
  };

  // Save Edit
  const handleSaveEdit = async () => {
    if (!editingValue || !editLabel.trim()) return;
    setUpdating(true);
    setUpdateError(null);
    try {
      const res = await fetch("/api/phase-types", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          value: editingValue,
          label: editLabel.trim(),
          description: editDescription.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        await onRefreshPhaseTypes();
        setEditingValue(null);
      } else {
        setUpdateError(data.error || "Failed to update phase work type");
      }
    } catch (err: any) {
      setUpdateError(err.message || "Network error updating phase work type");
    } finally {
      setUpdating(false);
    }
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const params = new URLSearchParams({
        value: deletingItem.value,
        reassignTo,
      });
      const res = await fetch(`/api/phase-types?${params.toString()}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        await onRefreshPhaseTypes();
        if (currentSelectedValue === deletingItem.value) {
          onSelectPhaseType(reassignTo);
        }
        setDeletingItem(null);
      } else {
        setDeleteError(data.error || "Failed to delete phase work type");
      }
    } catch (err: any) {
      setDeleteError(err.message || "Network error deleting phase work type");
    } finally {
      setDeleting(false);
    }
  };

  const defaultReassignOptions = phaseTypes.filter(
    (pt) => pt.value !== deletingItem?.value
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[#e3e8ee] flex items-center justify-between bg-[#f8fafc]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Manage Phase Work Types</h3>
              <p className="text-[11px] text-[#64748d]">
                Define, edit, and organize standardized phase categories for WBS scheduling
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div className="px-5 pt-3 border-b border-[#e3e8ee] flex items-center gap-4 bg-white shrink-0">
          <button
            onClick={() => setActiveTab("catalog")}
            className={`pb-2.5 text-xs font-bold transition-all relative ${
              activeTab === "catalog"
                ? "text-emerald-700 border-b-2 border-emerald-700"
                : "text-slate-500 hover:text-[#0d253d]"
            }`}
          >
            Phase Types Catalog ({phaseTypes.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("create");
              setEditingValue(null);
            }}
            className={`pb-2.5 text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === "create"
                ? "text-emerald-700 border-b-2 border-emerald-700"
                : "text-slate-500 hover:text-[#0d253d]"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Phase Type</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {activeTab === "catalog" && (
            <div className="space-y-3">
              {phaseTypes.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">
                  No phase types found. Click &quot;Create New Phase Type&quot; to add one.
                </div>
              ) : (
                phaseTypes.map((pt) => {
                  const isSelected = currentSelectedValue === pt.value;
                  const isEditing = editingValue === pt.value;

                  return (
                    <div
                      key={pt.value}
                      className={`p-3 rounded-xl border transition-all ${
                        isSelected
                          ? "bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-300"
                          : "bg-white border-[#e3e8ee] hover:border-slate-300"
                      }`}
                    >
                      {isEditing ? (
                        <div className="space-y-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Phase Type Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={editLabel}
                              onChange={(e) => setEditLabel(e.target.value)}
                              className="w-full bg-white border border-[#cbd5e1] rounded-lg px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-emerald-700"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Description
                            </label>
                            <input
                              type="text"
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              className="w-full bg-white border border-[#cbd5e1] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-emerald-700"
                            />
                          </div>

                          {updateError && (
                            <p className="text-[11px] text-rose-600 font-semibold">{updateError}</p>
                          )}

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingValue(null)}
                              disabled={updating}
                              className="px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              disabled={updating || !editLabel.trim()}
                              className="bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1 text-xs font-semibold rounded-lg flex items-center gap-1.5 disabled:opacity-50"
                            >
                              {updating && <Loader2 className="w-3 h-3 animate-spin" />}
                              Save Changes
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div
                            onClick={() => {
                              onSelectPhaseType(pt.value);
                              onClose();
                            }}
                            className="flex-1 cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-[#0d253d]">{pt.label}</span>
                              {pt.isDefault ? (
                                <span className="text-[10px] bg-slate-100 text-slate-600 font-semibold px-2 py-0.5 rounded-full border border-slate-200">
                                  System Default
                                </span>
                              ) : (
                                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full border border-emerald-200">
                                  Custom
                                </span>
                              )}
                              {isSelected && (
                                <span className="text-[10px] bg-emerald-700 text-white font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                  <Check className="w-2.5 h-2.5" /> Selected
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#64748d] mt-1">{pt.description}</p>
                            <div className="text-[10px] font-mono text-slate-500 mt-1 flex items-center gap-2">
                              <span>Code: <strong className="text-slate-700">{pt.value}</strong></span>
                              <span>•</span>
                              <span>Assigned to <strong className="text-emerald-700">{pt.count}</strong> phase(s)</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() => startEdit(pt)}
                              className="p-1.5 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                              title="Edit Phase Type"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {!pt.isDefault && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingItem(pt);
                                  setDeleteError(null);
                                }}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                title="Delete Phase Type"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "create" && (
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Phase Work Type Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="e.g. Environmental Clearance & Wildlife NOC"
                  className="w-full bg-[#f8fafc] border border-[#cbd5e1] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold focus:outline-none focus:border-emerald-700 focus:bg-white transition-all shadow-2xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Scope & Engineering Description
                </label>
                <textarea
                  rows={3}
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  placeholder="Describe the scope, statutory requirements, or typical activities in this phase work type..."
                  className="w-full bg-[#f8fafc] border border-[#cbd5e1] rounded-xl p-3 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700 focus:bg-white transition-all shadow-2xs"
                />
              </div>

              {createError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e3e8ee]">
                <button
                  type="button"
                  onClick={() => setActiveTab("catalog")}
                  className="px-4 py-2 border border-[#a8c3de] rounded-xl text-xs font-semibold hover:bg-[#f6f9fc]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !createName.trim()}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-xs flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save & Apply Phase Type</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Delete Confirmation Dialog */}
        {deletingItem && (
          <div className="p-4 bg-rose-50/90 border-t border-rose-200 space-y-3 animate-in fade-in duration-100">
            <div className="flex items-start gap-2.5 text-rose-900">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold">
                  Delete Phase Work Type &quot;{deletingItem.label}&quot;?
                </p>
                {deletingItem.count > 0 ? (
                  <p className="text-[11px] text-rose-700 mt-1">
                    There are currently <strong>{deletingItem.count} phase(s)</strong> assigned to this category.
                    Select a fallback phase type to automatically reassign them before deletion:
                  </p>
                ) : (
                  <p className="text-[11px] text-rose-700 mt-1">
                    This custom category is not currently assigned to any phases and will be permanently removed.
                  </p>
                )}
              </div>
            </div>

            {deletingItem.count > 0 && (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Reassign existing phases to:
                </label>
                <Select
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  className="w-full"
                  triggerClassName="w-full bg-white border border-[#a8c3de] rounded-lg px-3 py-1.5 text-xs font-semibold"
                  aria-label="Reassign existing phases to category"
                >
                  {defaultReassignOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} ({opt.value})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {deleteError && (
              <p className="text-[11px] text-rose-700 font-bold">{deleteError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                disabled={deleting}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                {deleting && <Loader2 className="w-3 h-3 animate-spin" />}
                Confirm Delete {deletingItem.count > 0 && `& Reassign (${deletingItem.count})`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
