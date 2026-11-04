"use client";

import { useState } from "react";
import { ShieldCheck, AlertTriangle, Plus, Building2, Calendar, Lock, CheckCircle2, RefreshCw, Loader2 } from "lucide-react";
import { ProjectDTO, BankGuaranteeDTO } from "@/types";
import { Select } from "@/components/ui/select";

interface BankGuaranteeLedgerProps {
  projects: ProjectDTO[];
  onRefresh: () => void;
}

export function BankGuaranteeLedger({ projects, onRefresh }: BankGuaranteeLedgerProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || "");
  const [bgNumber, setBgNumber] = useState("");
  const [type, setType] = useState("PERFORMANCE_BG");
  const [issuingBank, setIssuingBank] = useState("Jammu & Kashmir Bank");
  const [branchName, setBranchName] = useState("Residency Road, Srinagar");
  const [amount, setAmount] = useState<number | "">(500000);
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [expiryDate, setExpiryDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().split("T")[0];
  });
  const [submitting, setSubmitting] = useState(false);

  // Flatten all BGs across projects
  const allBgs: (BankGuaranteeDTO & { projectTitle?: string; projectCode?: string })[] = projects.flatMap((p) =>
    (p.bankGuarantees || []).map((bg) => ({
      ...bg,
      projectTitle: p.title,
      projectCode: p.code,
    }))
  );

  const totalSecurityCover = allBgs
    .filter((bg) => bg.status === "ACTIVE")
    .reduce((sum, bg) => sum + (bg.amount || 0), 0);

  const effectiveProjectId = selectedProjectId || projects[0]?.id || "";

  const handleSubmitBg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveProjectId) {
      alert("Please select a project.");
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch(`/api/projects/${effectiveProjectId}/bank-guarantees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bgNumber,
          type,
          issuingBank,
          branchName,
          amount: typeof amount === "number" ? amount : 0,
          issueDate,
          expiryDate,
          isVerified: true,
          status: "ACTIVE",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record Bank Guarantee");

      alert(`✅ Bank Guarantee ${bgNumber} recorded successfully! Security Amount: ₹${Number(amount).toLocaleString("en-IN")}`);
      setBgNumber("");
      setShowAddModal(false);
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const getDaysToExpiry = (expStr: Date | string) => {
    const exp = new Date(expStr);
    const today = new Date();
    const diffTime = exp.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6 font-sans">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e3e8ee] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-[#047857]/10 text-[#047857] text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border border-[#047857]/20">
              Contractual Security & BG Ledger
            </span>
            <span className="text-xs text-[#64748d]">Performance & Advance Bank Guarantees Monitoring</span>
          </div>
          <h2 className="text-base font-bold text-[#0d253d] mt-1 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#047857]" />
            Bank Guarantee (BG) & Security Cover Ledger
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 rounded-xl font-mono text-right">
            <span className="text-[9px] uppercase text-emerald-800 font-bold block">Total Valid BG Security</span>
            <span className="font-extrabold text-emerald-700 text-sm">₹{totalSecurityCover.toLocaleString("en-IN")}</span>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="bg-[#047857] hover:bg-[#065f46] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Register New BG
          </button>
        </div>
      </div>

      {/* BG Cards List */}
      {allBgs.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-xl border border-dashed border-[#a8c3de] space-y-2">
          <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto" />
          <p>No Bank Guarantees registered yet in the project security ledger.</p>
          <button
            onClick={() => setShowAddModal(true)}
            className="text-xs font-bold text-[#047857] hover:underline"
          >
            Click here to record a Performance BG or Mobilization Guarantee
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allBgs.map((bg, idx) => {
            const daysLeft = getDaysToExpiry(bg.expiryDate);
            const isExpiringSoon = daysLeft <= 30 && daysLeft > 0;
            const isExpired = daysLeft <= 0;

            return (
              <div
                key={`bg-card-${bg.id}-${idx}`}
                className={`p-4 rounded-xl border transition-all space-y-3 ${
                  isExpired
                    ? "bg-rose-50/60 border-rose-200"
                    : isExpiringSoon
                    ? "bg-amber-50/60 border-amber-200"
                    : "bg-white border-[#e3e8ee] hover:border-[#047857]"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-extrabold uppercase bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200 font-mono">
                        {bg.type.replace("_", " ")}
                      </span>
                      {isExpired ? (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded flex items-center gap-1 font-mono">
                          <AlertTriangle className="w-3 h-3" /> EXPIRED ({Math.abs(daysLeft)} days ago)
                        </span>
                      ) : isExpiringSoon ? (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded flex items-center gap-1 font-mono">
                          <AlertTriangle className="w-3 h-3" /> EXPIRES IN {daysLeft} DAYS
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded flex items-center gap-1 font-mono">
                          <CheckCircle2 className="w-3 h-3" /> ACTIVE ({daysLeft} days valid)
                        </span>
                      )}
                    </div>

                    <h3 className="text-xs font-bold text-[#0d253d] font-mono mt-1">
                      BG #{bg.bgNumber}
                    </h3>
                    <p className="text-[11px] text-[#64748d] font-mono">
                      Project: <strong>{bg.projectTitle}</strong> ({bg.projectCode})
                    </p>
                  </div>

                  <div className="text-right font-mono">
                    <span className="text-[9px] uppercase text-[#64748d] block font-bold">Guarantee Value</span>
                    <span className="font-extrabold text-[#0d253d] text-sm">₹{(bg.amount || 0).toLocaleString("en-IN")}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#e3e8ee]/80 grid grid-cols-2 gap-2 text-[11px] text-[#64748d] font-mono">
                  <div>
                    <span className="block text-[9px] uppercase font-bold text-slate-400">Issuing Bank:</span>
                    <strong className="text-slate-800">{bg.issuingBank}</strong> ({bg.branchName || "Main Branch"})
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase font-bold text-slate-400">Expiry Date:</span>
                    <strong className="text-slate-800">{new Date(bg.expiryDate).toLocaleDateString("en-IN")}</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add BG Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 font-sans animate-in fade-in duration-200">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
              <div>
                <span className="text-[10px] uppercase font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-mono">
                  Financial Security Portal
                </span>
                <h3 className="text-base font-bold text-[#0d253d] mt-1">
                  Register Bank Guarantee (PBG / ABG)
                </h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmitBg} className="text-xs text-[#0d253d]">
              <fieldset disabled={submitting} className="space-y-4 border-0 p-0 m-0 min-w-0">
              <div>
                <label className="block font-semibold mb-1">Select Project</label>
                <Select
                  value={effectiveProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-semibold"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} - {p.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">BG Reference Number *</label>
                  <input
                    type="text"
                    required
                    value={bgNumber}
                    onChange={(e) => setBgNumber(e.target.value)}
                    placeholder="e.g. BG-JKB-2026-881"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Guarantee Type</label>
                  <Select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full"
                    triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-mono"
                  >
                    <option value="PERFORMANCE_BG">Performance BG (PBG)</option>
                    <option value="ADVANCE_BG">Mobilization Advance BG</option>
                    <option value="EMD">Earnest Money Deposit (EMD)</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Issuing Bank *</label>
                  <input
                    type="text"
                    required
                    value={issuingBank}
                    onChange={(e) => setIssuingBank(e.target.value)}
                    placeholder="e.g. J&K Bank / SBI"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Branch Name</label>
                  <input
                    type="text"
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="e.g. Residency Road, Srinagar"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Guarantee Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value === "" ? "" : parseFloat(e.target.value))}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Issue Date</label>
                  <input
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Expiry Date *</label>
                  <input
                    type="date"
                    required
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 font-bold text-rose-700"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e3e8ee]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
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
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                  <span>{submitting ? "Saving BG..." : "Save Bank Guarantee"}</span>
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
