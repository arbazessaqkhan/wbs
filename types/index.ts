import {
  Role,
  ProjectStatus,
  PhaseType,
  PhaseStatus,
  DelayClassification,
  PaymentStatus,
  DesignProvider
} from "@prisma/client";

export {
  Role,
  ProjectStatus,
  PhaseType,
  PhaseStatus,
  DelayClassification,
  PaymentStatus,
  DesignProvider
};

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: string;
  image?: string | null;
  createdAt: string | Date;
}

export interface ProjectDTO {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  loaNumber: string;
  loaDate: Date | string;
  loaDocumentUrl?: string | null;
  contractorName: string;
  contractorEmail?: string | null;
  contractValue: number;
  ldRatePerDay: number;
  maxLdPercentage: number;
  status: string;
  baselineLocked: boolean;
  baselineLockedAt?: Date | string | null;
  wbsStatus?: string;
  wbsSubmittedAt?: Date | string | null;
  wbsFeedback?: string | null;
  wbsContractorAgreed?: boolean;
  wbsNodalAgreed?: boolean;
  isEwsProject: boolean;
  ewsWaterMarked: boolean;
  ewsHooterInstalled: boolean;
  ewsTriggerTested: boolean;
  ewsThresholdLevel?: number | null;
  workType?: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  company?: CompanyDTO | null;
  consortiumCompanies?: Array<{
    id: string;
    role: string;
    sharePercentage?: number | null;
    company: CompanyDTO;
  }>;
  pertNodes?: PertNodeDTO[];
  phases?: PhaseDTO[];
  delayAnalytics?: any[];
  payments?: PaymentDTO[];
  bankGuarantees?: BankGuaranteeDTO[];
  documents?: DocumentDTO[];
  communications?: CommunicationDTO[];
  assignedUsers?: Array<{
    id: string;
    role: string;
    discipline?: string | null;
    responsibility?: string | null;
    isActive?: boolean;
    assignedAt?: Date | string;
    userId?: string;
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
      designation?: string | null;
      department?: string | null;
      phone?: string | null;
    };
  }>;
  _count?: {
    phases: number;
    payments: number;
    documents: number;
    communications: number;
  };
}

export interface PhaseDTO {
  id: string;
  projectId: string;
  type: string;
  title: string;
  sequenceOrder: number;
  plannedStart: Date | string;
  plannedEnd: Date | string;
  actualStart?: Date | string | null;
  actualEnd?: Date | string | null;
  contractorStart?: Date | string | null;
  contractorEnd?: Date | string | null;
  nodalStart?: Date | string | null;
  nodalEnd?: Date | string | null;
  adminStart?: Date | string | null;
  adminEnd?: Date | string | null;
  nextResponsibleRole?: string | null;
  status: string;
  designBy?: string | null;
  isGatePhase: boolean;
  gateApproved: boolean;
  pathOverride?: string | null;
  remarks?: string | null;
  customLdPercentage?: number | null;
  ldCalculationBasis?: string | null;
  phaseValue?: number | null;
  createdById?: string | null;
  createdByName?: string | null;
  createdByRole?: string | null;
  updatedById?: string | null;
  updatedByName?: string | null;
  updatedByRole?: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  milestones?: MilestoneDTO[];
  documents?: DocumentDTO[];
  delayAnalytics?: DelayAnalyticsDTO[];
}

export interface MilestoneDTO {
  id: string;
  phaseId: string;
  title: string;
  description?: string | null;
  plannedDate: Date | string;
  actualDate?: Date | string | null;
  status: string;
  isGateMilestone: boolean;
  isTriggerForPayment: boolean;
  amount?: number | null;
  weightage?: number | null;
  verifiedBySiteEng: boolean;
  siteEngRemarks?: string | null;
  siteEngVerifiedAt?: Date | string | null;
  createdById?: string | null;
  createdByName?: string | null;
  createdByRole?: string | null;
  updatedById?: string | null;
  updatedByName?: string | null;
  updatedByRole?: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  phase?: PhaseDTO;
  payments?: PaymentDTO[];
}

export interface DelayAnalyticsDTO {
  id: string;
  projectId?: string | null;
  phaseId?: string | null;
  milestoneId?: string | null;
  plannedDate: Date | string;
  actualOrCurrentDate: Date | string;
  delayDays: number;
  classification: string;
  reason: string;
  scope?: string;
  ldPercentage?: number;
  ldApplied: boolean;
  ldAmount: number;
  extensionDaysGranted: number;
  approvedByNodal: boolean;
  requestedBy?: string | null;
  requestStatus?: string | null;
  ldCalculationBasis?: string | null;
  phaseValue?: number | null;
  contractorExplanation?: string | null;
  contractorDocumentUrl?: string | null;
  contractorRespondedAt?: Date | string | null;
  adminDecisionRemarks?: string | null;
  isForceMajeure?: boolean;
  createdAt?: Date | string;
  phase?: PhaseDTO;
}

export interface DocumentDTO {
  id: string;
  projectId: string;
  phaseId?: string | null;
  milestoneId?: string | null;
  title: string;
  description?: string | null;
  category: string;
  fileUrl: string;
  fileSize?: number | null;
  mimeType?: string | null;
  version: number;
  isLatest: boolean;
  status: string;
  reviewNotes?: string | null;
  uploadedById: string;
  approvedById?: string | null;
  uploadedBy?: UserDTO;
  approvedBy?: UserDTO;
  isLocked?: boolean;
  lockedAt?: Date | string | null;
  lockedById?: string | null;
  lockedByName?: string | null;
  isArchived?: boolean;
  archivedAt?: Date | string | null;
  hiddenForContractor?: boolean;
  contractorAcknowledged?: boolean;
  contractorAcknowledgedAt?: Date | string | null;
  createdAt: Date | string;
}

export interface PaymentDTO {
  id: string;
  projectId: string;
  milestoneId?: string | null;
  title: string;
  amount: number;
  status: string;

  raBillNumber?: string | null;
  invoiceNumber?: string | null;
  invoiceDate?: Date | string | null;

  grossAmount?: number;
  gstRate?: number;
  gstAmount?: number;

  ldDeduction?: number;
  retentionDeduction?: number;
  tdsDeduction?: number;
  gstTdsDeduction?: number;
  labourCessDeduction?: number;
  advanceRecovery?: number;

  netDisbursableAmount?: number;

  milestoneApproved: boolean;
  docsComplete: boolean;
  siteVerified: boolean;
  docsVerified?: boolean;

  financeAudited?: boolean;
  financeAuditedBy?: string | null;

  voucherNumber?: string | null;
  bankTxnRef?: string | null;

  dueAmount: number;
  releasedAmount: number;
  pendingReason?: string | null;
  releasedAt?: Date | string | null;
  milestone?: MilestoneDTO;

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
  allocations?: any[];
}

export interface BankGuaranteeDTO {
  id: string;
  projectId: string;
  bgNumber: string;
  type: string;
  issuingBank: string;
  branchName?: string | null;
  amount: number;
  issueDate: Date | string;
  expiryDate: Date | string;
  isVerified: boolean;
  status: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface CommunicationDTO {
  id: string;
  projectId: string;
  senderId: string;
  recipientRole?: string | null;
  subject: string;
  message: string;
  attachments: string;
  createdAt: Date | string;
  sender?: UserDTO;
}

export interface NotificationDTO {
  id: string;
  userId: string;
  projectId?: string | null;
  title: string;
  message: string;
  read: boolean;
  createdAt: Date | string;
}

export interface PertNodeDTO {
  id: string;
  projectId: string;
  phaseId?: string | null;
  activityName: string;
  durationDays: number;
  earliestStart: number;
  earliestFinish: number;
  latestStart: number;
  latestFinish: number;
  slack: number;
  isCritical: boolean;
  pathOverride?: string | null;
  predecessors: string;
}

export interface CompanyDTO {
  id: string;
  name: string;
  code: string;
  regNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  status: string;
  isArchived: boolean;
  archivedAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export type ArchiveEntityType = "PROJECT" | "EMPLOYEE" | "COMPANY" | "USER" | "WORK";

export interface ArchivedItemDTO {
  id: string;
  entityType: ArchiveEntityType;
  title: string;
  subtitle?: string | null;
  identifier: string;
  originalStatus?: string | null;
  departmentOrRole?: string | null;
  archivedAt: string | null;
  createdAt: string;
  metadata?: Record<string, unknown>;
  dependencySummary: {
    projectsCount: number;
    usersCount: number;
    documentsCount: number;
    paymentsCount: number;
    communicationsCount: number;
    isDeletable: boolean;
    blockReason?: string;
  };
}

