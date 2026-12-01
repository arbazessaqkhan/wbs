const fs = require('fs');
let content = fs.readFileSync('prisma/schema.prisma', 'utf8');

const projectTarget = '  companyId       String?\r\n  company         Company?        @relation(fields: [companyId], references: [id])\r\n  consortiumCompanies ProjectCompany[]\r\n\r\n  @@index([status])\r\n  @@index([code])\r\n  @@index([isArchived])\r\n  @@index([companyId])\r\n}';
const projectReplacement = '  companyId       String?\r\n  company         Company?        @relation(fields: [companyId], references: [id])\r\n  consortiumCompanies ProjectCompany[]\r\n\r\n  workId          String?\r\n  work            Work?           @relation("WorkProjects", fields: [workId], references: [id], onDelete: SetNull)\r\n\r\n  tenderId        String?\r\n  tender          Tender?         @relation("TenderProjects", fields: [tenderId], references: [id], onDelete: SetNull)\r\n\r\n  @@index([status])\r\n  @@index([code])\r\n  @@index([isArchived])\r\n  @@index([companyId])\r\n  @@index([workId])\r\n  @@index([tenderId])\r\n}';

if (!content.includes(projectTarget)) {
  console.error('projectTarget not found');
  process.exit(1);
}
content = content.replace(projectTarget, projectReplacement);

const newModels = `

model OrganizationUnit {
  id          String             @id @default(cuid())
  name        String
  code        String             @unique
  type        String
  discipline  String?
  description String?
  parentId    String?
  createdAt   DateTime           @default(now())
  updatedAt   DateTime           @updatedAt

  parent      OrganizationUnit?  @relation("OrgUnitChildren", fields: [parentId], references: [id], onDelete: Cascade)
  children    OrganizationUnit[] @relation("OrgUnitChildren")
  postings    EmployeePosting[]
  worksOwned  Work[]             @relation("WorkOwningUnit")
  worksOriginated Work[]         @relation("WorkOriginatingUnit")

  @@index([parentId])
  @@index([type])
  @@index([discipline])
}

model EmployeePosting {
  id               String           @id @default(cuid())
  userId           String
  orgUnitId        String
  designation      String?
  postingOrderNo   String?
  postingOrderDate DateTime?
  startDate        DateTime         @default(now())
  endDate          DateTime?
  isCurrent        Boolean          @default(true)
  remarks          String?
  createdAt        DateTime         @default(now())
  updatedAt        DateTime         @updatedAt

  user             User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  orgUnit          OrganizationUnit @relation(fields: [orgUnitId], references: [id], onDelete: Cascade)

  @@index([userId, isCurrent])
  @@index([orgUnitId])
}

model Work {
  id                   String           @id @default(cuid())
  workReference        String           @unique
  officialReference    String?
  title                String
  description          String?
  workType             String           @default("CAPITAL_WORKS")
  status               String           @default("DRAFT")
  priority             String?
  owningUnitId         String
  originatingUnitId    String?
  createdById          String
  plannedStartDate     DateTime?
  plannedEndDate       DateTime?
  actualStartDate      DateTime?
  actualEndDate        DateTime?
  adminApprovalRef     String?
  adminApprovalDate    DateTime?
  adminApprovalRemarks String?
  techSanctionRef      String?
  techSanctionDate     DateTime?
  techSanctionRemarks  String?
  approvedEstimate     Float?
  isArchived           Boolean          @default(false)
  archivedAt           DateTime?
  createdAt            DateTime         @default(now())
  updatedAt            DateTime         @updatedAt

  owningUnit           OrganizationUnit @relation("WorkOwningUnit", fields: [owningUnitId], references: [id], onDelete: Restrict)
  originatingUnit      OrganizationUnit? @relation("WorkOriginatingUnit", fields: [originatingUnitId], references: [id], onDelete: SetNull)
  createdBy            User             @relation("WorkCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)

  projects             Project[]        @relation("WorkProjects")
  assignments          WorkAssignment[]
  locations            WorkLocation[]
  tenderLinks          WorkTenderLink[]
  auditEvents          WorkAuditEvent[]

  @@index([status])
  @@index([workType])
  @@index([owningUnitId])
  @@index([isArchived])
}

model WorkAssignment {
  id             String    @id @default(cuid())
  workId         String
  userId         String
  assignmentRole String
  isPrimary      Boolean   @default(false)
  isActive       Boolean   @default(true)
  assignedAt     DateTime  @default(now())
  assignedById   String
  endedAt        DateTime?
  endedById      String?
  remarks        String?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  work           Work      @relation(fields: [workId], references: [id], onDelete: Restrict)
  user           User      @relation("AssignedWorkUser", fields: [userId], references: [id], onDelete: Restrict)
  assignedBy     User      @relation("AssignedWorkBy", fields: [assignedById], references: [id], onDelete: Restrict)
  endedBy        User?     @relation("EndedWorkBy", fields: [endedById], references: [id], onDelete: SetNull)

  @@index([workId])
  @@index([userId])
  @@index([workId, isPrimary])
}

model WorkLocation {
  id          String   @id @default(cuid())
  workId      String
  name        String
  description String?
  district    String?
  coordinates String?
  createdAt   DateTime @default(now())

  work        Work     @relation(fields: [workId], references: [id], onDelete: Restrict)

  @@index([workId])
}

model Tender {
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
}

model WorkTenderLink {
  id                String   @id @default(cuid())
  workId            String
  tenderId          String
  allocationRemarks String?
  linkedAt          DateTime @default(now())
  linkedById        String?

  work              Work     @relation(fields: [workId], references: [id], onDelete: Restrict)
  tender            Tender   @relation(fields: [tenderId], references: [id], onDelete: Restrict)
  linkedBy          User?    @relation("TenderLinkedBy", fields: [linkedById], references: [id], onDelete: SetNull)

  @@unique([workId, tenderId])
  @@index([workId])
  @@index([tenderId])
}

model WorkAuditEvent {
  id                String   @id @default(cuid())
  workId            String
  eventType         String
  actorUserId       String?
  actorNameSnapshot String
  timestamp         DateTime @default(now())
  relatedRecordType String?
  relatedRecordId   String?
  previousStatus    String?
  newStatus         String?
  summary           String?
  details           String?
  reason            String?

  work              Work     @relation(fields: [workId], references: [id], onDelete: Restrict)

  @@index([workId])
  @@index([eventType])
  @@index([timestamp])
}
`;

content += newModels;
fs.writeFileSync('prisma/schema.prisma', content);
console.log('Successfully updated prisma/schema.prisma');

