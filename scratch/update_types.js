const fs = require('fs');
let content = fs.readFileSync('types/index.ts', 'utf8');
const target = '  milestone?: MilestoneDTO;';
const addition = `  milestone?: MilestoneDTO;

  // B4.2 Bill Workflow & Disbursement fields
  billType?: string | null;
  billingPeriodStart?: Date | string | null;
  billingPeriodEnd?: Date | string | null;
  receivedDate?: Date | string | null;
  claimPurpose?: string | null;
  paymentTermId?: string | null;
  submittingParty?: string | null;
  submittingPartyRole?: string | null;
  submissionChannel?: string | null;
  receivingOfficerId?: string | null;
  receivingOfficerName?: string | null;
  enteredById?: string | null;
  enteredByName?: string | null;
  supportingDocuments?: string | null;
  revisionNumber?: number;
  parentBillId?: string | null;
  technicalStatus?: string | null;
  technicalVerifiedById?: string | null;
  technicalVerifiedByName?: string | null;
  technicalVerifiedAt?: Date | string | null;
  technicalRemarks?: string | null;
  technicalEvidence?: string | null;
  technicalAcceptedAmount?: number | null;
  financeStatus?: string | null;
  financeAuditedAt?: Date | string | null;
  financeRemarks?: string | null;
  financeVerifiedAmount?: number | null;
  approvalStatus?: string | null;
  approvedById?: string | null;
  approvedByName?: string | null;
  approvedAt?: Date | string | null;
  approvalRemarks?: string | null;
  approvalReference?: string | null;
  isFinalBill?: boolean;
  finalReconciliationSnapshot?: string | null;
  disbursements?: any[];
  allocations?: any[];`;

if (content.includes(target)) {
  content = content.replace(target, addition);
  fs.writeFileSync('types/index.ts', content, 'utf8');
  console.log('Successfully updated types/index.ts');
} else {
  console.log('Target not found');
}

