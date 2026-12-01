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
  Building2,
} from "lucide-react";

export interface WorkTypeItem {
  value: string;
  label: string;
  description: string;
  count: number;
  isDefault?: boolean;
}

interface WorkTypeManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  workTypes: WorkTypeItem[];
  currentSelectedValue?: string;
  onSelectWorkType: (value: string) => void;
  onRefreshWorkTypes: () => Promise<void>;
}

export function WorkTypeManagementModal({
  isOpen,
  onClose,
  workTypes,
  currentSelectedValue,
  onSelectWorkType,
  onRefreshWorkTypes,
}: WorkTypeManagementModalProps) {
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
  const [deletingItem, setDeletingItem] = useState<WorkTypeItem | null>(null);
  const [reassignTo, setReassignTo] = useState("CAPITAL_WORKS");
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
      const res = await fetch("/api/work-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          description: createDescription.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        await onRefreshWorkTypes();
        onSelectWorkType(data.value);
        setCreateName("");
        setCreateDescription("");
        setActiveTab("catalog");
      } else {
        setCreateError(data.error || "Failed to create work type");
      }
    } catch (err: any) {
      setCreateError(err.message || "Network error creating work type");
    } finally {
      setCreating(false);
    }
  };

  // Start Edit
  const startEdit = (item: WorkTypeItem) => {
    setEditingValue(item.value);
    setEditLabel(item.label);
    setEditDescription(item.description || "");
    setUpdateError(null);
  };

  // Handle Save Edit
  const handleSaveEdit = async () => {
    if (!editingValue || !editLabel.trim()) return;
    setUpdating(true);
    setUpdateError(null);
    try {
      const res = await fetch("/api/work-types", {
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
        await onRefreshWorkTypes();
        setEditingValue(null);
      } else {
        setUpdateError(data.error || "Failed to update work type");
      }
    } catch (err: any) {
      setUpdateError(err.message || "Network error updating work type");
    } finally {
      setUpdating(false);
    }
  };

  // Handle Delete
  const handleDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/work-types", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          value: deletingItem.value,
          reassignTo: deletingItem.count > 0 ? reassignTo : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        await onRefreshWorkTypes();
        if (currentSelectedValue === deletingItem.value) {
          onSelectWorkType(reassignTo || "CAPITAL_WORKS");
        }
        setDeletingItem(null);
      } else {
        setDeleteError(data.error || "Failed to delete work type");
      }
    } catch (err: any) {
      setDeleteError(err.message || "Network error deleting work type");
    } finally {
      setDeleting(false);
    }
  };

  const availableReassignOptions = workTypes.filter(
    (w) => w.value !== deletingItem?.value
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#e3e8ee] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#e3e8ee] bg-[#f8fafc] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-700">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0d253d]">
                Project Work Types & Categories
              </h2>
              <p className="text-[11px] text-[#64748d]">
                Configure engineering work classifications, add custom types, or edit/delete existing categories.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#64748d] hover:text-[#0d253d] p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Top Tabs */}
        <div className="flex items-center border-b border-[#e3e8ee] px-5 bg-white shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab("catalog");
              setEditingValue(null);
              setDeletingItem(null);
            }}
            className={`py-3 px-3 text-xs font-semibold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === "catalog"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-[#64748d] hover:text-[#0d253d]"
            }`}
          >
            <span>All Work Types ({workTypes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("create");
              setEditingValue(null);
              setDeletingItem(null);
            }}
            className={`py-3 px-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "create"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-[#64748d] hover:text-[#0d253d]"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Category</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* TAB 1: CATALOG LISTING */}
          {activeTab === "catalog" && (
            <div className="space-y-3">
              {updateError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{updateError}</span>
                </div>
              )}

              {/* Delete Safeguard Confirmation Box */}
              {deletingItem && (
                <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-bold text-rose-950">
                        Confirm Deletion of Work Type: &ldquo;{deletingItem.label}&rdquo;
                      </h4>
                      <p className="text-[11px] text-rose-800 mt-0.5">
                        {deletingItem.count > 0 ? (
                          <>
                            <strong>{deletingItem.count} project(s)</strong> are currently categorized under this work type.
                            Please select a fallback category below to automatically reassign them before deletion.
                          </>
                        ) : (
                          "No projects are currently using this work type. It is safe to permanently remove."
                        )}
                      </p>
                    </div>
                  </div>

                  {deletingItem.count > 0 && (
                    <div className="pt-2 border-t border-rose-200">
                      <label className="block text-[11px] font-semibold text-rose-950 mb-1">
                        Reassign {deletingItem.count} Linked Project(s) To:
                      </label>
                      <Select
                        value={reassignTo}
                        onChange={(e) => setReassignTo(e.target.value)}
                        className="w-full"
                        triggerClassName="w-full bg-white border border-rose-300 rounded-lg p-2 text-xs font-medium text-[#0d253d] focus:outline-none focus:border-rose-600"
                        aria-label="Reassign linked projects category"
                      >
                        {availableReassignOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}

                  {deleteError && (
                    <p className="text-rose-700 text-[11px] font-medium">{deleteError}</p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setDeletingItem(null)}
                      className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-white text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold flex items-center gap-1.5 text-xs shadow-xs cursor-pointer"
                    >
                      {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Confirm Permanent Delete
                    </button>
                  </div>
                </div>
              )}

              {/* List of work types */}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                {workTypes.map((wt) => {
                  const isEditing = editingValue === wt.value;
                  const isSelected = currentSelectedValue === wt.value;

                  return (
                    <div
                      key={wt.value}
                      className={`p-4 transition-colors ${
                        isSelected ? "bg-emerald-50/40" : "hover:bg-slate-50/60"
                      }`}
                    >
                      {isEditing ? (
                        /* INLINE EDIT FORM */
                        <div className="space-y-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#0d253d] mb-1">
                              Display Label / Name:
                            </label>
                            <input
                              type="text"
                              value={editLabel}
                              onChange={(e) => setEditLabel(e.target.value)}
                              className="w-full bg-[#f8fafc] border border-emerald-400 focus:border-emerald-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#0d253d] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-[#0d253d] mb-1">
                              Description / Guidelines:
                            </label>
                            <textarea
                              rows={2}
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              className="w-full bg-[#f8fafc] border border-slate-300 rounded-lg p-2 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
                            />
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              disabled={updating}
                              onClick={() => setEditingValue(null)}
                              className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-white text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={updating || !editLabel.trim()}
                              onClick={handleSaveEdit}
                              className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold flex items-center gap-1.5 text-xs cursor-pointer"
                            >
                              {updating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              Save Changes
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* REGULAR DISPLAY ROW */
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-[#0d253d] text-xs">
                                {wt.label}
                              </span>
                              {wt.isDefault ? (
                                <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                  <ShieldCheck className="w-3 h-3 text-emerald-600" /> Default Category
                                </span>
                              ) : (
                                <span className="bg-purple-50 text-purple-800 border border-purple-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                  Custom Category
                                </span>
                              )}
                              {wt.count > 0 ? (
                                <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                                  {wt.count} project(s) assigned
                                </span>
                              ) : (
                                <span className="bg-slate-100 text-slate-600 text-[10px] font-medium px-2 py-0.5 rounded-full">
                                  0 projects
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#64748d]">
                              {wt.description || "Project execution scope & technical work classification"}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                            {/* Select / Active Button */}
                            <button
                              type="button"
                              onClick={() => {
                                onSelectWorkType(wt.value);
                                onClose();
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-emerald-700 text-white font-bold"
                                  : "bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                              }`}
                            >
                              {isSelected ? "Selected" : "Use in Project"}
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => startEdit(wt)}
                              title="Edit work type label & description"
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Button */}
                            {wt.isDefault ? (
                              <button
                                type="button"
                                disabled
                                title="Default system categories are protected and cannot be deleted"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-300 cursor-not-allowed"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingItem(wt);
                                  setReassignTo("CAPITAL_WORKS");
                                  setDeleteError(null);
                                }}
                                title="Delete this custom work type"
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: CREATE NEW WORK TYPE */}
          {activeTab === "create" && (
            <form onSubmit={handleCreate} className="space-y-4">
              {createError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#0d253d] mb-1.5">
                  Work Type Name / Classification <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={creating}
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="e.g. Solar & Renewable EPC, Dam Rehabilitation, Turbine Overhaul"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700 font-medium"
                />
                <p className="text-[10px] text-[#64748d] mt-1">
                  This work type will be added to the project catalog and available across all project forms.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-[#0d253d] mb-1.5">
                  Description & Scope Guidelines (Optional)
                </label>
                <textarea
                  rows={3}
                  disabled={creating}
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  placeholder="Brief description of the work scope, typical deliverables, and contracting model..."
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-[#0d253d] focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e3e8ee]">
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => setActiveTab("catalog")}
                  className="px-4 py-2 border border-[#a8c3de] rounded-xl font-semibold hover:bg-[#f6f9fc] cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !createName.trim()}
                  className="bg-emerald-700 text-white px-5 py-2 rounded-xl font-semibold hover:bg-emerald-800 flex items-center gap-2 cursor-pointer disabled:opacity-60 text-xs shadow-xs"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{creating ? "Creating..." : "Create Work Type"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
