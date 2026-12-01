const Database = require('better-sqlite3');
const db = new Database('dev.db');

try {
  db.exec('ALTER TABLE "Project" ADD COLUMN "workId" TEXT REFERENCES "Work"("id") ON DELETE SET NULL;');
  console.log('Project.workId column added.');
} catch (e) {
  console.log('Project.workId note:', e.message);
}

try {
  db.exec('ALTER TABLE "Project" ADD COLUMN "tenderId" TEXT REFERENCES "Tender"("id") ON DELETE SET NULL;');
  console.log('Project.tenderId column added.');
} catch (e) {
  console.log('Project.tenderId note:', e.message);
}

db.exec(`
CREATE TABLE IF NOT EXISTS "Work" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workReference" TEXT NOT NULL,
    "officialReference" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "workType" TEXT NOT NULL DEFAULT 'CAPITAL_WORKS',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "priority" TEXT,
    "owningUnitId" TEXT NOT NULL,
    "originatingUnitId" TEXT,
    "createdById" TEXT NOT NULL,
    "plannedStartDate" DATETIME,
    "plannedEndDate" DATETIME,
    "actualStartDate" DATETIME,
    "actualEndDate" DATETIME,
    "adminApprovalRef" TEXT,
    "adminApprovalDate" DATETIME,
    "adminApprovalRemarks" TEXT,
    "techSanctionRef" TEXT,
    "techSanctionDate" DATETIME,
    "techSanctionRemarks" TEXT,
    "approvedEstimate" REAL,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Work_owningUnitId_fkey" FOREIGN KEY ("owningUnitId") REFERENCES "OrganizationUnit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Work_originatingUnitId_fkey" FOREIGN KEY ("originatingUnitId") REFERENCES "OrganizationUnit" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Work_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Work_workReference_key" ON "Work"("workReference");
CREATE INDEX IF NOT EXISTS "Work_status_idx" ON "Work"("status");
CREATE INDEX IF NOT EXISTS "Work_workType_idx" ON "Work"("workType");
CREATE INDEX IF NOT EXISTS "Work_owningUnitId_idx" ON "Work"("owningUnitId");
CREATE INDEX IF NOT EXISTS "Work_isArchived_idx" ON "Work"("isArchived");
`);

db.exec(`
CREATE TABLE IF NOT EXISTS "WorkAssignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignmentRole" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "assignedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedById" TEXT NOT NULL,
    "endedAt" DATETIME,
    "endedById" TEXT,
    "remarks" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkAssignment_workId_fkey" FOREIGN KEY ("workId") REFERENCES "Work" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkAssignment_endedById_fkey" FOREIGN KEY ("endedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "WorkAssignment_workId_idx" ON "WorkAssignment"("workId");
CREATE INDEX IF NOT EXISTS "WorkAssignment_userId_idx" ON "WorkAssignment"("userId");
CREATE INDEX IF NOT EXISTS "WorkAssignment_workId_isPrimary_idx" ON "WorkAssignment"("workId", "isPrimary");
`);

db.exec(`
CREATE TABLE IF NOT EXISTS "WorkLocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "district" TEXT,
    "coordinates" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorkLocation_workId_fkey" FOREIGN KEY ("workId") REFERENCES "Work" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "WorkLocation_workId_idx" ON "WorkLocation"("workId");
`);

db.exec(`
CREATE TABLE IF NOT EXISTS "Tender" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenderReference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "publicationDate" DATETIME,
    "estimatedValue" REAL,
    "remarks" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "Tender_tenderReference_key" ON "Tender"("tenderReference");
CREATE INDEX IF NOT EXISTS "Tender_status_idx" ON "Tender"("status");
`);

db.exec(`
CREATE TABLE IF NOT EXISTS "WorkTenderLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workId" TEXT NOT NULL,
    "tenderId" TEXT NOT NULL,
    "allocationRemarks" TEXT,
    "linkedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "linkedById" TEXT,
    CONSTRAINT "WorkTenderLink_workId_fkey" FOREIGN KEY ("workId") REFERENCES "Work" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkTenderLink_tenderId_fkey" FOREIGN KEY ("tenderId") REFERENCES "Tender" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkTenderLink_linkedById_fkey" FOREIGN KEY ("linkedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "WorkTenderLink_workId_tenderId_key" ON "WorkTenderLink"("workId", "tenderId");
CREATE INDEX IF NOT EXISTS "WorkTenderLink_workId_idx" ON "WorkTenderLink"("workId");
CREATE INDEX IF NOT EXISTS "WorkTenderLink_tenderId_idx" ON "WorkTenderLink"("tenderId");
`);

db.exec(`
CREATE TABLE IF NOT EXISTS "WorkAuditEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorNameSnapshot" TEXT NOT NULL,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "relatedRecordType" TEXT,
    "relatedRecordId" TEXT,
    "previousStatus" TEXT,
    "newStatus" TEXT,
    "summary" TEXT,
    "details" TEXT,
    "reason" TEXT,
    CONSTRAINT "WorkAuditEvent_workId_fkey" FOREIGN KEY ("workId") REFERENCES "Work" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "WorkAuditEvent_workId_idx" ON "WorkAuditEvent"("workId");
CREATE INDEX IF NOT EXISTS "WorkAuditEvent_eventType_idx" ON "WorkAuditEvent"("eventType");
CREATE INDEX IF NOT EXISTS "WorkAuditEvent_timestamp_idx" ON "WorkAuditEvent"("timestamp");
`);

const check = db.prepare('PRAGMA integrity_check').all();
console.log('dev.db integrity check:', check);
const fkCheck = db.prepare('PRAGMA foreign_key_check').all();
console.log('dev.db foreign key check:', fkCheck);

['Project', 'User', 'Company', 'OrganizationUnit', 'EmployeePosting', 'Document', 'Phase', 'Milestone', 'Work', 'WorkAssignment', 'Tender', 'WorkTenderLink'].forEach(t => {
  const cnt = db.prepare('SELECT COUNT(*) as c FROM ' + t).get();
  console.log(t, 'row count:', cnt.c);
});

db.close();
console.log('Database additive changes applied cleanly to dev.db!');

