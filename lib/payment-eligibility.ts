import { PaymentStatus, PhaseStatus } from "@prisma/client";

export interface PaymentEligibilityCheckInput {
  paymentId: string;
  milestoneTitle: string;
  milestoneStatus: PhaseStatus;
  verifiedBySiteEng: boolean;
  requiredDocuments: { title: string; isLatest: boolean; status: PhaseStatus }[];
  outstandingLdAmount?: number;
}

export interface PaymentEligibilityResult {
  status: PaymentStatus;
  eligible: boolean;
  blockers: string[];
  summary: string;
}

/**
 * Milestone-Linked Payment Eligibility Gating Engine
 * Releases payment eligibility ONLY when:
 * 1. Linked milestone is APPROVED
 * 2. Site Engineer has verified physical execution (where applicable)
 * 3. All required submission documents are uploaded and APPROVED
 */
export function evaluatePaymentEligibility(input: PaymentEligibilityCheckInput): PaymentEligibilityResult {
  const blockers: string[] = [];

  // Check 1: Milestone Approval
  if (input.milestoneStatus !== PhaseStatus.APPROVED && input.milestoneStatus !== PhaseStatus.COMPLETED) {
    blockers.push(`Trigger milestone '${input.milestoneTitle}' is in status '${input.milestoneStatus}' (must be APPROVED or COMPLETED).`);
  }

  // Check 2: Site Engineer Physical Verification
  if (!input.verifiedBySiteEng) {
    blockers.push(`Site Engineer has not performed physical field verification for milestone '${input.milestoneTitle}'.`);
  }

  // Check 3: Documentation Completeness
  const unapprovedDocs = input.requiredDocuments.filter((doc) => doc.status !== PhaseStatus.APPROVED);
  if (unapprovedDocs.length > 0) {
    const docTitles = unapprovedDocs.map((d) => d.title).join(", ");
    blockers.push(`Pending document approvals: [${docTitles}].`);
  }

  if (blockers.length > 0) {
    return {
      status: PaymentStatus.PENDING_DOCUMENTATION,
      eligible: false,
      blockers,
      summary: `Payment held due to ${blockers.length} incomplete gate criteria.`,
    };
  }

  return {
    status: PaymentStatus.ELIGIBLE,
    eligible: true,
    blockers: [],
    summary: `Milestone '${input.milestoneTitle}' fully verified and approved. Payment unlocked for release.`,
  };
}
