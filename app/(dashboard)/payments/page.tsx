"use client";

import { useState } from "react";
import { useProjects } from "@/hooks/use-projects";
import { PaymentEligibilityCard } from "@/components/payments/payment-eligibility-card";
import { FinancialAnalyticsSummary } from "@/components/payments/financial-analytics-summary";
import { ReleasePaymentModal } from "@/components/payments/release-payment-modal";
import { RABillSubmissionModal } from "@/components/payments/ra-bill-submission-modal";
import { FinanceAuditModal } from "@/components/payments/finance-audit-modal";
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
} from "lucide-react";
import { PaymentDTO } from "@/types";

export default function PaymentsPage() {
  const { data: projects = [], isLoading, refetch } = useProjects();
  const [activeTab, setActiveTab] = useState<
    "ALL" | "PENDING_AUDIT" | "APPROVED_RELEASE" | "RELEASED" | "BANK_GUARANTEES"
  >("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals state
  const [showRaBillModal, setShowRaBillModal] = useState(false);
  const [activeAuditPayment, setActiveAuditPayment] = useState<any | null>(null);
  const [activeVoucherPayment, setActiveVoucherPayment] = useState<any | null>(null);
  const [activeReleasePayment, setActiveReleasePayment] = useState<any | null>(null);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
          <p className="text-xs text-[#64748d]">Loading Full-Fledged Financial & Disbursement Engine...</p>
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

    // Auto-generate financial payment items from milestones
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
        status: isApproved && isVerified ? "DUE" : "PENDING_SCRUTINY",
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
      (p.voucherNumber && p.voucherNumber.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (activeTab === "PENDING_AUDIT") {
      return p.status === "PENDING_SCRUTINY" || p.status === "DUE" || p.status === "PENDING_DOCUMENTATION";
    }
    if (activeTab === "APPROVED_RELEASE") {
      return p.status === "APPROVED_FOR_RELEASE" || (p.milestoneApproved && p.siteVerified && p.status !== "RELEASED");
    }
    if (activeTab === "RELEASED") {
      return p.status === "RELEASED";
    }

    return true;
  });

  return (
    <div className="space-y-8 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#e3e8ee] p-6 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-50 text-emerald-800 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border border-emerald-200">
              Finance Officer Portal
            </span>
            <span className="text-xs text-[#64748d]">RA Billing, Statutory Deductions & Sanction Order Engine</span>
          </div>
          <h1 className="text-xl font-bold text-[#0d253d] mt-1 flex items-center gap-2">
            Payments & Financial Release Engine
          </h1>
          <p className="text-xs text-[#64748d] mt-0.5">
            Running Account (RA) Claims Scrutiny, TDS / Retention / LD Recovery Matrix, and Bank Guarantee Security Cover
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setShowRaBillModal(true)}
            className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Submit RA Bill / Claim
          </button>

          <button
            onClick={() => refetch()}
            className="bg-slate-100 hover:bg-slate-200 text-[#0d253d] text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-slate-300 transition-all flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4 text-emerald-700" /> Refresh
          </button>
        </div>
      </div>

      {/* Strategic Financial Portfolio Summary */}
      <FinancialAnalyticsSummary projects={projects} />

      {/* Navigation Tabs Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#e3e8ee] p-4 rounded-2xl shadow-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActiveTab("ALL")}
            className={`text-xs font-bold px-3.5 py-2 rounded-xl transition-all ${
              activeTab === "ALL"
                ? "bg-emerald-700 text-white shadow-2xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Claims & Billing ({allPayments.length})
          </button>

          <button
            onClick={() => setActiveTab("PENDING_AUDIT")}
            className={`text-xs font-bold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
              activeTab === "PENDING_AUDIT"
                ? "bg-amber-600 text-white shadow-2xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Calculator className="w-3.5 h-3.5" /> Pending Scrutiny & Audit (
            {allPayments.filter((p) => p.status === "PENDING_SCRUTINY" || p.status === "DUE" || p.status === "PENDING_DOCUMENTATION").length})
          </button>

          <button
            onClick={() => setActiveTab("APPROVED_RELEASE")}
            className={`text-xs font-bold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
              activeTab === "APPROVED_RELEASE"
                ? "bg-emerald-700 text-white shadow-2xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Passed for Release (
            {allPayments.filter((p) => p.status === "APPROVED_FOR_RELEASE" || (p.milestoneApproved && p.siteVerified && p.status !== "RELEASED")).length})
          </button>

          <button
            onClick={() => setActiveTab("RELEASED")}
            className={`text-xs font-bold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
              activeTab === "RELEASED"
                ? "bg-emerald-600 text-white shadow-2xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Wallet className="w-3.5 h-3.5" /> Released Vouchers (
            {allPayments.filter((p) => p.status === "RELEASED").length})
          </button>

          <button
            onClick={() => setActiveTab("BANK_GUARANTEES")}
            className={`text-xs font-bold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
              activeTab === "BANK_GUARANTEES"
                ? "bg-emerald-700 text-white shadow-2xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Bank Guarantees (PBG/ABG)
          </button>
        </div>

        {activeTab !== "BANK_GUARANTEES" && (
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search RA No, voucher, title..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#f6f9fc] border border-[#a8c3de] rounded-xl text-[#0d253d] focus:outline-none focus:border-emerald-700"
            />
          </div>
        )}
      </div>

      {/* Main Tab Content */}
      {activeTab === "BANK_GUARANTEES" ? (
        <BankGuaranteeLedger projects={projects} onRefresh={() => refetch()} />
      ) : (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                Running Account (RA) Billing & Disbursement Ledger
              </h2>
              <p className="text-xs text-[#64748d]">
                Audit contractor claims, calculate statutory deductions, pass sanction orders, and disburse net payments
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
                const gross = payment.grossAmount || payment.amount || 0;
                const net = payment.netDisbursableAmount || payment.releasedAmount || gross;
                const isReleased = payment.status === "RELEASED";

                return (
                  <div
                    key={`pay-row-${payment.id}-${idx}`}
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 p-3 rounded-xl transition-all"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isReleased ? (
                          <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-mono border border-emerald-300">
                            ✓ RELEASED #{payment.voucherNumber || "VOUCH"}
                          </span>
                        ) : payment.status === "APPROVED_FOR_RELEASE" ? (
                          <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-mono border border-emerald-300">
                            PASSED FOR DISBURSEMENT
                          </span>
                        ) : payment.status === "PENDING_DOCUMENTATION" ? (
                          <span className="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-mono border border-amber-300">
                            PENDING DOCUMENTATION
                          </span>
                        ) : (
                          <span className="text-[10px] font-extrabold bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono border border-slate-300">
                            PENDING FINANCE AUDIT
                          </span>
                        )}

                        {payment.raBillNumber && (
                          <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {payment.raBillNumber}
                          </span>
                        )}
                      </div>

                      <h3 className="text-xs font-bold text-[#0d253d]">{payment.title}</h3>
                      <p className="text-[11px] text-[#64748d] font-mono">
                        Project: <strong>{payment.projectTitle}</strong> ({payment.projectCode}) · Contractor: <strong>{payment.contractorName || "N/A"}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 font-mono text-xs">
                      <div className="text-right">
                        <span className="text-[9px] uppercase text-[#64748d] block font-bold">Gross Claim / Net Disbursable</span>
                        <span className="font-extrabold text-[#0d253d]">
                          ₹{gross.toLocaleString("en-IN")}{" "}
                          <span className="text-emerald-700">
                            (Net: ₹{net.toLocaleString("en-IN")})
                          </span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Audit Button */}
                        <button
                          onClick={() => setActiveAuditPayment(payment)}
                          className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold px-3 py-1.5 rounded-xl border border-emerald-200 transition-all flex items-center gap-1"
                        >
                          <Calculator className="w-3.5 h-3.5" /> Scrutinize & Audit
                        </button>

                        {/* Print Voucher button if released or audited */}
                        {(isReleased || payment.voucherNumber || payment.financeAudited) && (
                          <button
                            onClick={() => setActiveVoucherPayment(payment)}
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold px-3 py-1.5 rounded-xl border border-emerald-200 transition-all flex items-center gap-1"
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

      {activeAuditPayment && (
        <FinanceAuditModal
          isOpen={Boolean(activeAuditPayment)}
          onClose={() => setActiveAuditPayment(null)}
          payment={activeAuditPayment}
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
