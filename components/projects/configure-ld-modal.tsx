"use client";

import { useState, useEffect } from "react";
import {
  X,
  ShieldAlert,
  DollarSign,
  Layers,
  Loader2,
  Check,
  Building2,
} from "lucide-react";

interface ConfigureLdModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  phase: any;
  contractValue: number;
  onSuccess?: () => void;
}

export function ConfigureLdModal({
  isOpen,
  onClose,
  projectId,
  phase,
  contractValue,
  onSuccess,
}: ConfigureLdModalProps) {
  const [ldPercentage, setLdPercentage] = useState<string>("0.5");
  const [ldCalculationBasis, setLdCalculationBasis] = useState<"TOTAL_CONTRACT_VALUE" | "PHASE_VALUE" | "MILESTONE_VALUE">("TOTAL_CONTRACT_VALUE");
  const [phaseValue, setPhaseValue] = useState<string>("");
  const [milestoneAmounts, setMilestoneAmounts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<string>("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (phase) {
      setLdPercentage(phase.customLdPercentage ? String(phase.customLdPercentage) : "0.5");
      setLdCalculationBasis(phase.ldCalculationBasis || "TOTAL_CONTRACT_VALUE");

      const initialM: Record<string, string> = {};
      let mSum = 0;
      (phase.milestones || []).forEach((m: any) => {
        initialM[m.id] = m.amount ? String(m.amount) : "";
        if (m.amount) mSum += m.amount;
      });
      setMilestoneAmounts(initialM);

      const valStr = phase.phaseValue ? String(phase.phaseValue) : mSum > 0 ? String(mSum) : "";
      setPhaseValue(valStr);
    }
  }, [phase]);

  if (!isOpen || !phase) return null;

  const currentPhaseVal = parseFloat(phaseValue || "0") || 0;
  const phasePctOfContract = contractValue > 0 ? ((currentPhaseVal / contractValue) * 100).toFixed(1) : "0";

  const totalMilestonesSum = Object.values(milestoneAmounts).reduce((sum, val) => {
    return sum + (parseFloat(val || "0") || 0);
  }, 0);

  const effectivePhaseValue = currentPhaseVal > 0 ? currentPhaseVal : totalMilestonesSum;

  // Compute calculated weekly penalty preview
  const effectiveBase =
    (ldCalculationBasis === "PHASE_VALUE" || ldCalculationBasis === "MILESTONE_VALUE") && effectivePhaseValue > 0
      ? effectivePhaseValue
      : contractValue;

  const pctNum = parseFloat(ldPercentage || "0") || 0;
  const computedWeeklyPenalty = (effectiveBase * pctNum) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 1. Update Phase LD settings & Phase Value (auto-fill from sub-stages sum if phaseValue is 0)
      const finalPhaseValue = effectivePhaseValue > 0 ? effectivePhaseValue : null;

      const phaseRes = await fetch(`/api/projects/${projectId}/phases/${phase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customLdPercentage: parseFloat(ldPercentage) || 0,
          ldCalculationBasis,
          phaseValue: finalPhaseValue,
        }),
      });

      if (!phaseRes.ok) {
        const errData = await phaseRes.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to update phase LD configuration");
      }

      // 2. Update Sub-stage Milestone Payment allocations
      const milestonePromises = Object.entries(milestoneAmounts).map(([mId, amtStr]) => {
        const amt = parseFloat(amtStr);
        return fetch(`/api/projects/${projectId}/milestones/${mId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: !isNaN(amt) && amt > 0 ? amt : null,
          }),
        });
      });

      await Promise.all(milestonePromises);

      // 3. Log official DelayAnalytics record (if pctNum > 0 impose LD, else log 0% No LD)
      await fetch("/api/delay-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          phaseId: phase.id,
          actionType: pctNum > 0 ? "LD_IMPOSITION" : "JKSPDC_DELAY_EOT_WITHOUT_LD",
          applyLd: pctNum > 0,
          scope: "SPECIFIC_PHASE",
          ldPercentage: pctNum,
          ldAmount: 0,
          reason: reason.trim() || (pctNum > 0 ? `Configured LD ${pctNum}% / week on ${ldCalculationBasis}` : "LD policy configured to 0% (No LD Imposed)"),
          ldCalculationBasis,
          phaseValue: currentPhaseVal,
          requestedBy: "ADMIN",
        }),
      });

      alert("✅ Liquidated Damages (LD) Policy & Payment Allocations saved successfully!");
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl border border-[#e3e8ee] shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#e3e8ee] shrink-0 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 text-white flex items-center justify-center shadow-md shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">
                Configure Liquidated Damages (LD) & Payments
              </h3>
              <p className="text-[11px] text-[#64748d]">
                Phase #{phase.sequenceOrder}: <strong className="text-[#0d253d]">{phase.title}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3.5">
          <fieldset disabled={loading} className="space-y-3.5 border-0 p-0 m-0 min-w-0">
          {/* Section 1: LD Calculation Basis */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-[#0d253d] uppercase tracking-wider block">
              1. Select LD Calculation Basis
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLdCalculationBasis("TOTAL_CONTRACT_VALUE")}
                className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${ldCalculationBasis === "TOTAL_CONTRACT_VALUE"
                    ? "bg-rose-50 border-rose-500 ring-2 ring-rose-500/20 text-rose-950"
                    : "bg-slate-50 border-[#e3e8ee] hover:bg-white text-slate-700"
                  }`}
              >
                <div className="flex items-center justify-between">
                  <Building2 className="w-4 h-4 text-rose-600" />
                  {ldCalculationBasis === "TOTAL_CONTRACT_VALUE" && <Check className="w-4 h-4 text-rose-600" />}
                </div>
                <div className="mt-2">
                  <div className="text-xs font-bold">Total Contract Value</div>
                  <div className="text-[10px] text-slate-500 font-mono">₹{contractValue.toLocaleString("en-IN")}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setLdCalculationBasis("PHASE_VALUE")}
                className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${ldCalculationBasis === "PHASE_VALUE" || ldCalculationBasis === "MILESTONE_VALUE"
                    ? "bg-rose-50 border-rose-500 ring-2 ring-rose-500/20 text-rose-950"
                    : "bg-slate-50 border-[#e3e8ee] hover:bg-white text-slate-700"
                  }`}
              >
                <div className="flex items-center justify-between">
                  <Layers className="w-4 h-4 text-rose-600" />
                  {(ldCalculationBasis === "PHASE_VALUE" || ldCalculationBasis === "MILESTONE_VALUE") && (
                    <Check className="w-4 h-4 text-rose-600" />
                  )}
                </div>
                <div className="mt-2">
                  <div className="text-xs font-bold">Phase Milestone Allocation</div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {effectivePhaseValue > 0 ? `₹${effectivePhaseValue.toLocaleString("en-IN")}` : "Set Phase Value"}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Section 2: LD Percentage (%) Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-[#0d253d] uppercase tracking-wider block">
                2. Imposed LD Rate (% per week delay)
              </label>
              <div className="flex items-center gap-1">
                {[
                  { label: "0% (No LD)", val: "0" },
                  { label: "0.5%", val: "0.5" },
                  { label: "1.0%", val: "1.0" },
                  { label: "2.5%", val: "2.5" },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setLdPercentage(item.val)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all cursor-pointer ${ldPercentage === item.val
                        ? "bg-[#047857] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={ldPercentage}
                onChange={(e) => setLdPercentage(e.target.value)}
                placeholder="e.g. 0 or 0.5"
                className="w-full bg-[#f8fafc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-[#047857]"
              />
              <span className="absolute right-3 top-2 text-[11px] text-slate-400 font-mono font-bold">% / week</span>
            </div>
          </div>

          {/* Section 3: Financial Payment Allocations (Phase & Milestones) */}
          <div className="p-3 bg-slate-50 border border-[#e3e8ee] rounded-xl space-y-3">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-1.5">
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#0d253d] flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-[#047857]" />
                Payment & Cost Allocation (Contract Share)
              </h4>
              <span className="text-[10px] text-slate-500 font-mono">
                Total Contract: ₹{contractValue.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-700">Target Phase Allocation Value (₹):</span>
              <div className="relative w-40">
                <span className="absolute left-2.5 top-1.5 text-xs text-slate-400 font-mono">₹</span>
                <input
                  type="number"
                  value={phaseValue}
                  onChange={(e) => setPhaseValue(e.target.value)}
                  placeholder="Phase Value ₹"
                  className="w-full bg-white border border-[#a8c3de] rounded-lg pl-6 pr-2 py-1.5 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-[#047857]"
                />
              </div>
            </div>

            {phase.milestones && phase.milestones.length > 0 && (
              <div className="pt-2 border-t border-[#e3e8ee] space-y-2">
                <span className="text-[10px] font-extrabold uppercase text-[#64748d]">Sub-Stage Milestone Allocation:</span>
                <div className="space-y-1.5">
                  {phase.milestones.map((m: any) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700 truncate font-medium max-w-[200px]" title={m.title}>
                        {m.title}
                      </span>
                      <div className="relative w-32">
                        <span className="absolute left-2 top-1 text-[10px] text-slate-400 font-mono">₹</span>
                        <input
                          type="number"
                          value={milestoneAmounts[m.id] || ""}
                          onChange={(e) =>
                            setMilestoneAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          placeholder="Amount ₹"
                          className="w-full bg-slate-50 border border-slate-300 rounded-md pl-5 pr-2 py-1 text-xs text-[#0d253d] font-mono font-bold focus:outline-none focus:border-[#047857]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Section 4: Live Penalty Calculation Preview Banner */}
          <div className="p-3 bg-rose-50/80 border border-rose-200 rounded-xl flex items-center justify-between text-rose-950 font-mono text-xs">
            <div>
              <span className="font-bold block text-rose-900 text-[11px]">Per-Week Penalty Exposure:</span>
              <span className="text-[10px] text-rose-800">
                {pctNum > 0 ? `${pctNum}% / week on ${ldCalculationBasis} (₹${effectiveBase.toLocaleString("en-IN")})` : "No LD Imposed (0% Penalty)"}
              </span>
            </div>
            <div className="text-right">
              <span className="text-xs font-extrabold text-rose-700 block">
                {pctNum > 0 ? `₹${computedWeeklyPenalty.toLocaleString("en-IN")} / week` : "₹0 / week"}
              </span>
              <span className="text-[9px] text-rose-600">
                {pctNum > 0 ? "Auto-applies if delayed past end date" : "Phase marked without LD imposition"}
              </span>
            </div>
          </div>

          {/* Section 5: Reason / Order Reference */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#0d253d] uppercase tracking-wider block">
              3. Official Justification & Clause Reference
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={1.5}
              placeholder="e.g. As per Clause 4.2.1, LD rate configured for Phase execution delayed by contractor."
              className="w-full bg-[#f8fafc] border border-[#a8c3de] rounded-xl p-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-[#047857]"
            />
          </div>

          {/* Modal Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#e3e8ee] shrink-0">
            <button
              type="button"
              onClick={() => {
                setLdPercentage("0");
              }}
              className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-800 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer border border-slate-300"
              title="Set LD percentage to 0% (No LD Imposed)"
            >
              Turn Off LD (Set No LD)
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={onClose}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Save LD Policy & Payments</span>
                  </>
                )}
              </button>
            </div>
          </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
