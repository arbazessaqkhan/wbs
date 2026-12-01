"use client";

import React, { useEffect, useRef } from "react";
import { AlertTriangle, Info, Trash2, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  recordIdentifier?: string;
  affectedItemName?: string;
  consequences?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "default";
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  recordIdentifier,
  affectedItemName,
  consequences = [],
  confirmLabel = "Confirm Action",
  cancelLabel = "Cancel",
  variant = "warning",
  isLoading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const triggerElementRef = useRef<HTMLElement | null>(null);

  // Capture trigger element and restore focus on close
  useEffect(() => {
    if (isOpen) {
      triggerElementRef.current = document.activeElement as HTMLElement;
      // Focus cancel button by default for safety on destructive actions
      setTimeout(() => {
        cancelBtnRef.current?.focus();
      }, 50);
    } else {
      triggerElementRef.current?.focus();
    }
  }, [isOpen]);

  // Handle Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoading) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const isDanger = variant === "danger";
  const isWarning = variant === "warning";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150 flex flex-col">
        {/* Header with Title and Close X Button */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                isDanger && "bg-rose-50 text-rose-600 border border-rose-200",
                isWarning && "bg-amber-50 text-amber-600 border border-amber-200",
                !isDanger && !isWarning && "bg-sky-50 text-[#0077b6] border border-sky-200"
              )}
            >
              {isDanger && <Trash2 className="w-4 h-4" />}
              {isWarning && <AlertTriangle className="w-4 h-4" />}
              {!isDanger && !isWarning && <Info className="w-4 h-4" />}
            </div>
            <div>
              <h3 id="confirm-dialog-title" className="text-sm font-bold text-[#0d253d]">
                {title}
              </h3>
              {recordIdentifier && (
                <span className="text-[10px] font-mono text-slate-500">{recordIdentifier}</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Close dialog"
            title="Close dialog"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="space-y-3 text-xs text-slate-600">
          <p id="confirm-dialog-desc" className="leading-relaxed">
            {description}
          </p>

          {affectedItemName && (
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700">
              <span className="text-[10px] text-slate-400 uppercase font-bold block mb-0.5">
                Target Record
              </span>
              <span className="font-semibold text-slate-900">{affectedItemName}</span>
            </div>
          )}

          {consequences.length > 0 && (
            <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-1">
              <span className="text-[10px] uppercase font-bold text-amber-900 block">
                Impact & Audit Policy
              </span>
              <ul className="list-disc list-inside space-y-0.5 text-[11px] text-amber-800">
                {consequences.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={cn(
              "px-5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50",
              isDanger && "bg-rose-600 hover:bg-rose-700 focus:ring-2 focus:ring-rose-500/20",
              isWarning && "bg-amber-600 hover:bg-amber-700 focus:ring-2 focus:ring-amber-500/20",
              !isDanger && !isWarning && "bg-[#0077b6] hover:bg-[#005f92] focus:ring-2 focus:ring-[#0077b6]/20"
            )}
          >
            {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

