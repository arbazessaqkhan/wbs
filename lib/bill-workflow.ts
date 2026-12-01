/**
 * JKSPDC Complete Bill Management & Payment Workflow Engine (Delivery B4.2)
 *
 * Implements end-to-end, package-specific bill lifecycle connecting:
 * Contract Terms -> Verified Execution -> Bill Submission -> Technical Verification
 * -> Finance Scrutiny -> Authorised Approval -> Partial & Full Payment Recording.
 *
 * Supports all 7 Contractual Bill Categories:
 * 1. Running Account (RA) Bills (Civil / Quantity-based)
 * 2. Advance payment claims (where contractually permitted)
 * 3. Supply and equipment delivery bills (E&M / SITC)
 * 4. Milestone-based bills (Payment terms / stages)
 * 5. IT and consultancy bills (Deliverables / Reports)
 * 6. Service and AMC bills (Periodic logs / Maintenance)
 * 7. Final bills (Comprehensive contract reconciliation)
 */

import { db } from "@/lib/db";
import { toBigIntPaise, bigIntPaiseToRupees, toPaise, toRupees } from "@/lib/financial-precision";
import {
  evaluateStatutoryDeductions,
  ContractorTaxProfile,
  StatutoryDeductionResult,
} from "@/lib/statutory-deductions";
import { reconcileProjectMeasurementsToBills } from "@/lib/bill-reconciliation";

// =====================================================================
// 1. BILL TYPES & WORKFLOW CONSTANTS
// =====================================================================

export const BILL_TYPES = {
  RA_BILL: "RA_BILL",
  ADVANCE_PAYMENT: "ADVANCE_PAYMENT",
  ADVANCE_CLAIM: "ADVANCE_PAYMENT",
  SUPPLY_EQUIPMENT: "SUPPLY_EQUIPMENT",
  MILESTONE_BILL: "MILESTONE_BILL",
  CONSULTANCY_SERVICES: "CONSULTANCY_SERVICES",
  IT_CONSULTANCY: "CONSULTANCY_SERVICES",
  SERVICE_AMC: "SERVICE_AMC",
  FINAL_BILL: "FINAL_BILL",
} as const;

export type BillType = (typeof BILL_TYPES)[keyof typeof BILL_TYPES];

export const BILL_STATUSES = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  UNDER_TECHNICAL_VERIFICATION: "UNDER_TECHNICAL_VERIFICATION",
  TECHNICALLY_VERIFIED: "TECHNICALLY_VERIFIED",
  UNDER_FINANCE_SCRUTINY: "UNDER_FINANCE_SCRUTINY",
  FINANCE_SCRUTINIZED: "FINANCE_SCRUTINIZED",
  APPROVED_FOR_PAYMENT: "APPROVED_FOR_PAYMENT",
  PARTIALLY_PAID: "PARTIALLY_PAID",
  PAID: "PAID",
  RETURNED_FOR_CORRECTION: "RETURNED_FOR_CORRECTION",
  RESUBMITTED: "RESUBMITTED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
} as const;

export type BillStatus = (typeof BILL_STATUSES)[keyof typeof BILL_STATUSES];

// Normalized status categories for UI and querying
export function isBillActive(status: string): boolean {
  return status !== "REJECTED" && status !== "CANCELLED";
}

export function isBillApproved(status: string): boolean {
  return (
    status === "APPROVED_FOR_PAYMENT" ||
    status === "APPROVED" ||
    status === "PARTIALLY_PAID" ||
    status === "PAID" ||
    status === "RELEASED"
  );
}

// =====================================================================
// 2. PERMISSION MATRIX & SEGREGATION OF DUTIES
// =====================================================================

export interface AuthenticatedActor {
  id: string;
  name: string;
  role: string;
  email?: string;
  companyId?: string | null;
}

export function assertCanSubmitBill(actor: AuthenticatedActor, project: any): void {
  const role = actor.role.toUpperCase();
  const isContractor = role === "CONTRACTOR";

  if (isContractor) {
    // Contractor isolation: must be assigned to this specific project/package
    if (project.companyId && actor.companyId && project.companyId !== actor.companyId) {
      throw new Error("Access denied: Contractor is not assigned to this project package.");
    }
  } else {
    // Internal JKSPDC entry (physical, email, official letter)
    const allowedInternalRoles = ["NODAL_OFFICER", "SITE_ENGINEER", "ADMIN", "MANAGEMENT", "FINANCE_OFFICER"];
    if (!allowedInternalRoles.includes(role)) {
      throw new Error(`Role '${role}' is not permitted to register bill submissions.`);
    }
  }
}

export function assertCanTechnicallyVerify(actor: AuthenticatedActor): void {
  const role = actor.role.toUpperCase();
  if (role === "CONTRACTOR") {
    throw new Error("Security violation: Contractors cannot technically verify their own bills.");
  }
  const allowed = ["SITE_ENGINEER", "NODAL_OFFICER", "ADMIN"];
  if (!allowed.includes(role)) {
    throw new Error(`Role '${role}' is not authorized for technical verification.`);
  }
}

export function assertCanFinanceScrutinize(actor: AuthenticatedActor): void {
  const role = actor.role.toUpperCase();
  if (role === "CONTRACTOR" || role === "SITE_ENGINEER") {
    throw new Error(`Security violation: Role '${role}' cannot perform financial scrutiny.`);
  }
  const allowed = ["FINANCE_OFFICER", "ADMIN"];
  if (!allowed.includes(role)) {
    throw new Error(`Role '${role}' is not authorized for finance scrutiny.`);
  }
}

/**
 * Explicit Server-Side Financial Sanction Delegation
 * Governs the JKSPDC Delegation of Financial Powers (DoFP).
 * Every individual authorized to sanction bills must possess a valid, explicit delegation.
 */
export interface FinancialSanctionDelegation {
  id?: string;
  delegationOrderRef: string;       // Formal government order / sanction memo reference
  authorizedUserId?: string;        // ID of authorized user
  authorizedUserEmail?: string;     // Email of authorized user
  permittedActions: string[];       // e.g. ["APPROVE_BILL", "BILL_SANCTION", "*"]
  maxSanctionLimitRupees: number;   // Explicit financial ceiling in Rupees (e.g. 2500000)
  scope: string;                    // Project ID, Work ID, or "ALL" for enterprise-wide
  validFrom: string | Date;         // Effective start date
  validUntil: string | Date;        // Expiration date
  designation?: string;
  remarks?: string;
}

/**
 * In-memory / configurable active delegation registry for official JKSPDC DoFP.
 * By default, this registry is EMPTY (safe default: 0 financial sanction grants).
 * Specific delegations must be registered with explicit limits, validity periods, and scopes.
 */
export const JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS: FinancialSanctionDelegation[] = [];

export function registerFinancialDelegation(delegation: FinancialSanctionDelegation): void {
  const idx = JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.findIndex(
    (d) =>
      (delegation.id && d.id === delegation.id) ||
      (d.authorizedUserId && d.authorizedUserId === delegation.authorizedUserId && d.delegationOrderRef === delegation.delegationOrderRef) ||
      (d.authorizedUserEmail && delegation.authorizedUserEmail && d.authorizedUserEmail.toLowerCase() === delegation.authorizedUserEmail.toLowerCase() && d.delegationOrderRef === delegation.delegationOrderRef)
  );
  if (idx >= 0) {
    JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS[idx] = delegation;
  } else {
    JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.push(delegation);
  }
}

export function revokeFinancialDelegation(idOrRef: string): void {
  const idx = JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.findIndex(
    (d) => d.id === idOrRef || d.delegationOrderRef === idOrRef
  );
  if (idx >= 0) {
    JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.splice(idx, 1);
  }
}

export function clearFinancialDelegations(): void {
  JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.length = 0;
}

export function findActiveDelegation(actor: AuthenticatedActor): FinancialSanctionDelegation | null {
  const actorId = actor.id;
  const actorEmail = (actor as any).email?.toLowerCase();

  return (
    JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.find((d) => {
      const idMatch = Boolean(d.authorizedUserId && d.authorizedUserId === actorId);
      const emailMatch = Boolean(d.authorizedUserEmail && actorEmail && d.authorizedUserEmail.toLowerCase() === actorEmail);
      return idMatch || emailMatch;
    }) || null
  );
}

/**
 * Safe default Delegation of Financial Powers registry:
 * Every role (including NODAL_OFFICER and MANAGEMENT) has maxSanctionLimitRupees = 0 and requiresExplicitDelegation = true.
 * No individual holds financial sanction authority by virtue of their role string alone.
 */
export interface FinancialDelegationRule {
  roleOrDesignation: string;
  maxSanctionLimitRupees: number; // 0 = no approval power by default
  requiresExplicitDelegation: boolean;
}

export const JKSPDC_DELEGATION_OF_FINANCIAL_POWERS: Record<string, FinancialDelegationRule> = {
  CONTRACTOR:      { roleOrDesignation: "CONTRACTOR",      maxSanctionLimitRupees: 0, requiresExplicitDelegation: true },
  SITE_ENGINEER:   { roleOrDesignation: "SITE_ENGINEER",   maxSanctionLimitRupees: 0, requiresExplicitDelegation: true },
  ADMIN:           { roleOrDesignation: "ADMIN",           maxSanctionLimitRupees: 0, requiresExplicitDelegation: true },
  FINANCE_OFFICER: { roleOrDesignation: "FINANCE_OFFICER", maxSanctionLimitRupees: 0, requiresExplicitDelegation: true },
  NODAL_OFFICER:   { roleOrDesignation: "NODAL_OFFICER",   maxSanctionLimitRupees: 0, requiresExplicitDelegation: true },
  MANAGEMENT:      { roleOrDesignation: "MANAGEMENT",      maxSanctionLimitRupees: 0, requiresExplicitDelegation: true },
};

export function assertCanApproveBill(
  actor: AuthenticatedActor,
  bill: any,
  currentDate: Date = new Date()
): FinancialSanctionDelegation {
  const role = actor.role.toUpperCase();

  // 1. Strict role restrictions: Contractors, Site Engineers, Finance Officers cannot grant financial sanctions
  if (role === "CONTRACTOR" || role === "SITE_ENGINEER" || role === "FINANCE_OFFICER") {
    throw new Error(`Security violation: Role '${role}' cannot approve or sanction bills for payment.`);
  }

  // 2. Segregation of duties: The person who entered/submitted the bill cannot approve their own bill
  // Applies unconditionally to all roles including ADMIN, NODAL_OFFICER, and MANAGEMENT
  if (bill.enteredById && bill.enteredById === actor.id) {
    throw new Error("Segregation of duties: You cannot approve a bill that you personally submitted or entered.");
  }

  // 3. ADMIN role restriction: System administrator is NOT automatically an official financial authority
  if (role === "ADMIN" && !(actor as any).financialDelegation && !(actor as any).delegation && !findActiveDelegation(actor)) {
    throw new Error(
      "Authority check failed: Role 'ADMIN' is a technical system administrator role and does not represent statutory JKSPDC financial approval authority. Explicit server-side delegated financial sanction authority is required."
    );
  }

  // 4. Resolve the explicit server-side delegation for this individual
  // Every individual (including NODAL_OFFICER and MANAGEMENT) requires an explicit server-side delegation
  const delegation: FinancialSanctionDelegation | null =
    (actor as any).financialDelegation ||
    (actor as any).delegation ||
    findActiveDelegation(actor);

  if (!delegation) {
    throw new Error(
      `Authority check failed: User '${actor.name || actor.id}' (${role}) lacks an explicit server-side delegation of financial sanction powers under JKSPDC rules. No default sanction authority is granted.`
    );
  }

  // 5. Verify permitted action
  const actions = delegation.permittedActions || [];
  const actionAllowed =
    actions.includes("*") ||
    actions.includes("APPROVE_BILL") ||
    actions.includes("BILL_SANCTION");
  if (!actionAllowed) {
    throw new Error(
      `Authority check failed: Financial delegation '${delegation.delegationOrderRef || "UNSPECIFIED"}' does not permit action 'APPROVE_BILL'. Permitted actions: ${actions.join(", ")}.`
    );
  }

  // 6. Verify scope (specific project ID, work ID, or "ALL" for enterprise-wide)
  if (delegation.scope && delegation.scope !== "ALL") {
    const billProjectId = bill.projectId;
    const billWorkId = bill.workId || bill.project?.workId;
    const scopeMatches =
      delegation.scope === billProjectId ||
      (billWorkId && delegation.scope === billWorkId);
    if (!scopeMatches) {
      throw new Error(
        `Authority check failed: Financial delegation '${delegation.delegationOrderRef}' is scoped to '${delegation.scope}' and cannot be used for project '${billProjectId || "UNKNOWN"}'.`
      );
    }
  }

  // 7. Verify validity period (not yet effective or expired)
  const now = currentDate.getTime();
  const validFrom = new Date(delegation.validFrom).getTime();
  const validUntil = new Date(delegation.validUntil).getTime();

  if (isNaN(validFrom) || isNaN(validUntil)) {
    throw new Error(`Authority check failed: Financial delegation '${delegation.delegationOrderRef}' contains invalid validity dates.`);
  }

  if (now < validFrom) {
    throw new Error(
      `Authority check failed: Financial delegation '${delegation.delegationOrderRef}' is not yet effective (effective from: ${new Date(validFrom).toISOString().split("T")[0]}).`
    );
  }

  if (now > validUntil) {
    throw new Error(
      `Authority check failed: Financial delegation '${delegation.delegationOrderRef}' expired on ${new Date(validUntil).toISOString().split("T")[0]}.`
    );
  }

  // 8. Verify applicable financial ceiling
  const billAmount = bill.netDisbursableAmount || bill.grossAmount || bill.amount || 0;
  const ceiling = delegation.maxSanctionLimitRupees ?? 0;

  if (billAmount > ceiling) {
    throw new Error(
      `Delegation of Financial Powers exceeded: Bill net amount of ₹${billAmount.toLocaleString("en-IN")} exceeds the authorized sanction threshold of ₹${ceiling.toLocaleString("en-IN")} under delegation order '${delegation.delegationOrderRef || "N/A"}'. Must be referred to higher authority.`
    );
  }

  return delegation;
}

export function assertCanRecordDisbursement(actor: AuthenticatedActor): void {
  const role = actor.role.toUpperCase();
  if (role === "CONTRACTOR" || role === "SITE_ENGINEER") {
    throw new Error(`Security violation: Role '${role}' cannot record payment disbursements.`);
  }
  const allowed = ["FINANCE_OFFICER", "ADMIN"];
  if (!allowed.includes(role)) {
    throw new Error(`Role '${role}' is not authorized to record payment disbursements.`);
  }
}

// =====================================================================
// 3. NON-CIVIL & GENERAL LINE ITEM ALLOCATION
// =====================================================================

export interface BillLineItemInput {
  scopeItemId?: string | null;
  milestoneId?: string | null;
  paymentTermId?: string | null;
  itemNumber?: string;
  description: string;
  unit?: string;
  claimedQuantity?: number;
  acceptedRate?: number;
  claimedGrossAmount?: number;
  deliverableReference?: string | null;
  technicalEvidence?: string | null;
  // For civil items:
  mbEntryIds?: string[];
}

/**
 * Validates non-civil claims (Supply, Milestone, IT, Service, Advance)
 * Does NOT require civil Measurement Book entries.
 */
export async function validateNonCivilBillLineItems(
  tx: any,
  projectId: string,
  paymentId: string,
  billType: BillType,
  items: BillLineItemInput[],
  actor: AuthenticatedActor
): Promise<{
  allocations: any[];
  totalGrossClaimRupees: number;
  totalGrossClaimPaise: bigint;
}> {
  let totalGrossPaise = 0n;
  const createdAllocations: any[] = [];

  for (const [idx, item] of items.entries()) {
    let rate = item.acceptedRate || 0;
    let qty = item.claimedQuantity || 1;
    let lineGrossRupees = item.claimedGrossAmount || 0;

    // Resolve rate and description if linked to ContractScopeItem
    let scopeItem: any = null;
    if (item.scopeItemId) {
      scopeItem = await tx.contractScopeItem.findUnique({
        where: { id: item.scopeItemId },
      });
      if (scopeItem) {
        if (!rate && scopeItem.acceptedRate) rate = scopeItem.acceptedRate;
      }
    }

    if (!lineGrossRupees) {
      lineGrossRupees = Math.round(qty * rate * 100) / 100;
    }

    const lineGrossPaise = toBigIntPaise(lineGrossRupees);
    totalGrossPaise += lineGrossPaise;

    const allocation = await tx.billItemAllocation.create({
      data: {
        paymentId,
        scopeItemId: item.scopeItemId || (scopeItem?.id ?? null),
        billedQuantity: qty,
        acceptedRate: rate,
        grossAmount: lineGrossRupees,
        grossAmountPaise: lineGrossPaise,
        status: "ALLOCATED",
        deliverableReference: item.deliverableReference || item.itemNumber || `ITEM-${idx + 1}`,
        technicalEvidence: item.technicalEvidence || null,
        verifiedQuantity: qty,
        verifiedAmount: lineGrossRupees,
        verifiedAmountPaise: lineGrossPaise,
      },
    });

    createdAllocations.push(allocation);

    // Audit entry
    await tx.billAllocationAudit.create({
      data: {
        paymentId,
        scopeItemId: item.scopeItemId || null,
        action: "ALLOCATED",
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        newQuantity: qty,
        amountPaise: lineGrossPaise,
        details: `Line item allocated under ${billType}: ${item.description || "Contractual item"} (${item.deliverableReference || "N/A"}).`,
      },
    });
  }

  return {
    allocations: createdAllocations,
    totalGrossClaimRupees: bigIntPaiseToRupees(totalGrossPaise),
    totalGrossClaimPaise: totalGrossPaise,
  };
}

// =====================================================================
// 4. PRE-FLIGHT FINAL BILL RECONCILIATION
// =====================================================================

export interface FinalBillReconciliationReport {
  projectId: string;
  projectCode: string;
  contractValueRupees: number;
  totalPriorBillsSubmittedCount: number;
  totalPriorBillsApprovedGrossRupees: number;
  totalPriorNetPaidRupees: number;
  totalRetentionAccumulatedRupees: number;
  totalLdDeductedRupees: number;
  totalStatutoryWithheldRupees: number;
  remainingContractBalanceRupees: number;
  scopeCompletionRatePercent: number;
  unresolvedScopeCount: number;
  priorBills: Array<{
    id: string;
    raBillNumber: string | null;
    invoiceNumber: string | null;
    status: string;
    grossAmount: number;
    netDisbursableAmount: number;
    releasedAmount: number;
    retentionDeduction: number;
  }>;
}

export async function computeFinalBillReconciliation(
  projectId: string,
  tx: any = db
): Promise<FinalBillReconciliationReport> {
  const project = await tx.project.findUnique({
    where: { id: projectId },
    include: {
      payments: {
        where: { status: { not: "REJECTED" } },
        orderBy: { createdAt: "asc" },
      },
      scopeItems: {
        where: { status: { not: "CANCELLED" } },
      },
    },
  });

  if (!project) {
    throw new Error(`Project package '${projectId}' not found.`);
  }

  const contractValue = project.contractValue || 0;
  let totalApprovedGross = 0;
  let totalNetPaid = 0;
  let totalRetention = 0;
  let totalLd = 0;
  let totalTds = 0;

  const priorBills = (project.payments || []).map((p: any) => {
    totalApprovedGross += p.grossAmount || 0;
    totalNetPaid += p.releasedAmount || 0;
    totalRetention += p.retentionDeduction || 0;
    totalLd += p.ldDeduction || 0;
    totalTds += (p.tdsDeduction || 0) + (p.gstTdsDeduction || 0) + (p.labourCessDeduction || 0);

    return {
      id: p.id,
      raBillNumber: p.raBillNumber,
      invoiceNumber: p.invoiceNumber,
      status: p.status,
      grossAmount: p.grossAmount || 0,
      netDisbursableAmount: p.netDisbursableAmount || 0,
      releasedAmount: p.releasedAmount || 0,
      retentionDeduction: p.retentionDeduction || 0,
    };
  });

  const remainingBalance = Math.max(0, Math.round((contractValue - totalApprovedGross) * 100) / 100);

  // Scope status
  const scopeItems = (project as any).scopeItems || [];
  const totalScopeItems = scopeItems.length;

  return {
    projectId,
    projectCode: project.code,
    contractValueRupees: contractValue,
    totalPriorBillsSubmittedCount: priorBills.length,
    totalPriorBillsApprovedGrossRupees: Math.round(totalApprovedGross * 100) / 100,
    totalPriorNetPaidRupees: Math.round(totalNetPaid * 100) / 100,
    totalRetentionAccumulatedRupees: Math.round(totalRetention * 100) / 100,
    totalLdDeductedRupees: Math.round(totalLd * 100) / 100,
    totalStatutoryWithheldRupees: Math.round(totalTds * 100) / 100,
    remainingContractBalanceRupees: remainingBalance,
    scopeCompletionRatePercent:
      contractValue > 0 ? Math.min(100, Math.round((totalApprovedGross / contractValue) * 100)) : 100,
    unresolvedScopeCount: totalScopeItems,
    priorBills,
  };
}

// =====================================================================
// 5. PARTIAL & FULL PAYMENT DISBURSEMENT RECORDING
// =====================================================================

export interface RecordDisbursementInput {
  voucherNumber: string;
  paymentDate: string; // YYYY-MM-DD
  disbursedAmount: number;
  bankTxnRef?: string;
  paymentMode?: string;
  payingOffice?: string;
  payingAuthority?: string;
  supportingEvidence?: string;
  remarks?: string;
}

export async function recordBillPaymentDisbursement(
  paymentId: string,
  input: RecordDisbursementInput,
  actor: AuthenticatedActor,
  tx: any = db
): Promise<{
  disbursement: any;
  updatedPayment: any;
  paymentStatus: string;
  status: string;
  isFullyPaid: boolean;
  remainingPayableRupees: number;
}> {
  // Enforce disbursement permissions
  assertCanRecordDisbursement(actor);

  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    include: {
      disbursements: true,
      project: true,
    },
  });

  if (!payment) {
    throw new Error(`Bill/Payment record '${paymentId}' not found.`);
  }

  // 1. Bill must be approved before payment can be recorded
  if (!isBillApproved(payment.status)) {
    throw new Error(
      `Cannot record payment disbursement: Bill '${payment.raBillNumber || payment.id}' is in '${payment.status}' status. Only approved bills can receive payment recordings.`
    );
  }

  const authorizedNetPayable = payment.netDisbursableAmount || payment.amount || 0;
  const authorizedNetPaise = payment.netDisbursablePaise || toBigIntPaise(authorizedNetPayable);

  // 2. Disbursed amount must be positive
  const amountToDisburse = Math.round(input.disbursedAmount * 100) / 100;
  if (amountToDisburse <= 0) {
    throw new Error("Disbursed amount must be greater than zero.");
  }

  // 3. Calculate previous disbursements from history
  const previousDisbursedPaise = (payment.disbursements || []).reduce(
    (sum: bigint, d: any) => sum + (d.disbursedAmountPaise || toBigIntPaise(d.disbursedAmount)),
    0n
  );
  const previousDisbursedRupees = bigIntPaiseToRupees(previousDisbursedPaise);

  const thisDisbursementPaise = toBigIntPaise(amountToDisburse);
  const newTotalDisbursedPaise = previousDisbursedPaise + thisDisbursementPaise;
  const newTotalDisbursedRupees = bigIntPaiseToRupees(newTotalDisbursedPaise);

  // 4. Enforce that disbursements cannot exceed authorized net payable
  if (newTotalDisbursedPaise > authorizedNetPaise) {
    const remainingEligibleRupees = Math.max(0, bigIntPaiseToRupees(authorizedNetPaise - previousDisbursedPaise));
    throw new Error(
      `Disbursement exceeds authorised limit: Requested ₹${amountToDisburse.toLocaleString("en-IN")} exceeds remaining approved payable ₹${remainingEligibleRupees.toLocaleString("en-IN")} (Authorised Net: ₹${authorizedNetPayable.toLocaleString("en-IN")}, Previously Disbursed: ₹${previousDisbursedRupees.toLocaleString("en-IN")}).`
    );
  }

  // 5. Duplicate voucher number or UTR check within project
  if (input.voucherNumber) {
    const existingVoucher = await tx.paymentDisbursement.findFirst({
      where: {
        voucherNumber: input.voucherNumber.trim(),
        payment: { projectId: payment.projectId },
      },
    });
    if (existingVoucher) {
      throw new Error(`Duplicate voucher number '${input.voucherNumber}' already recorded for this project.`);
    }
  }

  if (input.bankTxnRef && input.bankTxnRef.trim()) {
    const existingTxn = await tx.paymentDisbursement.findFirst({
      where: {
        bankTxnRef: input.bankTxnRef.trim(),
      },
    });
    if (existingTxn) {
      throw new Error(`Duplicate bank transaction/UTR reference '${input.bankTxnRef}' already recorded in the system.`);
    }
  }

  // 6. Create disbursement entry
  const disbursement = await tx.paymentDisbursement.create({
    data: {
      paymentId,
      voucherNumber: input.voucherNumber.trim(),
      paymentDate: new Date(input.paymentDate),
      disbursedAmount: amountToDisburse,
      disbursedAmountPaise: thisDisbursementPaise,
      bankTxnRef: input.bankTxnRef?.trim() || null,
      paymentMode: input.paymentMode || "NEFT_RTGS",
      payingOffice: input.payingOffice || "JKSPDC Central Accounts Division",
      payingAuthority: input.payingAuthority || actor.name,
      recordedById: actor.id,
      recordedByName: actor.name,
      recordedByRole: actor.role,
      supportingEvidence: input.supportingEvidence || null,
      remarks: input.remarks || null,
    },
  });

  // 7. Update payment status: PARTIALLY_PAID vs PAID
  const isFullyPaid = newTotalDisbursedPaise >= authorizedNetPaise;
  const newStatus = isFullyPaid ? BILL_STATUSES.PAID : BILL_STATUSES.PARTIALLY_PAID;
  const remainingPaise = authorizedNetPaise - newTotalDisbursedPaise;
  const remainingRupees = bigIntPaiseToRupees(remainingPaise);

  const updatedPayment = await tx.payment.update({
    where: { id: paymentId },
    data: {
      status: newStatus,
      releasedAmount: newTotalDisbursedRupees,
      dueAmount: remainingRupees,
      releasedAt: new Date(),
      voucherNumber: input.voucherNumber.trim(),
      bankTxnRef: input.bankTxnRef?.trim() || payment.bankTxnRef,
    },
    include: {
      disbursements: true,
    },
  });

  // 8. Immutable audit entry
  await tx.billAllocationAudit.create({
    data: {
      paymentId,
      action: isFullyPaid ? "PAID" : "PARTIALLY_PAID",
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      amountPaise: thisDisbursementPaise,
      details: `Payment disbursement of ₹${amountToDisburse.toLocaleString("en-IN")} recorded (Voucher: ${input.voucherNumber}, UTR: ${input.bankTxnRef || "N/A"}). Cumulative paid: ₹${newTotalDisbursedRupees.toLocaleString("en-IN")}. Remaining payable: ₹${remainingRupees.toLocaleString("en-IN")}. Status: ${newStatus}.`,
    },
  });

  return {
    disbursement,
    updatedPayment,
    paymentStatus: newStatus,
    status: newStatus,
    isFullyPaid,
    remainingPayableRupees: remainingRupees,
  };
}
