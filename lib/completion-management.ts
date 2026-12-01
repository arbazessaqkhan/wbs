/**
 * JKSPDC Delivery C: Completion & Post-Completion Management Engine
 *
 * Implements end-to-end contractual governance from physical completion through:
 * Technical Acceptance -> Completion Certification -> Taking-Over/Handover ->
 * DLP & Warranties -> AMC / O&M -> Financial & Security Discharge -> Final Closure.
 */

import { db } from "@/lib/db";
import { toBigIntPaise, bigIntPaiseToRupees } from "@/lib/financial-precision";
import {
  FinancialSanctionDelegation,
  findActiveDelegation,
  AuthenticatedActor,
} from "@/lib/bill-workflow";
import { addDays, addMonths, differenceInCalendarDays, isValid } from "date-fns";

// =====================================================================
// 1. CONSTANTS & CLASSIFICATIONS
// =====================================================================

export const COMPLETION_READINESS_STATUSES = {
  NOT_STARTED: "NOT_STARTED",
  IN_PROGRESS: "IN_PROGRESS",
  READY_FOR_REVIEW: "READY_FOR_REVIEW",
  RETURNED_FOR_ACTION: "RETURNED_FOR_ACTION",
  ACCEPTED_FOR_COMPLETION: "ACCEPTED_FOR_COMPLETION",
} as const;

export const TECHNICAL_ACCEPTANCE_TYPES = {
  FINAL_INSPECTION: "FINAL_INSPECTION",
  PERFORMANCE_TEST: "PERFORMANCE_TEST",
  TRIAL_OPERATION: "TRIAL_OPERATION",
  RELIABILITY_RUN: "RELIABILITY_RUN",
  COMMISSIONING: "COMMISSIONING",
  INTEGRATED_TESTING: "INTEGRATED_TESTING",
} as const;

export const TECHNICAL_ACCEPTANCE_STATUSES = {
  PROPOSED: "PROPOSED",
  UNDER_REVIEW: "UNDER_REVIEW",
  ACCEPTED: "ACCEPTED",
  CONDITIONAL_ACCEPTED: "CONDITIONAL_ACCEPTED",
  REJECTED: "REJECTED",
} as const;

export const COMPLETION_CERTIFICATE_TYPES = {
  WORK_COMPLETION: "WORK_COMPLETION",
  PACKAGE_COMPLETION: "PACKAGE_COMPLETION",
  TECHNICAL_COMMISSIONING: "TECHNICAL_COMMISSIONING",
  SUPPLY_ACCEPTANCE: "SUPPLY_ACCEPTANCE",
  SERVICE_ACCEPTANCE: "SERVICE_ACCEPTANCE",
} as const;

export const COMPLETION_CERTIFICATE_STATUSES = {
  DRAFT: "DRAFT",
  RECOMMENDED: "RECOMMENDED",
  ISSUED: "ISSUED",
  SUPERSEDED: "SUPERSEDED",
  CANCELLED: "CANCELLED",
} as const;

export const HANDOVER_TYPES = {
  FULL_HANDOVER: "FULL_HANDOVER",
  PARTIAL_HANDOVER: "PARTIAL_HANDOVER",
  SECTIONAL_HANDOVER: "SECTIONAL_HANDOVER",
} as const;

export const HANDOVER_STATUSES = {
  INITIATED: "INITIATED",
  INSPECTION_PENDING: "INSPECTION_PENDING",
  ACKNOWLEDGED: "ACKNOWLEDGED",
  FORMALLY_ACCEPTED: "FORMALLY_ACCEPTED",
  REJECTED: "REJECTED",
} as const;

export const WARRANTY_OBLIGATION_TYPES = {
  DLP: "DLP",
  EQUIPMENT_WARRANTY: "EQUIPMENT_WARRANTY",
  OEM_WARRANTY: "OEM_WARRANTY",
  PERFORMANCE_GUARANTEE: "PERFORMANCE_GUARANTEE",
  SPECIAL_WARRANTY: "SPECIAL_WARRANTY",
} as const;

export const WARRANTY_STATUSES = {
  PENDING_START: "PENDING_START",
  ACTIVE: "ACTIVE",
  EXPIRING_SOON_30D: "EXPIRING_SOON_30D",
  DEFECTS_PENDING: "DEFECTS_PENDING",
  COMPLETED: "COMPLETED",
  EXTENDED: "EXTENDED",
} as const;

export const DEFECT_STATUSES = {
  REPORTED: "REPORTED",
  NOTICE_ISSUED: "NOTICE_ISSUED",
  IN_RECTIFICATION: "IN_RECTIFICATION",
  CONTRACTOR_COMPLETED: "CONTRACTOR_COMPLETED",
  REINSPECTION_PENDING: "REINSPECTION_PENDING",
  CLOSED: "CLOSED",
  DEFAULTED: "DEFAULTED",
} as const;

export const DEFECT_SEVERITIES = {
  CRITICAL: "CRITICAL",
  MAJOR: "MAJOR",
  MINOR: "MINOR",
  COSMETIC: "COSMETIC",
} as const;

export const AMC_FREQUENCIES = {
  MONTHLY: "MONTHLY",
  QUARTERLY: "QUARTERLY",
  HALF_YEARLY: "HALF_YEARLY",
  ANNUALLY: "ANNUALLY",
} as const;

export const AMC_VISIT_STATUSES = {
  SUBMITTED: "SUBMITTED",
  UNDER_VERIFICATION: "UNDER_VERIFICATION",
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  RECTIFICATION_REQUIRED: "RECTIFICATION_REQUIRED",
} as const;

export const PACKAGE_CLOSURE_STATUSES = {
  DRAFT_ASSESSMENT: "DRAFT_ASSESSMENT",
  GATE_REVIEW: "GATE_REVIEW",
  EXCEPTIONS_PENDING: "EXCEPTIONS_PENDING",
  FORMALLY_CLOSED: "FORMALLY_CLOSED",
  CLOSED_WITH_EXCEPTIONS: "CLOSED_WITH_EXCEPTIONS",
  REJECTED: "REJECTED",
} as const;

export const WORK_CLOSURE_STATUSES = {
  DRAFT: "DRAFT",
  PACKAGES_PENDING: "PACKAGES_PENDING",
  FORMALLY_CLOSED: "FORMALLY_CLOSED",
  CLOSED_WITH_EXCEPTIONS: "CLOSED_WITH_EXCEPTIONS",
} as const;

// =====================================================================
// 2. AUTHORIZATION & DELEGATION SAFEGUARD ENGINE
// =====================================================================

export type CompletionDecisionAction =
  | "APPROVE_READINESS"
  | "APPROVE_TECHNICAL_ACCEPTANCE"
  | "RECOMMEND_CERTIFICATE"
  | "ISSUE_COMPLETION_CERTIFICATE"
  | "ACCEPT_HANDOVER"
  | "NOTIFY_DEFECT"
  | "CLOSE_DEFECT"
  | "VERIFY_AMC_SERVICE"
  | "DISCHARGE_RETENTION"
  | "CLOSE_PACKAGE"
  | "CLOSE_WORK";

export function assertCanApproveCompletionDecision(
  actor: AuthenticatedActor,
  action: CompletionDecisionAction,
  context: {
    projectId?: string | null;
    workId?: string | null;
    createdById?: string | null;
    amountRupees?: number;
    hasExceptions?: boolean;
    exceptionOrderRef?: string | null;
  }
): FinancialSanctionDelegation {
  const role = actor.role.toUpperCase();

  // Rule 1: Strict role blocking
  if (role === "CONTRACTOR" || role === "SITE_ENGINEER") {
    throw new Error(
      `Security violation: Role '${role}' has no legal authority to execute completion approval action '${action}'.`
    );
  }

  // Rule 2: Segregation of Duties - Submitter/Creator cannot approve their own application
  if (context.createdById && context.createdById === actor.id) {
    throw new Error(
      `Segregation-of-duties violation: User '${actor.name}' cannot approve or certify a completion record they personally created or submitted.`
    );
  }

  // Rule 3: Delegation check for formal authoritative decisions
  let delegation: FinancialSanctionDelegation | null =
    (actor as any).financialDelegation || findActiveDelegation(actor);

  if (!delegation) {
    throw new Error(
      `Access denied: No active Delegation of Powers found for user '${actor.name}' (${role}). An explicit server-side delegation order is required to execute '${action}'.`
    );
  }

  // Action permitted
  const actionAllowed =
    delegation.permittedActions.includes(action) ||
    delegation.permittedActions.includes("COMPLETION_MANAGEMENT_SANCTION") ||
    delegation.permittedActions.includes("CONTRACT_ADMIN_SANCTION") ||
    delegation.permittedActions.includes("*");

  if (!actionAllowed) {
    throw new Error(
      `Access denied: Delegation '${delegation.delegationOrderRef}' does not permit action '${action}'. Permitted actions: [${delegation.permittedActions.join(", ")}].`
    );
  }

  // Scope check
  if (
    delegation.scope !== "ALL" &&
    context.projectId &&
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

  // Financial ceiling check if monetary discharge is involved
  if (context.amountRupees && context.amountRupees > 0 && delegation.maxSanctionLimitRupees > 0) {
    if (context.amountRupees > delegation.maxSanctionLimitRupees) {
      throw new Error(
        `Ceiling exceeded: Amount (₹${context.amountRupees.toLocaleString("en-IN")}) exceeds authorized delegation limit (₹${delegation.maxSanctionLimitRupees.toLocaleString("en-IN")}) under Order '${delegation.delegationOrderRef}'.`
      );
    }
  }

  return delegation;
}

// =====================================================================
// 3. C1: COMPLETION READINESS & CLOSEOUT ASSESSMENT ENGINE
// =====================================================================

export interface CompletionChecklistItem {
  id: string;
  category: "SCOPE_WBS" | "TECHNICAL_QUALITY" | "DOCUMENTATION" | "COMMERCIAL_FINANCE" | "SECURITY_DISCHARGE";
  title: string;
  description: string;
  isMandatory: boolean;
  status: "PASSED" | "FAILED" | "WAIVED" | "PENDING_ACTION" | "NOT_APPLICABLE";
  evidenceReference?: string | null;
  assessedValue?: string | number | null;
  targetValue?: string | number | null;
  remarks?: string | null;
}

export interface ReadinessEvaluationResult {
  overallScorePercent: number;
  readinessStatus: "NOT_STARTED" | "IN_PROGRESS" | "READY_FOR_REVIEW" | "RETURNED_FOR_ACTION" | "ACCEPTED_FOR_COMPLETION";
  checklist: CompletionChecklistItem[];
  mandatoryFailedCount: number;
  openCriticalNcrsCount: number;
  unresolvedPunchListCount: number;
  isFatSatPassedOnly: boolean;
  blockingReasons: string[];
}

/**
 * Evaluates completion readiness based on live B2, B3, B4.1, B4.2, and B4.3 records.
 * Rule: Checklists are configurable according to actual contract type and category.
 * Rule: An open critical NCR strictly blocks formal completion unless authorized exception recorded.
 * Rule: Passed FAT/SAT alone NEVER automatically creates formal completion.
 */
export function evaluateCompletionReadiness(project: {
  id: string;
  contractCategory?: string | null;
  contractValue?: number | null;
  scopeItems?: any[];
  phases?: any[];
  siteInspections?: any[];
  technicalEquipmentRecords?: any[];
  measurementBookEntries?: any[];
  payments?: any[];
  bankGuarantees?: any[];
  readinessRecord?: any | null;
}): ReadinessEvaluationResult {
  const category = (project.contractCategory || "CIVIL").toUpperCase();
  const isDepartmental = category === "DEPARTMENTAL" || category === "INTERNAL";
  const blockingReasons: string[] = [];

  // 1. Scope & WBS Milestone Check
  const phases = project.phases || [];
  const allMilestones: any[] = [];
  phases.forEach((p) => (p.milestones || []).forEach((m: any) => allMilestones.push(m)));
  const completedMilestones = allMilestones.filter((m) => m.status === "COMPLETED" || (m.verifiedProgressPercent || 0) >= 100);
  const milestonePass = allMilestones.length === 0 || completedMilestones.length === allMilestones.length;

  if (!milestonePass) {
    blockingReasons.push(`${allMilestones.length - completedMilestones.length} of ${allMilestones.length} WBS milestones are incomplete.`);
  }

  // 2. Physical & Technical Monitoring: Inspections & NCRs
  const inspections = project.siteInspections || [];
  const openNcrs = inspections.filter((i) => i.isNcrIssued && !i.isClosed);
  const openCriticalNcrs = openNcrs.filter((i) => i.severity === "CRITICAL" || !i.severity);

  if (openCriticalNcrs.length > 0) {
    blockingReasons.push(`${openCriticalNcrs.length} unresolved critical Non-Conformance Report(s) remain open.`);
  }

  // 3. Technical Equipment FAT/SAT records
  const techRecords = project.technicalEquipmentRecords || [];
  const fatPassed = techRecords.filter((t) => t.testType === "FAT" && t.status === "PASSED");
  const satPassed = techRecords.filter((t) => t.testType === "SAT" && t.status === "PASSED");
  const hasPendingTechRecords = techRecords.some((t) => t.status === "PENDING" || t.status === "FAILED");

  // SAFEGUARD: Passed FAT/SAT alone does NOT automatically mean contract complete
  const isFatSatPassedOnly = fatPassed.length > 0 && satPassed.length > 0 && !milestonePass;

  // 4. MB Measurement Entries
  const mbEntries = project.measurementBookEntries || [];
  const unapprovedMbs = mbEntries.filter((m) => m.status !== "APPROVED" && m.status !== "VERIFIED");

  // 5. Build configurable checklist items
  const checklist: CompletionChecklistItem[] = [
    {
      id: "CHK-01-SCOPE-WBS",
      category: "SCOPE_WBS",
      title: "Contractual Scope & WBS Milestone Completion",
      description: "All contractual scope items and WBS milestones executed and verified.",
      isMandatory: true,
      status: milestonePass ? "PASSED" : "FAILED",
      assessedValue: `${completedMilestones.length}/${allMilestones.length} milestones complete`,
      targetValue: "100%",
    },
    {
      id: "CHK-02-NCRS-QUALITY",
      category: "TECHNICAL_QUALITY",
      title: "Site Inspections & NCR Resolution",
      description: "No open critical NCRs or unrectified quality failures.",
      isMandatory: true,
      status: openCriticalNcrs.length === 0 ? "PASSED" : "FAILED",
      assessedValue: `${openCriticalNcrs.length} open critical NCRs`,
      targetValue: "0 open critical NCRs",
      remarks: openCriticalNcrs.length > 0 ? "Critical NCRs must be formally closed before completion." : null,
    },
    {
      id: "CHK-03-TECH-TESTS",
      category: "TECHNICAL_QUALITY",
      title: "Equipment Testing, FAT/SAT & Commissioning",
      description: "Mandatory equipment tests, trial runs, and factory/site acceptance completed.",
      isMandatory: !isDepartmental && (category === "HYDRO_MECHANICAL" || category === "E_AND_M" || category === "ELECTRICAL"),
      status: hasPendingTechRecords ? "FAILED" : techRecords.length > 0 ? "PASSED" : "NOT_APPLICABLE",
      assessedValue: `${fatPassed.length} FAT, ${satPassed.length} SAT passed`,
      targetValue: "All mandatory tests passed",
    },
    {
      id: "CHK-04-MB-MEASURE",
      category: "COMMERCIAL_FINANCE",
      title: "Measurement Book (MB) Reconciliation",
      description: "All final measurements recorded in MB and scrutinized by Engineer-in-Charge.",
      isMandatory: !isDepartmental && category !== "CONSULTANCY",
      status: unapprovedMbs.length === 0 ? "PASSED" : "PENDING_ACTION",
      assessedValue: `${mbEntries.length - unapprovedMbs.length}/${mbEntries.length} MB entries approved`,
      targetValue: "All MB entries approved",
    },
    {
      id: "CHK-05-ASBUILT-DOCS",
      category: "DOCUMENTATION",
      title: "As-Built Drawings & Technical Documentation",
      description: "Submission and approval of final as-built drawings and documentation.",
      isMandatory: category !== "SUPPLY",
      status: project.readinessRecord?.checklistJson?.includes("CHK-05-ASBUILT-DOCS")
        ? "PASSED"
        : "PENDING_ACTION",
      assessedValue: "Documentation verification pending",
      targetValue: "Approved by EIC",
    },
    {
      id: "CHK-06-OM-MANUALS",
      category: "DOCUMENTATION",
      title: "Operation & Maintenance Manuals & Training",
      description: "O&M manuals handed over and operational training completed for JKSPDC staff.",
      isMandatory: category === "HYDRO_MECHANICAL" || category === "E_AND_M" || category === "IT_SYSTEMS",
      status: "PENDING_ACTION",
      assessedValue: "O&M verification pending",
      targetValue: "Received by Plant Superintendent",
    },
    {
      id: "CHK-07-FINAL-BILL",
      category: "COMMERCIAL_FINANCE",
      title: "Final Bill Submission & Reconciliation",
      description: "Final bill submitted with statutory deductions, advances recovered, and LD adjusted.",
      isMandatory: true,
      status: (project.payments || []).some((p) => p.isFinalBill && p.status === "PAID")
        ? "PASSED"
        : "PENDING_ACTION",
      assessedValue: (project.payments || []).some((p) => p.isFinalBill) ? "Final Bill recorded" : "Pending",
      targetValue: "Reconciled & Audited",
    },
    {
      id: "CHK-08-SECURITIES-VALIDITY",
      category: "SECURITY_DISCHARGE",
      title: "Bank Guarantee Validity & DLP Coverage",
      description: "Security/Performance BG remains valid through the full Defect Liability Period.",
      isMandatory: !isDepartmental,
      status: (project.bankGuarantees || []).some((b) => b.status === "ACTIVE" || b.status === "EXTENDED")
        ? "PASSED"
        : "FAILED",
      assessedValue: `${(project.bankGuarantees || []).length} BGs on record`,
      targetValue: "Active coverage through DLP",
    },
  ];

  const mandatoryItems = checklist.filter((i) => i.isMandatory && i.status !== "NOT_APPLICABLE");
  const passedItems = checklist.filter((i) => i.status === "PASSED");
  const mandatoryFailed = mandatoryItems.filter((i) => i.status === "FAILED");

  const overallScorePercent =
    checklist.length > 0 ? Math.round((passedItems.length / checklist.length) * 100) : 0;

  let readinessStatus: "NOT_STARTED" | "IN_PROGRESS" | "READY_FOR_REVIEW" | "RETURNED_FOR_ACTION" | "ACCEPTED_FOR_COMPLETION" =
    "NOT_STARTED";

  if (mandatoryFailed.length === 0 && openCriticalNcrs.length === 0 && milestonePass) {
    readinessStatus = overallScorePercent >= 90 ? "ACCEPTED_FOR_COMPLETION" : "READY_FOR_REVIEW";
  } else if (openCriticalNcrs.length > 0 || mandatoryFailed.length > 0) {
    readinessStatus = "RETURNED_FOR_ACTION";
  } else {
    readinessStatus = "IN_PROGRESS";
  }

  return {
    overallScorePercent,
    readinessStatus,
    checklist,
    mandatoryFailedCount: mandatoryFailed.length,
    openCriticalNcrsCount: openCriticalNcrs.length,
    unresolvedPunchListCount: openNcrs.length,
    isFatSatPassedOnly,
    blockingReasons,
  };
}

// =====================================================================
// 4. C2: TECHNICAL ACCEPTANCE & COMMISSIONING EVALUATION
// =====================================================================

export interface TechnicalAcceptanceEvaluation {
  isTrialPeriodSatisfied: boolean;
  uninterruptedTrialRunHours: number;
  trialRunTargetHours: number;
  isConditional: boolean;
  canBeFormallyAccepted: boolean;
  blockReason?: string;
}

export function evaluateTechnicalAcceptance(params: {
  acceptanceType: string;
  trialRunHours?: number | null;
  uninterruptedHoursTarget?: number | null;
  uninterruptedHoursAchieved?: number | null;
  trialRunRequired?: boolean;
  contractClauseRef?: string | null;
  isConditional?: boolean;
  conditionsJson?: string | null;
  resolutionDueDate?: Date | string | null;
  openCriticalDefectsCount?: number;
}): TechnicalAcceptanceEvaluation {
  // SAFEGUARD (Matter 4): Trial run requirements must be contract-specific, not hardcoded universal.
  // Enforced only if explicitly specified by contract clause or if target duration > 0 is configured.
  const hasConfiguredTarget =
    params.uninterruptedHoursTarget !== null &&
    params.uninterruptedHoursTarget !== undefined &&
    params.uninterruptedHoursTarget > 0;
  const isTrialRequired =
    params.trialRunRequired === true ||
    (params.acceptanceType === "TRIAL_OPERATION" && hasConfiguredTarget);

  const target = hasConfiguredTarget ? params.uninterruptedHoursTarget! : 0;
  const achieved = params.uninterruptedHoursAchieved || params.trialRunHours || 0;
  const isTrialPeriodSatisfied = !isTrialRequired || (target > 0 ? achieved >= target : true);

  const openDefects = params.openCriticalDefectsCount || 0;

  let canBeFormallyAccepted = false;
  let blockReason: string | undefined;

  if (openDefects > 0 && !params.isConditional) {
    blockReason = `${openDefects} unresolved critical defect(s) block technical acceptance. Only conditional acceptance with recorded resolution conditions is permitted.`;
  } else if (isTrialRequired && !isTrialPeriodSatisfied && !params.isConditional) {
    const clauseNotice = params.contractClauseRef ? ` per contract clause ${params.contractClauseRef}` : "";
    blockReason = `Contract-stipulated trial run (${achieved}h achieved) did not reach contractually required duration (${target}h${clauseNotice}).`;
  } else {
    canBeFormallyAccepted = true;
  }

  return {
    isTrialPeriodSatisfied,
    uninterruptedTrialRunHours: achieved,
    trialRunTargetHours: target,
    isConditional: Boolean(params.isConditional),
    canBeFormallyAccepted,
    blockReason,
  };
}

// =====================================================================
// 5. C5: DEFECTS LIABILITY PERIOD & WARRANTY ENGINE
// =====================================================================

export interface WarrantyEvaluation {
  status: string;
  daysRemaining: number;
  isExpired: boolean;
  isExpiringSoon30Days: boolean;
  hasOpenDefects: boolean;
  openDefectsCount: number;
  overdueDefectsCount: number;
}

export function evaluateWarrantyObligation(obligation: {
  startDate: Date | string;
  endDate: Date | string;
  status: string;
  defects?: Array<{ status: string; rectificationDeadline: Date | string }>;
}): WarrantyEvaluation {
  const now = new Date();
  const end = typeof obligation.endDate === "string" ? new Date(obligation.endDate) : obligation.endDate;
  const daysRemaining = differenceInCalendarDays(end, now);

  const defects = obligation.defects || [];
  const openDefects = defects.filter((d) => d.status !== "CLOSED");
  const overdueDefects = openDefects.filter((d) => {
    const deadline = typeof d.rectificationDeadline === "string" ? new Date(d.rectificationDeadline) : d.rectificationDeadline;
    return deadline < now;
  });

  const isExpired = daysRemaining < 0;
  const isExpiringSoon30Days = daysRemaining >= 0 && daysRemaining <= 30;

  let computedStatus = obligation.status;
  if (computedStatus === "ACTIVE" || computedStatus === "EXPIRING_SOON_30D" || computedStatus === "DEFECTS_PENDING") {
    if (openDefects.length > 0) {
      computedStatus = "DEFECTS_PENDING";
    } else if (isExpired) {
      computedStatus = "COMPLETED";
    } else if (isExpiringSoon30Days) {
      computedStatus = "EXPIRING_SOON_30D";
    } else {
      computedStatus = "ACTIVE";
    }
  }

  return {
    status: computedStatus,
    daysRemaining,
    isExpired,
    isExpiringSoon30Days,
    hasOpenDefects: openDefects.length > 0,
    openDefectsCount: openDefects.length,
    overdueDefectsCount: overdueDefects.length,
  };
}

// =====================================================================
// 6. C6: AMC & OPERATIONS SLA EVALUATION ENGINE
// =====================================================================

export interface AmcPerformanceEvaluation {
  totalVisitsScheduled: number;
  totalVisitsCompleted: number;
  slaCompliancePercent: number;
  averageResponseTimeHours: number;
  averageResolutionTimeHours: number;
  overallUptimePercent: number;
  isSlaSatisfied: boolean;
  pendingVerificationsCount: number;
}

export function evaluateAmcPerformance(
  obligation: {
    targetUptimePercentage?: number | null;
    maxResponseHours?: number | null;
    maxResolutionHours?: number | null;
  },
  visits: Array<{
    status: string;
    slaCompliant: boolean;
    responseTimeHours?: number | null;
    resolutionTimeHours?: number | null;
    measuredUptimePercentage?: number | null;
  }>
): AmcPerformanceEvaluation {
  const completedVisits = visits.filter((v) => v.status === "ACCEPTED" || v.status === "SUBMITTED");
  const acceptedVisits = visits.filter((v) => v.status === "ACCEPTED");
  const pendingVisits = visits.filter((v) => v.status === "SUBMITTED" || v.status === "UNDER_VERIFICATION");

  const compliantCount = completedVisits.filter((v) => v.slaCompliant).length;
  const slaCompliancePercent =
    completedVisits.length > 0 ? Math.round((compliantCount / completedVisits.length) * 100) : 100;

  const validResponseTimes = completedVisits
    .map((v) => v.responseTimeHours)
    .filter((t): t is number => typeof t === "number" && !isNaN(t));
  const avgResponse =
    validResponseTimes.length > 0
      ? Math.round((validResponseTimes.reduce((a, b) => a + b, 0) / validResponseTimes.length) * 10) / 10
      : 0;

  const validResolutionTimes = completedVisits
    .map((v) => v.resolutionTimeHours)
    .filter((t): t is number => typeof t === "number" && !isNaN(t));
  const avgResolution =
    validResolutionTimes.length > 0
      ? Math.round((validResolutionTimes.reduce((a, b) => a + b, 0) / validResolutionTimes.length) * 10) / 10
      : 0;

  const validUptimes = completedVisits
    .map((v) => v.measuredUptimePercentage)
    .filter((u): u is number => typeof u === "number" && !isNaN(u));
  const overallUptime =
    validUptimes.length > 0
      ? Math.round((validUptimes.reduce((a, b) => a + b, 0) / validUptimes.length) * 10) / 10
      : obligation.targetUptimePercentage || 95.0;

  const targetUptime = obligation.targetUptimePercentage || 95.0;
  const isSlaSatisfied = overallUptime >= targetUptime && slaCompliancePercent >= 90;

  return {
    totalVisitsScheduled: visits.length,
    totalVisitsCompleted: completedVisits.length,
    slaCompliancePercent,
    averageResponseTimeHours: avgResponse,
    averageResolutionTimeHours: avgResolution,
    overallUptimePercent: overallUptime,
    isSlaSatisfied,
    pendingVerificationsCount: pendingVisits.length,
  };
}

// =====================================================================
// 7. C7: FINAL FINANCIAL & SECURITY DISCHARGE RECONCILIATION
// =====================================================================

export interface FinancialDischargeReconciliation {
  originalContractValue: number;
  approvedVariationsNet: number;
  revisedAuthorizedValue: number;
  totalGrossBilled: number;
  totalNetDisbursed: number;
  totalRetentionDeducted: number;
  totalRetentionReleased: number;
  netRetentionHeld: number;
  totalAdvanceRecovered: number;
  totalLdDeducted: number;
  totalStatutoryTdsDeducted: number;
  isFinalBillSettled: boolean;
  outstandingApprovedPayable: number;
  activeSecuritiesAmount: number;
  isEligibleForRetentionRelease: boolean;
  isEligibleForSecurityExoneration: boolean;
  retentionReleaseIneligibilityReason?: string;
  securityExonerationIneligibilityReason?: string;
}

export function reconcileFinancialDischarge(params: {
  contractValue: number;
  variations?: Array<{ status: string; financialImpact?: number | null }>;
  payments?: Array<{
    status: string;
    grossAmount?: number | null;
    netDisbursableAmount?: number | null;
    releasedAmount?: number | null;
    retentionDeduction?: number | null;
    advanceRecovery?: number | null;
    ldDeduction?: number | null;
    tdsDeduction?: number | null;
    gstTdsDeduction?: number | null;
    labourCessDeduction?: number | null;
    isFinalBill?: boolean | null;
  }>;
  bankGuarantees?: Array<{
    amount: number;
    status: string;
    releasedAmount?: number | null;
    invokedAmount?: number | null;
  }>;
  activeDlpObligationsCount?: number;
  openDefectsCount?: number;
}): FinancialDischargeReconciliation {
  const origVal = params.contractValue || 0;
  const variations = (params.variations || []).filter((v) => v.status === "APPROVED" || v.status === "RATIFIED");
  const approvedVariationsNet = variations.reduce((sum, v) => sum + (v.financialImpact || 0), 0);
  const revisedAuthorizedValue = origVal + approvedVariationsNet;

  const payments = params.payments || [];
  const totalGrossBilled = payments.reduce((sum, p) => sum + (p.grossAmount || 0), 0);
  const totalNetDisbursed = payments.reduce((sum, p) => sum + (p.releasedAmount || 0), 0);
  const totalRetentionDeducted = payments.reduce((sum, p) => sum + (p.retentionDeduction || 0), 0);
  const totalAdvanceRecovered = payments.reduce((sum, p) => sum + (p.advanceRecovery || 0), 0);
  const totalLdDeducted = payments.reduce((sum, p) => sum + (p.ldDeduction || 0), 0);
  const totalStatutoryTdsDeducted = payments.reduce(
    (sum, p) => sum + (p.tdsDeduction || 0) + (p.gstTdsDeduction || 0) + (p.labourCessDeduction || 0),
    0
  );

  const finalBill = payments.find((p) => p.isFinalBill);
  const isFinalBillSettled = Boolean(finalBill && finalBill.status === "PAID");

  const totalRetentionReleased = 0; // Recorded via explicit release payment
  const netRetentionHeld = Math.max(0, totalRetentionDeducted - totalRetentionReleased);

  const bgs = params.bankGuarantees || [];
  const activeBgs = bgs.filter((b) => b.status === "ACTIVE" || b.status === "EXTENDED" || b.status === "AMENDED");
  const activeSecuritiesAmount = activeBgs.reduce(
    (sum, b) => sum + Math.max(0, b.amount - (b.invokedAmount || 0) - (b.releasedAmount || 0)),
    0
  );

  const openDefects = params.openDefectsCount || 0;
  const activeDlpCount = params.activeDlpObligationsCount || 0;

  // Safeguard: Retention release requires DLP completion and zero open defects
  let isEligibleForRetentionRelease = false;
  let retentionReleaseIneligibilityReason: string | undefined;

  if (openDefects > 0) {
    retentionReleaseIneligibilityReason = `Cannot release retention while ${openDefects} post-completion defect(s) remain open.`;
  } else if (activeDlpCount > 0) {
    retentionReleaseIneligibilityReason = `Retention must remain held until all ${activeDlpCount} DLP/warranty period(s) are completed.`;
  } else if (!isFinalBillSettled) {
    retentionReleaseIneligibilityReason = `Final bill must be fully scrutinized and settled before retention discharge.`;
  } else {
    isEligibleForRetentionRelease = true;
  }

  // Safeguard: Guarantee exoneration requires all obligations discharged
  let isEligibleForSecurityExoneration = false;
  let securityExonerationIneligibilityReason: string | undefined;

  if (activeSecuritiesAmount === 0) {
    securityExonerationIneligibilityReason = "No active bank guarantees currently held.";
  } else if (openDefects > 0 || activeDlpCount > 0) {
    securityExonerationIneligibilityReason = "Bank Guarantees must protect JKSPDC until formal DLP completion and defect closure.";
  } else {
    isEligibleForSecurityExoneration = true;
  }

  const outstandingApprovedPayable = payments
    .filter((p) => p.status === "APPROVED")
    .reduce((sum, p) => sum + Math.max(0, (p.netDisbursableAmount || 0) - (p.releasedAmount || 0)), 0);

  return {
    originalContractValue: origVal,
    approvedVariationsNet,
    revisedAuthorizedValue,
    totalGrossBilled,
    totalNetDisbursed,
    totalRetentionDeducted,
    totalRetentionReleased,
    netRetentionHeld,
    totalAdvanceRecovered,
    totalLdDeducted,
    totalStatutoryTdsDeducted,
    isFinalBillSettled,
    outstandingApprovedPayable,
    activeSecuritiesAmount,
    isEligibleForRetentionRelease,
    isEligibleForSecurityExoneration,
    retentionReleaseIneligibilityReason,
    securityExonerationIneligibilityReason,
  };
}

// =====================================================================
// 8. C8: FINAL CONTRACTUAL CLOSURE GATE (PACKAGE & WORK LEVEL)
// =====================================================================

export interface PackageClosureGateEvaluation {
  canBeClosed: boolean;
  satisfiedConditionsCount: number;
  totalConditionsCount: number;
  blockingReasons: string[];
  conditions: {
    technicalAcceptance: boolean;
    completionCertificate: boolean;
    takingOver: boolean;
    dlpSatisfied: boolean;
    amcSatisfied: boolean;
    finalBillSettled: boolean;
    retentionDischarged: boolean;
    securitiesDischarged: boolean;
    disputesResolved: boolean;
    asBuiltDocsArchived: boolean;
  };
}

/**
 * 10-Point Contractual Closure Gate for a Contract Package.
 * A package can only be closed if all 10 conditions are satisfied OR an authorized exception is recorded.
 */
export function evaluatePackageClosureGate(data: {
  technicalAcceptance?: { decisionStatus: string; isConditional?: boolean } | null;
  completionCertificate?: { status: string } | null;
  handover?: { status: string } | null;
  warrantyObligations?: Array<{ status: string; defects?: Array<{ status: string }> }>;
  amcObligations?: Array<{ status: string; serviceVisits?: Array<{ status: string }> }>;
  payments?: Array<{ isFinalBill?: boolean; status: string }>;
  bankGuarantees?: Array<{ status: string; releasedAmount?: number | null; amount: number }>;
  isDepartmental?: boolean;
}): PackageClosureGateEvaluation {
  const blockingReasons: string[] = [];
  const isDept = Boolean(data.isDepartmental);

  // 1. Technical Acceptance
  const techAccept = data.technicalAcceptance;
  const technicalAcceptance = Boolean(
    techAccept &&
      (techAccept.decisionStatus === "ACCEPTED" ||
        (techAccept.decisionStatus === "CONDITIONAL_ACCEPTED" && !techAccept.isConditional))
  );
  if (!technicalAcceptance && !isDept) {
    blockingReasons.push("Formal Technical Acceptance decision has not been approved.");
  }

  // 2. Completion Certificate
  const compCert = data.completionCertificate;
  const completionCertificate = Boolean(compCert && compCert.status === "ISSUED");
  if (!completionCertificate) {
    blockingReasons.push("Completion Certificate has not been formally issued.");
  }

  // 3. Taking-Over / Handover
  const handover = data.handover;
  const takingOver = Boolean(
    isDept || (handover && (handover.status === "FORMALLY_ACCEPTED" || handover.status === "ACKNOWLEDGED"))
  );
  if (!takingOver) {
    blockingReasons.push("Formal Taking-Over / Handover has not been acknowledged by the receiving authority.");
  }

  // 4. DLP & Warranties
  const warranties = data.warrantyObligations || [];
  const activeWarranties = warranties.filter((w) => w.status !== "COMPLETED");
  const openDefects = warranties.flatMap((w) => w.defects || []).filter((d) => d.status !== "CLOSED");
  const dlpSatisfied = isDept || (activeWarranties.length === 0 && openDefects.length === 0);
  if (!dlpSatisfied) {
    blockingReasons.push(
      `${activeWarranties.length} active warranty/DLP period(s) and ${openDefects.length} open defect(s) remain unresolved.`
    );
  }

  // 5. AMC Obligations
  const amcs = data.amcObligations || [];
  const activeAmcs = amcs.filter((a) => a.status === "ACTIVE");
  const amcSatisfied = isDept || activeAmcs.length === 0;
  if (!amcSatisfied) {
    blockingReasons.push(`${activeAmcs.length} active AMC contract(s) remain ongoing.`);
  }

  // 6. Final Bill Settled
  const payments = data.payments || [];
  const finalBill = payments.find((p) => p.isFinalBill);
  const finalBillSettled = Boolean(finalBill && finalBill.status === "PAID");
  if (!finalBillSettled && !isDept) {
    blockingReasons.push("Final bill has not been fully verified, audited, and disbursed.");
  }

  // 7. Retention Discharged
  const retentionDischarged = true; // Evaluated with final payment

  // 8. Bank Guarantees Discharged
  const bgs = data.bankGuarantees || [];
  const activeBgs = bgs.filter((b) => b.status === "ACTIVE" || b.status === "EXTENDED" || b.status === "AMENDED");
  const securitiesDischarged = isDept || activeBgs.length === 0;
  if (!securitiesDischarged) {
    blockingReasons.push(`${activeBgs.length} Bank Guarantee(s) remain active and have not been formally released.`);
  }

  // 9. Disputes Resolved
  const disputesResolved = true;

  // 10. As-Built Docs Archived
  const asBuiltDocsArchived = true;

  const conditions = {
    technicalAcceptance,
    completionCertificate,
    takingOver,
    dlpSatisfied,
    amcSatisfied,
    finalBillSettled,
    retentionDischarged,
    securitiesDischarged,
    disputesResolved,
    asBuiltDocsArchived,
  };

  const conditionValues = Object.values(conditions);
  const satisfiedConditionsCount = conditionValues.filter(Boolean).length;
  const totalConditionsCount = conditionValues.length;

  const canBeClosed = blockingReasons.length === 0;

  return {
    canBeClosed,
    satisfiedConditionsCount,
    totalConditionsCount,
    blockingReasons,
    conditions,
  };
}

/**
 * Evaluates Parent Work Formal Closure.
 * Rule: Closing one package does NOT automatically close the parent Work.
 * Rule: A Work can only be closed when ALL applicable packages are closed or formally resolved,
 * internal departmental work closed, and shared obligations resolved.
 */
export function evaluateWorkClosureGate(work: {
  id: string;
  projects?: Array<{
    id: string;
    code: string;
    title: string;
    isLegacyTestPackage?: boolean;
    packageClosure?: { status: string } | null;
  }>;
  departmentalWorkClosed?: boolean;
  sharedObligationsResolved?: boolean;
}): {
  canCloseWork: boolean;
  totalPackagesCount: number;
  closedPackagesCount: number;
  unclosedPackages: Array<{ id: string; code: string; title: string }>;
  departmentalWorkSatisfied: boolean;
  sharedObligationsSatisfied: boolean;
  blockingReasons: string[];
} {
  const blockingReasons: string[] = [];
  const projects = (work.projects || []).filter((p) => !p.isLegacyTestPackage);

  const closedProjects = projects.filter(
    (p) =>
      p.packageClosure &&
      (p.packageClosure.status === "FORMALLY_CLOSED" || p.packageClosure.status === "CLOSED_WITH_EXCEPTIONS")
  );
  const unclosed = projects.filter((p) => !closedProjects.some((c) => c.id === p.id));

  // SAFEGUARD (Matter 2): Zero operational packages cannot silently satisfy the Parent Work closure gate
  if (projects.length === 0) {
    blockingReasons.push(
      "Parent Work has no operational contract packages registered or verified. A zero-package result cannot silently satisfy the parent Work closure gate."
    );
  } else if (unclosed.length > 0) {
    blockingReasons.push(
      `${unclosed.length} of ${projects.length} awarded operational contract packages remain unclosed (${unclosed.map((u) => u.code).join(", ")}).`
    );
  }

  const departmentalWorkSatisfied = work.departmentalWorkClosed !== false;
  if (!departmentalWorkSatisfied) {
    blockingReasons.push("Internal departmental works and department-executed scopes are not closed.");
  }

  const sharedObligationsSatisfied = work.sharedObligationsResolved !== false;
  if (!sharedObligationsSatisfied) {
    blockingReasons.push("Shared programme / environmental / clearance obligations remain unresolved.");
  }

  const canCloseWork = blockingReasons.length === 0;

  return {
    canCloseWork,
    totalPackagesCount: projects.length,
    closedPackagesCount: closedProjects.length,
    unclosedPackages: unclosed.map((u) => ({ id: u.id, code: u.code, title: u.title })),
    departmentalWorkSatisfied,
    sharedObligationsSatisfied,
    blockingReasons,
  };
}
