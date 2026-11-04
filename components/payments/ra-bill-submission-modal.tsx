"use client";

import { useState } from "react";
import { X, FileText, IndianRupee, Calculator, Send, Loader2 } from "lucide-react";
import { ProjectDTO } from "@/types";
import { Select } from "@/components/ui/select";

interface RABillSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectDTO[];
  onSuccess: () => void;
}

export function RABillSubmissionModal({
  isOpen,
  onClose,
  projects,
  onSuccess,
}: RABillSubmissionModalProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || "");
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>("");
  const [raBillNumber, setRaBillNumber] = useState("RA-BILL-01");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [grossAmount, setGrossAmount] = useState<number | "">(100000);
  const [gstRate, setGstRate] = useState<number>(18);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const currentProject = projects.find((p) => p.id === selectedProjectId);
  const availableMilestones = (currentProject?.phases || []).flatMap((ph) =>
    (ph.milestones || []).map((m) => ({ ...m, phaseTitle: ph.title }))
  );

  const numGross = typeof grossAmount === "number" ? grossAmount : 0;
  const computedGst = (numGross * gstRate) / 100;
  const totalClaim = numGross + computedGst;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) {
      alert("Please select a project.");
      return;
    }
    setSubmitting(true);

    try {
      const selectedMilestone = availableMilestones.find((m) => m.id === selectedMilestoneId);
      const title = selectedMilestone
        ? `${raBillNumber}: ${selectedMilestone.title}`
        : `${raBillNumber}: General Contractor RA Claim`;

      const res = await fetch(`/api/projects/${selectedProjectId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raBillNumber,
          invoiceNumber,
          invoiceDate,
          milestoneId: selectedMilestoneId || null,
          title,
          grossAmount: numGross,
          gstRate,
          gstAmount: computedGst,
          amount: totalClaim,
          status: "PENDING_SCRUTINY",
          remarks,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit RA Bill");

      alert(`✅ ${raBillNumber} submitted successfully! Claim Total: ₹${totalClaim.toLocaleString("en-IN")}`);
      onSuccess();
      onClose();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 font-sans animate-in fade-in duration-200">
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <span className="text-[10px] uppercase font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-mono">
              Contractor Billing Portal
            </span>
            <h3 className="text-base font-bold text-[#0d253d] mt-1 flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-700" />
              Submit Running Account (RA) Bill & Tax Invoice
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="text-xs text-[#0d253d]">
          <fieldset disabled={submitting} className="space-y-4 border-0 p-0 m-0 min-w-0">
          {/* Project Selector */}
          <div>
            <label className="block font-semibold mb-1">
              Select Project <span className="text-rose-500">*</span>
            </label>
            <Select
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value);
                setSelectedMilestoneId("");
              }}
              className="w-full"
              triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} - {p.title}
                </option>
              ))}
            </Select>
          </div>

          {/* Milestone Selector */}
          <div>
            <label className="block font-semibold mb-1">Trigger Milestone (Optional)</label>
            <Select
              value={selectedMilestoneId}
              onChange={(e) => {
                const mId = e.target.value;
                setSelectedMilestoneId(mId);
                const found = availableMilestones.find((m) => m.id === mId);
                if (found && (found as any).amount) {
                  setGrossAmount((found as any).amount);
                }
              }}
              placeholder="-- Direct RA Claim / Unassigned Milestone --"
              className="w-full"
              triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs"
            >
              <option value="">-- Direct RA Claim / Unassigned Milestone --</option>
              {availableMilestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.phaseTitle}) - {m.verifiedBySiteEng ? "✓ Verified on Site" : "⏳ Pending Site Verification"}
                </option>
              ))}
            </Select>
          </div>

          {/* RA Bill & Invoice Numbers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">
                RA Bill No. <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={raBillNumber}
                onChange={(e) => setRaBillNumber(e.target.value)}
                placeholder="e.g. RA-BILL-01"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Contractor Tax Invoice No.</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="e.g. INV-2026-042"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Invoice Date</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2"
              />
            </div>
          </div>

          {/* Gross Amount & GST */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border border-[#e3e8ee] rounded-xl">
            <div>
              <label className="block font-semibold mb-1">
                Gross Claim Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={grossAmount}
                onChange={(e) => setGrossAmount(e.target.value === "" ? "" : parseFloat(e.target.value))}
                placeholder="e.g. 250000"
                className="w-full bg-white border border-[#a8c3de] rounded-xl px-3 py-2 font-mono font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">GST Rate (%)</label>
              <Select
                value={String(gstRate)}
                onChange={(e) => setGstRate(parseFloat(e.target.value))}
                className="w-full"
                triggerClassName="bg-white border border-[#a8c3de] rounded-xl px-3 py-2 font-mono font-bold"
              >
                <option value="18">18% Standard GST</option>
                <option value="12">12% Works Contract</option>
                <option value="5">5% Special Rate</option>
                <option value="0">0% Exempted</option>
              </Select>
            </div>
          </div>

          {/* Tax Calculation Live Preview */}
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1.5 font-mono">
            <div className="flex justify-between text-[#64748d]">
              <span>Base Claim Amount:</span>
              <span>₹{numGross.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between text-[#64748d]">
              <span>GST Amount ({gstRate}%):</span>
              <span>+ ₹{computedGst.toLocaleString("en-IN")}</span>
            </div>
            <div className="pt-1.5 border-t border-emerald-200 flex justify-between font-extrabold text-emerald-800 text-sm">
              <span>Total Invoice Claim:</span>
              <span>₹{totalClaim.toLocaleString("en-IN")}</span>
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Submission Notes / Documentation Remarks</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Tax invoice attached along with signed MB record and Site Engineer approval."
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e3e8ee]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#047857] hover:bg-[#065f46] text-white px-5 py-2 rounded-xl font-semibold transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Send className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{submitting ? "Submitting Claim..." : "Submit RA Bill for Scrutiny"}</span>
            </button>
          </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
