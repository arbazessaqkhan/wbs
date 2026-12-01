"use client";

import { useState } from "react";
import { useProjects } from "@/hooks/use-projects";
import { PaymentEligibilityCard } from "@/components/payments/payment-eligibility-card";
import { FinancialAnalyticsSummary } from "@/components/payments/financial-analytics-summary";
import { ReleasePaymentModal } from "@/components/payments/release-payment-modal";
import { RABillSubmissionModal } from "@/components/payments/ra-bill-submission-modal";
import { TechnicalVerificationModal } from "@/components/payments/technical-verification-modal";
import { FinanceAuditModal } from "@/components/payments/finance-audit-modal";
import { BillApprovalModal } from "@/components/payments/bill-approval-modal";
import { PaymentDisbursementModal } from "@/components/payments/payment-disbursement-modal";
import { BankGuaranteeLedger } from "@/components/payments/bank-guarantee-ledger";
import { VoucherPdfViewer } from "@/components/payments/voucher-pdf-viewer";
import {
  IndianRupee,
  Loader2,
  Search,
  RefreshCw,
  CheckCircle2,
  Lock,
  Wallet,
  FileText,
  Plus,
  ShieldCheck,
  Printer,
  Calculator,
  AlertCircle,
  FileSpreadsheet,
  Award,
  Layers,
  ArrowRight,
  RotateCcw,
  Clock,
  CreditCard,
} from "lucide-react";
import { PaymentDTO } from "@/types";

export default function PaymentsPage() {
  const { data: projects = [], isLoading, refetch } = useProjects();
  const [activeTab, setActiveTab] = useState<
    | "ALL"
    | "TECHNICAL_VERIFICATION"
    | "FINANCE_SCRUTINY"
    | "PENDING_APPROVAL"
    | "READY_FOR_PAYMENT"
    | "RELEASED"
    | "BANK_GUARANTEES"
  >("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals state
  const [showRaBillModal, setShowRaBillModal] = useState(false);
  const [activeTechVerifyPayment, setActiveTechVerifyPayment] = useState<any | null>(null);
  const [activeAuditPayment, setActiveAuditPayment] = useState<any | null>(null);
  const [activeApprovalPayment, setActiveApprovalPayment] = useState<any | null>(null);
  const [activeDisbursementPayment, setActiveDisbursementPayment] = useState<any | null>(null);
  const [activeVoucherPayment, setActiveVoucherPayment] = useState<any | null>(null);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 text-[#0077b6] animate-spin" />
          <p className="text-xs text-[#64748d]">Loading JKSPDC Bill Management & Disbursement Engine...</p>
        </div>
      </div>
    );
  }

  // Flatten and sync payment items across all projects
  const allPayments = projects.flatMap((proj) => {
    const projPayments = proj.payments || [];
    const projMilestones = (proj.phases || []).flatMap((ph: any) =>
      (ph.milestones || []).map((m: any) => ({ ...m, phaseTitle: ph.title, phaseId: ph.id }))
    );

    const projDelayAnalytics = proj.delayAnalytics || [];
    const phaseDelayAnalytics = (proj.phases || []).flatMap((ph: any) => ph.delayAnalytics || []);
    const allDelayRecords = [...projDelayAnalytics, ...phaseDelayAnalytics];

    const projLdSum = allDelayRecords
      .filter((r: any) => r.ldApplied && r.requestStatus !== "WAIVED" && r.requestStatus !== "REJECTED")
      .reduce((sum: number, r: any) => sum + (r.ldAmount || 0), 0);

    // Explicit payment records
    if (projPayments.length > 0) {
      return projPayments.map((p) => ({
        ...p,
        projectTitle: proj.title,
        projectCode: proj.code,
        contractorName: proj.contractorName,
        projectId: proj.id,
        ldDeduction: p.ldDeduction !== undefined ? p.ldDeduction : projLdSum,
      }));
    }

    // Auto-generate financial payment items from milestones if none recorded
    return projMilestones.map((m: any) => {
      const isApproved = m.status === "COMPLETED" || m.status === "APPROVED";
      const isVerified = Boolean(m.verifiedBySiteEng);

      return {
        id: `auto-pay-${m.id}`,
        projectId: proj.id,
        milestoneId: m.id,
        title: `${m.title} (${m.phaseTitle})`,
        amount: m.amount || 50000,
        grossAmount: m.amount || 50000,
        gstRate: 18,
        gstAmount: ((m.amount || 50000) * 18) / 100,
        status: isApproved && isVerified ? "DUE" : "SUBMITTED",
        milestoneApproved: isApproved,
        siteVerified: isVerified,
        docsComplete: true,
        dueAmount: m.amount || 50000,
        releasedAmount: 0,
        projectTitle: proj.title,
        projectCode: proj.code,
        contractorName: proj.contractorName,
        ldDeduction: projLdSum,
      };
    });
  });

  // Apply Search & Tab Filters
  const filteredPayments = allPayments.filter((p) => {
    const matchesSearch =
      !searchQuery.trim() ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.projectTitle && p.projectTitle.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.projectCode && p.projectCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.raBillNumber && p.raBillNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.invoiceNumber && p.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.voucherNumber && p.voucherNumber.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (activeTab === "TECHNICAL_VERIFICATION") {
      return (
        p.status === "SUBMITTED" ||
        p.status === "UNDER_TECHNICAL_VERIFICATION" ||
        p.status === "DRAFT" ||
        p.status === "RESUBMITTED"
      );
    }
    if (activeTab === "FINANCE_SCRUTINY") {
      return (
        p.status === "TECHNICALLY_VERIFIED" ||
        p.status === "PENDING_SCRUTINY" ||
        p.status === "UNDER_FINANCE_SCRUTINY" ||
        p.status === "PENDING_DOCUMENTATION" ||
        p.status === "DUE"
      );
    }
    if (activeTab === "PENDING_APPROVAL") {
      return p.status === "FINANCE_SCRUTINIZED";
    }
    if (activeTab === "READY_FOR_PAYMENT") {
      return (
        p.status === "APPROVED_FOR_PAYMENT" ||
        p.status === "APPROVED_FOR_RELEASE" ||
        p.status === "PARTIALLY_PAID"
      );
    }
    if (activeTab === "RELEASED") {
      return p.status === "PAID" || p.status === "RELEASED";
    }

    return true;
  });

  // Helper for Status Badge
  const getStatusBadge = (p: any) => {
    switch (p.status) {
      case "SUBMITTED":
      case "RESUBMITTED":
        return (
          <span className="text-[10px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-200 flex items-center gap-1 font-mono">
            <Clock className="w-3 h-3" /> SUBMITTED
          </span>
        );
      case "UNDER_TECHNICAL_VERIFICATION":
        return (
          <span className="text-[10px] font-bold bg-sky-50 text-sky-700 px-2 py-0.5 rounded-full border border-sky-200 flex items-center gap-1 font-mono">
            <Clock className="w-3 h-3" /> TECH INSP.
          </span>
        );
      case "TECHNICALLY_VERIFIED":
        return (
          <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200 flex items-center gap-1 font-mono">
            <ShieldCheck className="w-3 h-3" /> TECH VERIFIED
          </span>
        );
      case "PENDING_SCRUTINY":
      case "UNDER_FINANCE_SCRUTINY":
      case "DUE":
        return (
          <span className="text-[10px] font-bold bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-200 flex items-center gap-1 font-mono">
            <Calculator className="w-3 h-3" /> FINANCE AUDIT
          </span>
        );
      case "FINANCE_SCRUTINIZED":
        return (
          <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200 flex items-center gap-1 font-mono">
            <Calculator className="w-3 h-3" /> SCRUTINIZED
          </span>
        );
      case "APPROVED_FOR_PAYMENT":
      case "APPROVED_FOR_RELEASE":
        return (
          <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1 font-mono">
            <Award className="w-3 h-3" /> SANCTIONED
          </span>
        );
      case "PARTIALLY_PAID":
        return (
          <span className="text-[10px] font-bold bg-teal-50 text-teal-800 px-2 py-0.5 rounded-full border border-teal-300 flex items-center gap-1 font-mono">
            <CreditCard className="w-3 h-3" /> PARTIALLY PAID
          </span>
        );
      case "PAID":
      case "RELEASED":
        return (
          <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full border border-emerald-400 flex items-center gap-1 font-mono">
            ✓ FULLY PAID
          </span>
        );
      case "RETURNED_FOR_CORRECTION":
        return (
          <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300 flex items-center gap-1 font-mono">
            <RotateCcw className="w-3 h-3" /> RETURNED
          </span>
        );
      case "REJECTED":
        return (
          <span className="text-[10px] font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full border border-rose-200 flex items-center gap-1 font-mono">
            ✕ REJECTED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-200 font-mono">
            {p.status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 font-sans pb-28">
      {/* Header Banner matching Image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <IndianRupee className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Bill Management & Payments</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Multi-stage workflow: Technical Verification → Finance Scrutiny → Sanction Approval → Partial & Full Disbursements
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setShowRaBillModal(true)}
            className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-sm shadow-blue-500/20 flex items-center gap-2 cursor-pointer active:translate-y-px"
          >
            <Plus className="w-4 h-4" />
            <span>Submit New Bill / Claim</span>
          </button>
        </div>
      </div>

      {/* Strategic Financial Portfolio Summary */}
      <FinancialAnalyticsSummary projects={projects} />

      {/* Navigation Tabs Bar */}
      <div className="bg-white border border-slate-200/80 p-4 rounded-2xl shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveTab("ALL")}
              className={`text-xs font-semibold px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                activeTab === "ALL"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              All Bills ({allPayments.length})
            </button>

            <button
              onClick={() => setActiveTab("TECHNICAL_VERIFICATION")}
              className={`text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "TECHNICAL_VERIFICATION"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Technical Verification (
              {allPayments.filter((p) => p.status === "SUBMITTED" || p.status === "UNDER_TECHNICAL_VERIFICATION" || p.status === "DRAFT" || p.status === "RESUBMITTED").length})
            </button>

            <button
              onClick={() => setActiveTab("FINANCE_SCRUTINY")}
              className={`text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "FINANCE_SCRUTINY"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              <Calculator className="w-3.5 h-3.5" /> Finance Scrutiny (
              {allPayments.filter((p) => p.status === "TECHNICALLY_VERIFIED" || p.status === "PENDING_SCRUTINY" || p.status === "UNDER_FINANCE_SCRUTINY" || p.status === "PENDING_DOCUMENTATION" || p.status === "DUE").length})
            </button>

            <button
              onClick={() => setActiveTab("PENDING_APPROVAL")}
              className={`text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "PENDING_APPROVAL"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              <Award className="w-3.5 h-3.5" /> Pending Sanction (
              {allPayments.filter((p) => p.status === "FINANCE_SCRUTINIZED").length})
            </button>

            <button
              onClick={() => setActiveTab("READY_FOR_PAYMENT")}
              className={`text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "READY_FOR_PAYMENT"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              <Wallet className="w-3.5 h-3.5" /> Ready for Payment (
              {allPayments.filter((p) => p.status === "APPROVED_FOR_PAYMENT" || p.status === "APPROVED_FOR_RELEASE" || p.status === "PARTIALLY_PAID").length})
            </button>

            <button
              onClick={() => setActiveTab("RELEASED")}
              className={`text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "RELEASED"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Disbursed ({allPayments.filter((p) => p.status === "PAID" || p.status === "RELEASED").length})
            </button>

            <button
              onClick={() => setActiveTab("BANK_GUARANTEES")}
              className={`text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "BANK_GUARANTEES"
                  ? "bg-[#0077b6] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              <Lock className="w-3.5 h-3.5" /> Bank Guarantees
            </button>
          </div>

          {activeTab !== "BANK_GUARANTEES" && (
            <div className="relative min-w-[220px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search bill no, invoice, contractor..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#f4f7fa] border border-slate-200/80 rounded-xl text-slate-800 focus:outline-none focus:border-[#0077b6]"
              />
            </div>
          )}
        </div>
      </div>

      {/* Main Tab Content */}
      {activeTab === "BANK_GUARANTEES" ? (
        <BankGuaranteeLedger projects={projects} onRefresh={() => refetch()} />
      ) : (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#0077b6]" />
                Contractor Billing & Payment Workflow Ledger
              </h2>
              <p className="text-xs text-[#64748d]">
                Integrated workflow from technical inspection to statutory scrutiny, competent authority sanction, and treasury disbursement
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
              Showing {filteredPayments.length} Items
            </span>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-xl border border-dashed border-[#a8c3de]">
              No payment claims match the selected tab filter or search criteria.
            </div>
          ) : (
            <div className="divide-y divide-[#e3e8ee] overflow-x-auto">
              {filteredPayments.map((payment, idx) => {
                const gross = payment.technicalAcceptedAmount || payment.grossAmount || payment.amount || 0;
                const net = payment.netDisbursableAmount || gross;
                const paid = payment.releasedAmount || 0;
                const remaining = Math.max(0, net - paid);
                const isPaid = payment.status === "PAID" || payment.status === "RELEASED";
                const isPartiallyPaid = payment.status === "PARTIALLY_PAID";
                const isApproved = payment.status === "APPROVED_FOR_PAYMENT" || payment.status === "APPROVED_FOR_RELEASE";
                const isScrutinized = payment.status === "FINANCE_SCRUTINIZED";
                const isTechVerified = payment.status === "TECHNICALLY_VERIFIED";
                const isPendingTech = payment.status === "SUBMITTED" || payment.status === "UNDER_TECHNICAL_VERIFICATION" || payment.status === "DRAFT" || payment.status === "RESUBMITTED";
                const isPendingFinance = isTechVerified || payment.status === "PENDING_SCRUTINY" || payment.status === "UNDER_FINANCE_SCRUTINY" || payment.status === "PENDING_DOCUMENTATION" || payment.status === "DUE";

                return (
                  <div
                    key={`pay-row-${payment.id}-${idx}`}
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 p-3 rounded-xl transition-all"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {getStatusBadge(payment)}

                        {payment.billType && (
                          <span className="text-[10px] font-mono font-bold text-[#0077b6] bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                            {payment.billType.replace(/_/g, " ")}
                          </span>
                        )}

                        {payment.raBillNumber && (
                          <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {payment.raBillNumber}
                          </span>
                        )}

                        {payment.invoiceNumber && (
                          <span className="text-[10px] font-mono text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                            Inv: {payment.invoiceNumber}
                          </span>
                        )}
                      </div>

                      <h3 className="text-xs font-bold text-[#0d253d]">{payment.title}</h3>
                      <p className="text-[11px] text-[#64748d]">
                        Project: <strong className="text-slate-800">{payment.projectTitle}</strong> ({payment.projectCode}) · Contractor: <strong className="text-slate-800">{payment.contractorName || "N/A"}</strong>
                        {payment.submissionChannel && (
                          <span className="ml-1 text-[10px] font-mono text-slate-400">
                            via {payment.submissionChannel}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 font-mono text-xs">
                      <div className="text-right">
                        <span className="text-[9px] uppercase text-[#64748d] block font-bold">Gross Claim / Net Authorized</span>
                        <span className="font-extrabold text-[#0d253d]">
                          ₹{gross.toLocaleString("en-IN")}{" "}
                          <span className="text-[#0077b6]">
                            (Net: ₹{net.toLocaleString("en-IN")})
                          </span>
                        </span>
                        {(isPartiallyPaid || isPaid) && (
                          <div className="text-[10px] text-emerald-700 font-semibold">
                            Disbursed: ₹{paid.toLocaleString("en-IN")}{" "}
                            {remaining > 0 && <span className="text-amber-600">(Rem: ₹{remaining.toLocaleString("en-IN")})</span>}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Step 1: Technical Verification */}
                        {isPendingTech && (
                          <button
                            onClick={() => setActiveTechVerifyPayment(payment)}
                            className="bg-sky-50 hover:bg-sky-100 text-[#0077b6] text-xs font-semibold px-3 py-1.5 rounded-xl border border-sky-200 transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" /> Verify Tech
                          </button>
                        )}

                        {/* Step 2: Finance Scrutiny */}
                        {isPendingFinance && (
                          <button
                            onClick={() => setActiveAuditPayment(payment)}
                            className="bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-semibold px-3 py-1.5 rounded-xl border border-purple-200 transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Calculator className="w-3.5 h-3.5" /> Scrutinize
                          </button>
                        )}

                        {/* Step 3: Sanction Approval */}
                        {isScrutinized && (
                          <button
                            onClick={() => setActiveApprovalPayment(payment)}
                            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold px-3 py-1.5 rounded-xl border border-indigo-200 transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5" /> Sanction
                          </button>
                        )}

                        {/* Step 4: Record Disbursement */}
                        {(isApproved || isPartiallyPaid) && remaining > 0 && (
                          <button
                            onClick={() => setActiveDisbursementPayment(payment)}
                            className="bg-[#0077b6] hover:bg-[#005f92] text-white text-xs font-bold px-3 py-1.5 rounded-xl transition-all shadow-sm flex items-center gap-1 cursor-pointer active:translate-y-px"
                          >
                            <CreditCard className="w-3.5 h-3.5" /> Disburse
                          </button>
                        )}

                        {/* Print / View Voucher */}
                        {(isPaid || isPartiallyPaid || payment.voucherNumber || payment.financeAudited) && (
                          <button
                            onClick={() => setActiveVoucherPayment(payment)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-300 transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" /> Voucher
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {showRaBillModal && (
        <RABillSubmissionModal
          isOpen={showRaBillModal}
          onClose={() => setShowRaBillModal(false)}
          projects={projects}
          onSuccess={() => refetch()}
        />
      )}

      {activeTechVerifyPayment && (
        <TechnicalVerificationModal
          isOpen={Boolean(activeTechVerifyPayment)}
          onClose={() => setActiveTechVerifyPayment(null)}
          payment={activeTechVerifyPayment}
          onSuccess={() => refetch()}
        />
      )}

      {activeAuditPayment && (
        <FinanceAuditModal
          isOpen={Boolean(activeAuditPayment)}
          onClose={() => setActiveAuditPayment(null)}
          payment={activeAuditPayment}
          onSuccess={() => refetch()}
        />
      )}

      {activeApprovalPayment && (
        <BillApprovalModal
          isOpen={Boolean(activeApprovalPayment)}
          onClose={() => setActiveApprovalPayment(null)}
          payment={activeApprovalPayment}
          onSuccess={() => refetch()}
        />
      )}

      {activeDisbursementPayment && (
        <PaymentDisbursementModal
          isOpen={Boolean(activeDisbursementPayment)}
          onClose={() => setActiveDisbursementPayment(null)}
          payment={activeDisbursementPayment}
          onSuccess={() => refetch()}
        />
      )}

      {activeVoucherPayment && (
        <VoucherPdfViewer
          isOpen={Boolean(activeVoucherPayment)}
          onClose={() => setActiveVoucherPayment(null)}
          payment={activeVoucherPayment}
        />
      )}
    </div>
  );
}
