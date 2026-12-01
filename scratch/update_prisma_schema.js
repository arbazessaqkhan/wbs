const fs = require('fs');

let schema = fs.readFileSync('prisma/schema.prisma', 'utf8');

const userAdditions = `  tenderLinksMade  WorkTenderLink[]  @relation("TenderLinkedBy")

  tendersCreated        Tender[]                    @relation("TenderCreatedBy")
  corrigendaIssued      TenderCorrigendum[]         @relation("CorrigendumIssuedBy")
  clarificationsGiven   TenderClarification[]       @relation("ClarificationAnsweredBy")
  proceedingsApproved   TenderCommitteeProceeding[] @relation("ProceedingApprovedBy")
  proceedingsRecorded   TenderCommitteeProceeding[] @relation("ProceedingRecordedBy")
  tenderDocsUploaded    TenderDocument[]            @relation("TenderDocUploadedBy")
  tenderDocsVerified    TenderDocument[]            @relation("TenderDocVerifiedBy")
  tenderAudits          TenderAuditEvent[]          @relation("TenderAuditActor")`;

schema = schema.replace('  tenderLinksMade  WorkTenderLink[]  @relation("TenderLinkedBy")', userAdditions);

const oldTender = `model Tender {
  id              String           @id @default(cuid())
  tenderReference String           @unique
  title           String
  description     String?
  status          String           @default("DRAFT")
  publicationDate DateTime?
  estimatedValue  Float?
  remarks         String?
  createdAt       DateTime         @default(now())
  updatedAt       DateTime         @updatedAt

  workLinks       WorkTenderLink[]
  projects        Project[]        @relation("TenderProjects")

  @@index([status])
}`;

const newTenderAndModels = `model Tender {
  id                     String           @id @default(cuid())
  tenderReference        String           @unique
  title                  String
  description            String?
  status                 String           @default("DRAFT")
  publicationDate        DateTime?
  estimatedValue         Float?
  remarks                String?
  nitNumber              String?
  nitDate                DateTime?
  procurementCategory    String?          @default("WORKS")
  procurementMethod      String?          @default("OPEN_E_TENDER_TWO_COVER")
  currency               String           @default("INR")
  bidSubmissionStartDate DateTime?
  bidSubmissionEndDate   DateTime?
  bidOpeningDate         DateTime?
  preBidMeetingDate      DateTime?
  preBidMeetingVenue     String?
  techBidOpeningDate     DateTime?
  finBidOpeningDate      DateTime?
  evalCompletedDate      DateTime?
  awardedDate            DateTime?
  winningBidderName      String?
  awardedValue           Float?
  stage                  String?          @default("NIT_PUBLISHED")
  createdById            String?
  createdAt              DateTime         @default(now())
  updatedAt              DateTime         @updatedAt

  createdBy              User?            @relation("TenderCreatedBy", fields: [createdById], references: [id], onDelete: SetNull)
  workLinks              WorkTenderLink[]
  projects               Project[]        @relation("TenderProjects")
  corrigenda             TenderCorrigendum[]
  clarifications         TenderClarification[]
  bidders                TenderBidder[]
  committeeProceedings  TenderCommitteeProceeding[]
  documents              TenderDocument[]
  auditEvents            TenderAuditEvent[]

  @@index([status])
  @@index([stage])
}

model TenderCorrigendum {
  id                    String    @id @default(cuid())
  tenderId              String
  corrigendumNumber     Int
  issueDate             DateTime  @default(now())
  subject               String
  details               String?
  revisedSubmissionDate DateTime?
  revisedOpeningDate    DateTime?
  documentUrl           String?
  issuedById            String?
  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt

  tender                Tender    @relation(fields: [tenderId], references: [id], onDelete: Cascade)
  issuedBy              User?     @relation("CorrigendumIssuedBy", fields: [issuedById], references: [id], onDelete: SetNull)

  @@unique([tenderId, corrigendumNumber])
  @@index([tenderId])
}

model TenderClarification {
  id                String    @id @default(cuid())
  tenderId          String
  queryNumber       Int
  queryText         String
  raisedBy          String
  sourceChannel     String    @default("LETTER")
  receivedDate      DateTime?
  response          String?
  clarificationDate DateTime?
  answeredById      String?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  tender            Tender    @relation(fields: [tenderId], references: [id], onDelete: Cascade)
  answeredBy        User?     @relation("ClarificationAnsweredBy", fields: [answeredById], references: [id], onDelete: SetNull)

  @@index([tenderId])
}

model TenderBidder {
  id                         String    @id @default(cuid())
  tenderId                   String
  bidderName                 String
  leadPartner                String?
  consortiumDetails          String?
  submissionDate             DateTime?
  isTechnicalResponsive      Boolean?
  technicalScore             Float?
  technicalEvaluationRemarks String?
  financialBidAmount         Float?
  evaluatedRank              String?
  financialEvaluationRemarks String?
  awardStatus                String    @default("PENDING")
  createdAt                  DateTime  @default(now())
  updatedAt                  DateTime  @updatedAt

  tender                     Tender    @relation(fields: [tenderId], references: [id], onDelete: Cascade)

  @@index([tenderId])
}

model TenderCommitteeProceeding {
  id                   String    @id @default(cuid())
  tenderId             String
  meetingType          String
  meetingDate          DateTime  @default(now())
  proceedingsSummary   String
  recommendations      String?
  approverDesignation  String?
  isApproved           Boolean   @default(false)
  approvedAt           DateTime?
  approvedById         String?
  recordedById         String?
  documentUrl          String?
  createdAt            DateTime  @default(now())
  updatedAt            DateTime  @updatedAt

  tender               Tender    @relation(fields: [tenderId], references: [id], onDelete: Cascade)
  approvedBy           User?     @relation("ProceedingApprovedBy", fields: [approvedById], references: [id], onDelete: SetNull)
  recordedBy           User?     @relation("ProceedingRecordedBy", fields: [recordedById], references: [id], onDelete: SetNull)

  @@index([tenderId])
}

model TenderDocument {
  id              String    @id @default(cuid())
  tenderId        String
  title           String
  category        String
  fileUrl         String
  fileSize        Int?
  mimeType        String?
  documentDate    DateTime?
  receivedDate    DateTime?
  submittingParty String?
  sourceChannel   String?   @default("OFFICIAL_CHANNEL")
  version         Int       @default(1)
  isLatest        Boolean   @default(true)
  isConfidential  Boolean   @default(true)
  uploadedById    String
  verifiedById    String?
  verifiedAt      DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  tender          Tender    @relation(fields: [tenderId], references: [id], onDelete: Cascade)
  uploadedBy      User      @relation("TenderDocUploadedBy", fields: [uploadedById], references: [id])
  verifiedBy      User?     @relation("TenderDocVerifiedBy", fields: [verifiedById], references: [id], onDelete: SetNull)

  @@index([tenderId])
}

model TenderAuditEvent {
  id                String   @id @default(cuid())
  tenderId          String
  eventType         String
  actorUserId       String?
  actorNameSnapshot String
  summary           String?
  details           String?
  timestamp         DateTime @default(now())

  tender            Tender   @relation(fields: [tenderId], references: [id], onDelete: Cascade)
  actorUser         User?    @relation("TenderAuditActor", fields: [actorUserId], references: [id], onDelete: SetNull)

  @@index([tenderId])
  @@index([timestamp])
}`;

// Normalize newlines
const normalizedOld = oldTender.replace(/\r\n/g, '\n');
const normalizedSchema = schema.replace(/\r\n/g, '\n');

if (!normalizedSchema.includes(normalizedOld)) {
  console.error('Could not find oldTender block in schema');
  process.exit(1);
}

const updatedSchema = normalizedSchema.replace(normalizedOld, newTenderAndModels);
fs.writeFileSync('prisma/schema.prisma', updatedSchema, 'utf8');
console.log('Successfully updated prisma/schema.prisma');

