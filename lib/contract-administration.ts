/**
 * JKSPDC Delivery B4.3: Contract Administration Engine
 *
 * Implements end-to-end contractual governance for awarded Project/Contract Packages:
 * Contractual Dates -> Delay Events -> EOT Requests & Decisions -> LD Assessments & Recoveries
 * -> Variations & Change Orders -> Revised Scope Obligations -> Bank Guarantee Lifecycle.
 */

import { db } from "@/lib/db";
import { toBigIntPaise, bigIntPaiseToRupees, toPaise, toRupees } from "@/lib/financial-precision";
import {
  FinancialSanctionDelegation,
  JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS,
  findActiveDelegation,
} from "@/lib/bill-workflow";
import { addDays, differenceInCalendarDays, parseISO, isValid } from "date-fns";

// =====================================================================
// 1. CONSTANTS & CLASSIFICATIONS
// =====================================================================

export const DELAY_CLASSIFICATIONS = {
  CONTRACTOR_ATTRIBUTABLE: "CONTRACTOR_ATTRIBUTABLE",
  JKSPDC_ATTRIBUTABLE: "JKSPDC_ATTRIBUTABLE",
  FORCE_MAJEURE: "FORCE_MAJEURE",
  CONCURRENT_DELAY: "CONCURRENT_DELAY",
  UNDETERMINED_DISPUTED: "UNDETERMINED_DISPUTED",
} as const;

export type DelayClassification = (typeof DELAY_CLASSIFICATIONS)[keyof typeof DELAY_CLASSIFICATIONS];

export const DELAY_CAUSE_CATEGORIES = {
  WEATHER_FLOOD: "WEATHER_FLOOD",
  SITE_HANDOVER_DELAY: "SITE_HANDOVER_DELAY",
  DESIGN_APPROVAL_DELAY: "DESIGN_APPROVAL_DELAY",
  DRAWING_DELAY: "DRAWING_DELAY",
  MATERIAL_SHORTAGE: "MATERIAL_SHORTAGE",
  CLIENT_INSTRUCTION: "CLIENT_INSTRUCTION",
  FORCE_MAJEURE: "FORCE_MAJEURE",
  UTILITY_SHIFTING: "UTILITY_SHIFTING",
  LABOUR_UNREST: "LABOUR_UNREST",
  OTHER: "OTHER",
} as const;

export const EOT_STATUSES = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  TECHNICAL_REVIEW: "TECHNICAL_REVIEW",
  RECOMMENDED: "RECOMMENDED",
  APPROVED: "APPROVED",
  PARTLY_APPROVED: "PARTLY_APPROVED",
  REJECTED: "REJECTED",
} as const;

export const LD_STATUSES = {
  PROPOSED: "PROPOSED",
  UNDER_SCRUTINY: "UNDER_SCRUTINY",
  HEARING_REPRESENTATION: "HEARING_REPRESENTATION",
  APPROVED: "APPROVED",
  WAIVED: "WAIVED",
  REJECTED: "REJECTED",
} as const;

export const VARIATION_STATUSES = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  TECHNICAL_ASSESSMENT: "TECHNICAL_ASSESSMENT",
  FINANCE_SCRUTINY: "FINANCE_SCRUTINY",
  RECOMMENDED: "RECOMMENDED",
  APPROVED: "APPROVED",
  RATIFIED: "RATIFIED",
  REJECTED: "REJECTED",
} as const;

export const BG_STATUSES = {
  ACTIVE: "ACTIVE",
  EXTENDED: "EXTENDED",
  AMENDED: "AMENDED",
  INVOCATION_PENDING: "INVOCATION_PENDING",
  INVOKED: "INVOKED",
  RELEASE_PENDING: "RELEASE_PENDING",
  RELEASED: "RELEASED",
  EXPIRED: "EXPIRED",
} as const;

export interface AuthenticatedActor {
  id: string;
  name: string;
  role: string;
  email?: string;
  companyId?: string | null;
  financialDelegation?: FinancialSanctionDelegation;
}

// =====================================================================
// 2. AUTHORIZATION & SEGREGATION OF DUTIES SAFEGUARDS
// =====================================================================

/**
 * Asserts whether an actor has authority to approve a contractual decision
 * (EOT approval, LD sanction, Variation approval, BG Invocation, BG Release).
 *
 * Enforces:
 * 1. Contractors and Site Engineers are strictly prohibited from approving contractual decisions.
 * 2. Universal Segregation of Duties: Creator/Submitter cannot approve their own application.
 * 3. Every approver (including NODAL_OFFICER, ADMIN, MANAGEMENT) must have an explicit server-side delegation.
 * 4. Delegation must match the action, scope, financial ceiling, and temporal validity window.
 */
export function assertCanApproveContractDecision(
  actor: AuthenticatedActor,
  action: "APPROVE_EOT" | "APPROVE_LD" | "APPROVE_VARIATION" | "INVOKE_BG" | "RELEASE_BG" | "REDUCE_BG" | "AMEND_BG" | "RENEW_BG",
  context: {
    projectId: string;
    workId?: string | null;
    createdById?: string | null;
    financialImpactRupees?: number;
    approvedLdRupees?: number;
    bgAmountRupees?: number;
  }
): FinancialSanctionDelegation {
  const role = actor.role.toUpperCase();

  // Rule 1: Strict role blocking
  if (role === "CONTRACTOR" || role === "SITE_ENGINEER") {
    throw new Error(`Security violation: Role '${role}' has no legal authority to approve contractual decisions.`);
  }

  // Rule 2: Universal Segregation of Duties
  if (context.createdById && context.createdById === actor.id) {
    throw new Error(
      `Segregation-of-duties violation: User '${actor.name}' cannot approve a contractual request or assessment they personally created or submitted.`
    );
  }

  // Rule 3 & 4: Delegation check
  let delegation: FinancialSanctionDelegation | null =
    actor.financialDelegation || findActiveDelegation(actor);

  if (!delegation) {
    throw new Error(
      `Access denied: No active Delegation of Financial / Contractual Powers found for user '${actor.name}' (${role}). An explicit server-side delegation order is required to execute '${action}'.`
    );
  }

  // Action permitted
  const actionAllowed =
    delegation.permittedActions.includes(action) ||
    delegation.permittedActions.includes("CONTRACT_ADMIN_SANCTION") ||
    delegation.permittedActions.includes("*");

  if (!actionAllowed) {
    throw new Error(
      `Access denied: Delegation '${delegation.delegationOrderRef}' does not permit action '${action}'. Permitted: [${delegation.permittedActions.join(", ")}].`
    );
  }

  // Scope check
  if (
    delegation.scope !== "ALL" &&
    delegation.scope !== context.projectId &&
    (!context.workId || delegation.scope !== context.workId)
  ) {
    throw new Error(
      `Scope violation: Delegation '${delegation.delegationOrderRef}' is restricted to scope '${delegation.scope}' and cannot sanction package '${context.projectId}'.`
    );
  }

  // Temporal validity check
  const now = new Date();
  const validFrom = new Date(delegation.validFrom);
  const validUntil = new Date(delegation.validUntil);

  if (now < validFrom || now > validUntil) {
    throw new Error(
      `Temporal violation: Delegation '${delegation.delegationOrderRef}' is valid from ${validFrom.toISOString().split("T")[0]} to ${validUntil.toISOString().split("T")[0]}. Current date is outside validity period.`
    );
  }

  // Financial ceiling check where applicable
  let checkedAmount = 0;
  if (action === "APPROVE_VARIATION" && context.financialImpactRupees) {
    checkedAmount = Math.abs(context.financialImpactRupees);
  } else if (action === "APPROVE_LD" && context.approvedLdRupees) {
    checkedAmount = context.approvedLdRupees;
  } else if ((action === "INVOKE_BG" || action === "RELEASE_BG" || action === "REDUCE_BG") && context.bgAmountRupees) {
    checkedAmount = context.bgAmountRupees;
  }

  if (
    delegation.maxSanctionLimitRupees > 0 &&
    checkedAmount > delegation.maxSanctionLimitRupees
  ) {
    throw new Error(
      `Ceiling exceeded: Amount (₹${checkedAmount.toLocaleString("en-IN")}) exceeds authorized delegation limit (₹${delegation.maxSanctionLimitRupees.toLocaleString("en-IN")}) under Order '${delegation.delegationOrderRef}'.`
    );
  }

  return delegation;
}

// =====================================================================
// 3. EXTENSION OF TIME (EOT) DATE CALCULATION
// =====================================================================

/**
 * Calculates the revised contractual completion date from the formally approved extension days.
 *
 * Rule: The revised completion date is strictly calculated by adding the approved extension days
 * to the current valid completion date, NOT from the contractor's requested duration.
 */
export function calculateRevisedCompletionDate(
  baseCompletionDate: Date | string,
  approvedExtensionDays: number
): Date {
  const base = typeof baseCompletionDate === "string" ? new Date(baseCompletionDate) : baseCompletionDate;
  if (!isValid(base)) {
    throw new Error("Invalid base contractual completion date provided.");
  }
  const cleanDays = Math.max(0, Math.floor(approvedExtensionDays));
  return addDays(base, cleanDays);
}

// =====================================================================
// 4. LIQUIDATED DAMAGES (LD) ASSESSMENT ENGINE
// =====================================================================

export interface LdCalculationParams {
  contractOriginalCompletionDate: Date | string;
  approvedEotDays: number;
  assessmentDate: Date | string;
  excludedExcusedDays?: number;
  concurrentDelayDays?: number;
  concurrencyTreatment?: "FULL_EXCUSE" | "APPORTIONED" | "DISPUTED_REVIEW" | "NO_EXCUSE";
  concurrencyApportionmentPercent?: number; // e.g. 50% contractor liability
  concurrencyContractBasis?: string;
  concurrencyReasoning?: string;
  applicableLdRateDaily: number;       // e.g. 0.005 (0.5% per week = ~0.000714/day, or configured rate)
  contractualCapPercentage: number;   // e.g. 10.0 (10%)
  contractAuthorisedValueRupees: number;
}

export interface LdCalculationResult {
  effectiveCompletionDate: Date;
  delayDaysTotal: number;
  excludedExcusedDays: number;
  concurrentDelayDays: number;
  concurrencyDeductedDays: number;
  concurrencyTreatment: "FULL_EXCUSE" | "APPORTIONED" | "DISPUTED_REVIEW" | "NO_EXCUSE";
  concurrencyContractBasis: string;
  concurrencyReasoning: string;
  concurrencyReferredForReview: boolean;
  concurrencyDisputeAlert: string | null;
  netLdDelayDays: number;
  calculatedPotentialLdAmount: number;
  calculatedPotentialLdPaise: bigint;
  contractualCapAmount: number;
  isOverdue: boolean;
  rateDescription: string;
}

/**
 * Calculates potential Liquidated Damages exposure from contract terms.
 *
 * Important:
 * - Overdue status produces a POTENTIAL assessment alert.
 * - Potential LD calculation is NOT an approved deduction.
 * - Only an explicit authorized sanction decision produces an approved deduction.
 * - Concurrency rule: Potential LD calculation does NOT mechanically deduct all concurrent delay
 *   days via an assumed universal rule. Disputed or undetermined concurrent delays are referred
 *   for authorized review rather than mechanically deducted from potential LD exposure.
 * - Uses BigInt paise for exact financial precision.
 */
export function calculatePotentialLd(params: LdCalculationParams): LdCalculationResult {
  const origDate = typeof params.contractOriginalCompletionDate === "string"
    ? new Date(params.contractOriginalCompletionDate)
    : params.contractOriginalCompletionDate;

  const assessDate = typeof params.assessmentDate === "string"
    ? new Date(params.assessmentDate)
    : params.assessmentDate;

  const approvedEotDays = Math.max(0, Math.floor(params.approvedEotDays || 0));
  const effectiveCompletionDate = addDays(origDate, approvedEotDays);

  const delayDaysTotal = Math.max(0, differenceInCalendarDays(assessDate, effectiveCompletionDate));
  const excludedExcusedDays = Math.max(0, Math.floor(params.excludedExcusedDays || 0));
  const concurrentDelayDays = Math.max(0, Math.floor(params.concurrentDelayDays || 0));

  // Concurrency handling: Do NOT mechanically deduct all concurrent delay days via an assumed universal rule!
  // Concurrency requires explicit recorded treatment, contract basis, and authorized reasoning.
  let concurrencyTreatment: "FULL_EXCUSE" | "APPORTIONED" | "DISPUTED_REVIEW" | "NO_EXCUSE" =
    params.concurrencyTreatment || (concurrentDelayDays > 0 ? "DISPUTED_REVIEW" : "NO_EXCUSE");
  let concurrencyDeductedDays = 0;
  let concurrencyContractBasis = params.concurrencyContractBasis || "GCC Clause 32 / Concurrency Assessment";
  let concurrencyReasoning = params.concurrencyReasoning || "";
  let concurrencyReferredForReview = false;
  let concurrencyDisputeAlert: string | null = null;

  if (concurrentDelayDays > 0) {
    if (concurrencyTreatment === "FULL_EXCUSE") {
      concurrencyDeductedDays = concurrentDelayDays;
      if (!concurrencyReasoning) {
        concurrencyReasoning = "Full contractor excuse granted under contract terms pursuant to authorized finding.";
      }
    } else if (concurrencyTreatment === "APPORTIONED") {
      const pct = Math.min(100, Math.max(0, params.concurrencyApportionmentPercent ?? 50));
      // Apportioned: contractor liable for pct%, excused for (100 - pct)%
      concurrencyDeductedDays = Math.round(concurrentDelayDays * ((100 - pct) / 100));
      if (!concurrencyReasoning) {
        concurrencyReasoning = `Concurrent delay apportioned: ${pct}% contractor liability, ${100 - pct}% excused (${concurrencyDeductedDays} days deducted).`;
      }
    } else if (concurrencyTreatment === "NO_EXCUSE") {
      concurrencyDeductedDays = 0;
      if (!concurrencyReasoning) {
        concurrencyReasoning = "Concurrent delay disallowed under contract conditions; full contractor liability applied.";
      }
    } else {
      // DISPUTED_REVIEW (default safeguard):
      // Disputed or undetermined concurrent delays MUST be referred for review rather than mechanically deducted from potential LD exposure!
      concurrencyTreatment = "DISPUTED_REVIEW";
      concurrencyDeductedDays = 0;
      concurrencyReferredForReview = true;
      concurrencyDisputeAlert = `${concurrentDelayDays} concurrent delay days disputed/undetermined; referred for authorized review rather than mechanically deducted. Potential exposure remains protected.`;
      if (!concurrencyReasoning) {
        concurrencyReasoning = "Concurrent delays are disputed/undetermined and referred for independent review pursuant to contract provisions; not mechanically deducted from potential LD exposure.";
      }
    }
  }

  const netLdDelayDays = Math.max(0, delayDaysTotal - excludedExcusedDays - concurrencyDeductedDays);

  // Financial precision calculation
  const contractValuePaise = toBigIntPaise(params.contractAuthorisedValueRupees);
  const capPaise = (contractValuePaise * BigInt(Math.round(params.contractualCapPercentage * 100))) / 10000n;
  const contractualCapAmount = bigIntPaiseToRupees(capPaise);

  let calculatedPotentialLdAmount = 0;
  let calculatedPotentialLdPaise = 0n;

  if (netLdDelayDays > 0) {
    // Daily LD amount
    const dailyLdAmount = params.contractAuthorisedValueRupees * params.applicableLdRateDaily;
    const rawTotalLd = netLdDelayDays * dailyLdAmount;
    const cappedLd = Math.min(contractualCapAmount, rawTotalLd);

    calculatedPotentialLdAmount = Math.round(cappedLd * 100) / 100;
    calculatedPotentialLdPaise = toBigIntPaise(calculatedPotentialLdAmount);
  }

  return {
    effectiveCompletionDate,
    delayDaysTotal,
    excludedExcusedDays,
    concurrentDelayDays,
    concurrencyDeductedDays,
    concurrencyTreatment,
    concurrencyContractBasis,
    concurrencyReasoning,
    concurrencyReferredForReview,
    concurrencyDisputeAlert,
    netLdDelayDays,
    calculatedPotentialLdAmount,
    calculatedPotentialLdPaise,
    contractualCapAmount,
    isOverdue: delayDaysTotal > 0,
    rateDescription: `${(params.applicableLdRateDaily * 100).toFixed(4)}% per day (Cap: ${params.contractualCapPercentage}%)`,
  };
}

// =====================================================================
// 5. VARIATION & CHANGE-ORDER FINANCIAL IMPACT ENGINE
// =====================================================================

export interface VariationItemInput {
  scopeItemId?: string;
  itemAction: "ADD_NEW_ITEM" | "REVISE_QUANTITY_RATE" | "OMIT_ITEM";
  itemNumber: string;
  description: string;
  unit?: string;
  originalQuantity?: number;
  revisedQuantity?: number;
  originalRate?: number;
  revisedRate?: number;
  technicalSpecification?: string;
}

export interface EvaluatedVariationItem {
  scopeItemId?: string;
  itemAction: "ADD_NEW_ITEM" | "REVISE_QUANTITY_RATE" | "OMIT_ITEM";
  itemNumber: string;
  description: string;
  unit?: string;
  originalQuantity: number;
  revisedQuantity: number;
  quantityChange: number;
  originalRate: number;
  revisedRate: number;
  effectiveRate: number;
  originalAmount: number;
  revisedAmount: number;
  amountChange: number;
  amountChangePaise: bigint;
  technicalSpecification?: string;
}

/**
 * Evaluates the net financial impact of variation items using BigInt paise precision.
 */
export function evaluateVariationFinancialImpact(items: VariationItemInput[]): {
  evaluatedItems: EvaluatedVariationItem[];
  netFinancialImpactRupees: number;
  netFinancialImpactPaise: bigint;
} {
  let netPaise = 0n;
  const evaluatedItems: EvaluatedVariationItem[] = [];

  for (const item of items) {
    const origQty = item.originalQuantity || 0;
    const revQty = item.itemAction === "OMIT_ITEM" ? 0 : (item.revisedQuantity ?? origQty);
    const qtyChange = revQty - origQty;

    const origRate = item.originalRate || 0;
    const revRate = item.revisedRate ?? origRate;
    const effRate = item.itemAction === "OMIT_ITEM" ? origRate : revRate;

    const origAmount = Math.round(origQty * origRate * 100) / 100;
    const revAmount = Math.round(revQty * effRate * 100) / 100;
    const amountChange = Math.round((revAmount - origAmount) * 100) / 100;

    const origPaise = toBigIntPaise(origAmount);
    const revPaise = toBigIntPaise(revAmount);
    const itemChangePaise = revPaise - origPaise;

    netPaise += itemChangePaise;

    evaluatedItems.push({
      scopeItemId: item.scopeItemId,
      itemAction: item.itemAction,
      itemNumber: item.itemNumber,
      description: item.description,
      unit: item.unit,
      originalQuantity: origQty,
      revisedQuantity: revQty,
      quantityChange: qtyChange,
      originalRate: origRate,
      revisedRate: revRate,
      effectiveRate: effRate,
      originalAmount: origAmount,
      revisedAmount: revAmount,
      amountChange: amountChange,
      amountChangePaise: itemChangePaise,
      technicalSpecification: item.technicalSpecification,
    });
  }

  const netFinancialImpactRupees = bigIntPaiseToRupees(netPaise);

  return {
    evaluatedItems,
    netFinancialImpactRupees,
    netFinancialImpactPaise: netPaise,
  };
}

// =====================================================================
// 6. BANK GUARANTEE LIFECYCLE & STATUS COMPUTATION
// =====================================================================

export interface BankGuaranteeStatusEvaluation {
  status: string;
  isExpired: boolean;
  isExpiringSoon30Days: boolean;
  isClaimPeriodActive: boolean;
  daysToExpiry: number;
  daysToClaimExpiry: number | null;
  activeAmountRupees: number;
}

/**
 * Evaluates bank guarantee validity, claim periods, and active amounts.
 * Rule: Expiry alerts NEVER automatically invoke or release a guarantee.
 */
export function evaluateBankGuaranteeStatus(bg: {
  amount: number;
  originalAmount?: number | null;
  expiryDate: Date | string;
  claimExpiryDate?: Date | string | null;
  status: string;
  invokedAmount?: number | null;
  releasedAmount?: number | null;
}): BankGuaranteeStatusEvaluation {
  const now = new Date();
  const expiry = typeof bg.expiryDate === "string" ? new Date(bg.expiryDate) : bg.expiryDate;
  const claimExpiry = bg.claimExpiryDate
    ? typeof bg.claimExpiryDate === "string"
      ? new Date(bg.claimExpiryDate)
      : bg.claimExpiryDate
    : null;

  const daysToExpiry = differenceInCalendarDays(expiry, now);
  const daysToClaimExpiry = claimExpiry ? differenceInCalendarDays(claimExpiry, now) : null;

  const isExpired = daysToExpiry < 0;
  const isExpiringSoon30Days = daysToExpiry >= 0 && daysToExpiry <= 30;
  const isClaimPeriodActive = isExpired && daysToClaimExpiry !== null && daysToClaimExpiry >= 0;

  // Compute remaining active secured amount
  const invoked = bg.invokedAmount || 0;
  const released = bg.releasedAmount || 0;
  const activeAmountRupees = Math.max(0, bg.amount - invoked - released);

  let computedStatus = bg.status;
  if (bg.status === "ACTIVE" || bg.status === "EXTENDED" || bg.status === "AMENDED") {
    if (activeAmountRupees === 0 && released > 0) {
      computedStatus = "RELEASED";
    } else if (activeAmountRupees === 0 && invoked > 0) {
      computedStatus = "INVOKED";
    } else if (isExpired && (!claimExpiry || daysToClaimExpiry! < 0)) {
      computedStatus = "EXPIRED";
    }
  }

  return {
    status: computedStatus,
    isExpired,
    isExpiringSoon30Days,
    isClaimPeriodActive,
    daysToExpiry,
    daysToClaimExpiry,
    activeAmountRupees,
  };
}

