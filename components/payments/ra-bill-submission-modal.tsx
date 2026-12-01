"use client";

import { useState, useEffect } from "react";
import { X, FileText, IndianRupee, Send, Loader2, Layers, AlertTriangle, CheckCircle2, ShieldAlert, Package, Calendar } from "lucide-react";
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
  const [billType, setBillType] = useState<string>("RA_BILL");
  const [submittingParty, setSubmittingParty] = useState<string>("CONTRACTOR");
  const [submissionChannel, setSubmissionChannel] = useState<string>("PORTAL");
  const [raBillNumber, setRaBillNumber] = useState("RA-BILL-01");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [billingPeriodStart, setBillingPeriodStart] = useState("");
  const [billingPeriodEnd, setBillingPeriodEnd] = useState("");
  const [claimPurpose, setClaimPurpose] = useState("");
  const [deliverableReference, setDeliverableReference] = useState("");
  const [grossAmount, setGrossAmount] = useState<number | "">(100000);
  const [gstRate, setGstRate] = useState<number>(18);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Reconciliation state for Civil RA
  const [reconData, setReconData] = useState<any>(null);
  const [loadingRecon, setLoadingRecon] = useState(false);
  const [itemAllocations, setItemAllocations] = useState<{ [scopeItemId: string]: number }>({});

  // Final Bill pre-flight reconciliation state
  const [finalReconData, setFinalReconData] = useState<any>(null);
  const [loadingFinalRecon, setLoadingFinalRecon] = useState(false);

  // Load civil MB reconciliation
  useEffect(() => {
    if (!isOpen || !selectedProjectId || billType !== "RA_BILL") return;
    let isMounted = true;
    setLoadingRecon(true);
    fetch(`/api/projects/${selectedProjectId}/payments/reconciliation`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted) {
          setReconData(data);
          setItemAllocations({});
          setLoadingRecon(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoadingRecon(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isOpen, selectedProjectId, billType]);

  // Load Final Bill pre-flight reconciliation
  useEffect(() => {
    if (!isOpen || !selectedProjectId || billType !== "FINAL_BILL") return;
    let isMounted = true;
    setLoadingFinalRecon(true);
    fetch(`/api/projects/${selectedProjectId}/payments/final-reconciliation`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted) {
          setFinalReconData(data);
          setLoadingFinalRecon(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoadingFinalRecon(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isOpen, selectedProjectId, billType]);

  const handleQtyChange = (scopeItemId: string, qty: number, rate: number) => {
    const updated = { ...itemAllocations, [scopeItemId]: qty };
    setItemAllocations(updated);

    if (reconData?.items) {
      const sum = reconData.items.reduce((total: number, item: any) => {
        const itemQty = updated[item.scopeItemId] || 0;
        return total + itemQty * (item.acceptedRate || 0);
      }, 0);
      setGrossAmount(Math.round(sum * 100) / 100);
    }
  };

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
    if (!invoiceNumber.trim()) {
      alert("Invoice Number is mandatory.");
      return;
    }
    setSubmitting(true);

    try {
      const selectedMilestone = availableMilestones.find((m) => m.id === selectedMilestoneId);
      const title = selectedMilestone
        ? `${raBillNumber}: ${selectedMilestone.title}`
        : `${raBillNumber}: ${billType.replace(/_/g, " ")}`;

      const activeAllocations = Object.entries(itemAllocations)
        .filter(([_, qty]) => typeof qty === "number" && qty > 0)
        .map(([scopeItemId, requestedQuantity]) => ({
          scopeItemId,
          requestedQuantity,
        }));

      const payload: any = {
        billType,
        submittingParty,
        submissionChannel,
        raBillNumber,
        invoiceNumber,
        invoiceDate,
        billingPeriodStart: billingPeriodStart || null,
        billingPeriodEnd: billingPeriodEnd || null,
        claimPurpose: claimPurpose || undefined,
        deliverableReference: deliverableReference || undefined,
        milestoneId: selectedMilestoneId || null,
        title,
        grossAmount: numGross,
        gstRate,
        gstAmount: computedGst,
        amount: totalClaim,
        status: "SUBMITTED",
        remarks,
        isFinalBill: billType === "FINAL_BILL",
      };

      if (billType === "RA_BILL" && activeAllocations.length > 0) {
        payload.allocations = activeAllocations;
      }

      const res = await fetch(`/api/projects/${selectedProjectId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit Bill");

      alert(`✅ ${raBillNumber} (${billType}) submitted successfully! Claim Total: ₹${totalClaim.toLocaleString("en-IN")}`);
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
      <div className="bg-white border border-[#e3e8ee] rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 sticky top-0 bg-white z-10">
          <div>
            <span className="text-[10px] uppercase font-bold text-[#0077b6] bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-200/80 font-mono">
              B4.2 Bill Management & Submission
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-1 flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#0077b6]" />
              Submit Contractor Bill & Tax Invoice
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="text-xs text-[#0d253d]">
          <fieldset disabled={submitting} className="space-y-4 border-0 p-0 m-0 min-w-0">
            {/* Project & Bill Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">
                  Select Project / Contract Package <span className="text-rose-500">*</span>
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

              <div>
                <label className="block font-semibold mb-1">
                  Bill Category / Type <span className="text-rose-500">*</span>
                </label>
                <Select
                  value={billType}
                  onChange={(e) => setBillType(e.target.value)}
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <option value="RA_BILL">RA Bill (Civil Quantity-Based / MB Verified)</option>
                  <option value="ADVANCE_PAYMENT">Advance Payment Claim (Mobilisation / Equipment)</option>
                  <option value="SUPPLY_EQUIPMENT">Supply & Equipment Delivery (E&M / SITC / FAT / SAT)</option>
                  <option value="MILESTONE_BILL">Milestone-Based Bill (Contract Terms)</option>
                  <option value="CONSULTANCY_SERVICES">IT & Consultancy Deliverable Bill</option>
                  <option value="SERVICE_AMC">Service / AMC Billing (Logs / SLA)</option>
                  <option value="FINAL_BILL">Final Bill (Comprehensive Reconciliation)</option>
                </Select>
              </div>
            </div>

            {/* Submitting Party & Channel */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Submitting Party</label>
                <Select
                  value={submittingParty}
                  onChange={(e) => setSubmittingParty(e.target.value)}
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-medium"
                >
                  <option value="CONTRACTOR">Contractor / Agency</option>
                  <option value="FIELD_OFFICE">Field Engineering Office (Entry on Behalf)</option>
                </Select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Submission Channel</label>
                <Select
                  value={submissionChannel}
                  onChange={(e) => setSubmissionChannel(e.target.value)}
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-medium"
                >
                  <option value="PORTAL">Contractor Self-Service Portal</option>
                  <option value="PHYSICAL_DAK">Physical Dak / Inward Receipt</option>
                  <option value="EMAIL">Official Email Submission</option>
                  <option value="CAMP_OFFICE">Site / Camp Office Delivery</option>
                </Select>
              </div>
            </div>

            {/* Bill Identifiers & Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">
                  Bill Ref / Serial No. <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={raBillNumber}
                  onChange={(e) => setRaBillNumber(e.target.value)}
                  placeholder="e.g. RA-04 or SB-02"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#0077b6]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">
                  Contractor Invoice No. <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="e.g. INV/2026/042"
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#0077b6]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">
                  Invoice Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#0077b6]"
                />
              </div>
            </div>

            {/* Billing Period */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Billing Period Start</label>
                <input
                  type="date"
                  value={billingPeriodStart}
                  onChange={(e) => setBillingPeriodStart(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0077b6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Billing Period End</label>
                <input
                  type="date"
                  value={billingPeriodEnd}
                  onChange={(e) => setBillingPeriodEnd(e.target.value)}
                  className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0077b6]"
                />
              </div>
            </div>

            {/* Non-civil Deliverable / Purpose */}
            {billType !== "RA_BILL" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Deliverable / Inspection Ref (MICC/FAT/SAT)</label>
                  <input
                    type="text"
                    value={deliverableReference}
                    onChange={(e) => setDeliverableReference(e.target.value)}
                    placeholder="e.g. MICC-JKSPDC-042, FAT Report #9"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0077b6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Claim Purpose / Description</label>
                  <input
                    type="text"
                    value={claimPurpose}
                    onChange={(e) => setClaimPurpose(e.target.value)}
                    placeholder="e.g. 70% Supply of Penstock Steel Plates"
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0077b6]"
                  />
                </div>
              </div>
            )}

            {/* Civil MB Reconciliation Section */}
            {billType === "RA_BILL" && (
              loadingRecon ? (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0077b6]" />
                  <span>Checking verified Measurement Book records and cumulative billed quantities...</span>
                </div>
              ) : reconData?.items && reconData.items.length > 0 ? (
                <div className="p-4 bg-sky-50/50 border border-sky-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-[#0077b6]" />
                        Verified Measurement Allocations (B4 Safeguard)
                      </h4>
                      <p className="text-[11px] text-slate-600">
                        Allocate quantities from verified site measurements. Remaining balances are guarded against double-billing.
                      </p>
                    </div>
                    <span className="text-[10px] bg-sky-100 text-[#0077b6] px-2 py-0.5 rounded-full font-bold">
                      {reconData.items.length} Scope Items
                    </span>
                  </div>

                  <div className="overflow-x-auto max-h-48 border border-sky-100 rounded-lg bg-white">
                    <table className="w-full text-[11px] text-left">
                      <thead className="bg-sky-50/70 border-b border-sky-100 text-slate-700 sticky top-0">
                        <tr>
                          <th className="py-1.5 px-2 font-semibold">Scope Item</th>
                          <th className="py-1.5 px-2 font-semibold text-right">Scope Qty</th>
                          <th className="py-1.5 px-2 font-semibold text-right">MB Verified</th>
                          <th className="py-1.5 px-2 font-semibold text-right">Prev Billed</th>
                          <th className="py-1.5 px-2 font-semibold text-right text-[#0077b6]">Eligible Rem.</th>
                          <th className="py-1.5 px-2 font-semibold text-right">Rate (₹)</th>
                          <th className="py-1.5 px-2 font-semibold text-right w-24">Claim Qty</th>
                          <th className="py-1.5 px-2 font-semibold text-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reconData.items.map((item: any) => {
                          const claimedQty = itemAllocations[item.scopeItemId] || 0;
                          const lineAmt = claimedQty * (item.acceptedRate || 0);
                          const isOver = claimedQty > item.eligibleRemainingQty;
                          return (
                            <tr key={item.scopeItemId} className="hover:bg-slate-50">
                              <td className="py-1.5 px-2 font-medium text-slate-900">
                                <div>{item.description}</div>
                                <div className="text-[9px] text-slate-400 font-mono">{item.itemCode || item.unit}</div>
                              </td>
                              <td className="py-1.5 px-2 text-right">{item.scopeQuantity}</td>
                              <td className="py-1.5 px-2 text-right font-medium text-slate-700">{item.verifiedMbQuantity}</td>
                              <td className="py-1.5 px-2 text-right text-slate-500">{item.cumulativeBilledQty}</td>
                              <td className="py-1.5 px-2 text-right font-bold text-[#0077b6]">{item.eligibleRemainingQty}</td>
                              <td className="py-1.5 px-2 text-right">₹{item.acceptedRate}</td>
                              <td className="py-1.5 px-2 text-right">
                                <input
                                  type="number"
                                  min="0"
                                  max={item.eligibleRemainingQty}
                                  step="any"
                                  value={itemAllocations[item.scopeItemId] ?? ""}
                                  placeholder="0"
                                  onChange={(e) => handleQtyChange(item.scopeItemId, parseFloat(e.target.value) || 0, item.acceptedRate)}
                                  className={`w-20 px-1.5 py-0.5 border rounded text-right text-[11px] font-bold ${
                                    isOver ? "border-rose-500 bg-rose-50 text-rose-700" : "border-slate-300 bg-white"
                                  }`}
                                />
                              </td>
                              <td className="py-1.5 px-2 text-right font-bold text-slate-900">
                                ₹{lineAmt.toLocaleString("en-IN")}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null
            )}

            {/* Final Bill Reconciliation Pre-flight */}
            {billType === "FINAL_BILL" && (
              loadingFinalRecon ? (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0077b6]" />
                  <span>Computing Final Bill pre-flight reconciliation across all past RA bills...</span>
                </div>
              ) : finalReconData ? (
                <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2 text-xs">
                  <h4 className="font-bold text-amber-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-amber-700" />
                    Final Bill Pre-Flight Contract Reconciliation
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Total Past RA Gross</span>
                      <span className="font-bold text-slate-900">₹{(finalReconData.totalPastGross || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Total Past Disbursed</span>
                      <span className="font-bold text-emerald-700">₹{(finalReconData.totalPastDisbursed || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Retention Accumulated</span>
                      <span className="font-bold text-amber-700">₹{(finalReconData.cumulativeRetention || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Open Pending Bills</span>
                      <span className="font-bold text-slate-900">{finalReconData.openBillsCount || 0}</span>
                    </div>
                  </div>
                  {finalReconData.canSubmitFinal ? (
                    <div className="text-[11px] text-emerald-700 flex items-center gap-1 font-semibold mt-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> All past bills are settled. Eligible to submit Final Bill.
                    </div>
                  ) : (
                    <div className="text-[11px] text-rose-700 flex items-center gap-1 font-semibold mt-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Warning: {finalReconData.reason || "Some previous bills are still pending disbursement."}
                    </div>
                  )}
                </div>
              ) : null
            )}

            {/* Amounts & Taxes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">
                  Gross Claim Amount (₹) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={grossAmount}
                    onChange={(e) => setGrossAmount(e.target.value === "" ? "" : Number(e.target.value))}
                    className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0077b6]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">GST Rate (%)</label>
                <Select
                  value={gstRate.toString()}
                  onChange={(e) => setGstRate(Number(e.target.value))}
                  className="w-full"
                  triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <option value="18">18% (Standard Works Contract)</option>
                  <option value="12">12% (Concessional Govt Works)</option>
                  <option value="5">5% (Special Supply)</option>
                  <option value="0">0% (Exempted)</option>
                </Select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Total Claim Inc. GST (₹)</label>
                <div className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs font-extrabold text-[#0077b6] flex items-center justify-between">
                  <span>₹{totalClaim.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  <span className="text-[10px] text-slate-500 font-normal">(GST: ₹{computedGst.toLocaleString("en-IN")})</span>
                </div>
              </div>
            </div>

            {/* Remarks */}
            <div>
              <label className="block font-semibold mb-1">Remarks / Submission Notes</label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter any additional context, billing notes, or invoice particulars..."
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#0077b6] resize-none h-16"
              />
            </div>

            {/* Footer Buttons */}
            <div className="border-t border-slate-100 pt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || numGross <= 0}
                className="px-5 py-2 bg-[#0077b6] hover:bg-[#005f92] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-[#0077b6]/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting Bill...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Submit Bill
                  </>
                )}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
