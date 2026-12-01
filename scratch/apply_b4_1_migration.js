const Database = require('better-sqlite3');
const db = new Database('dev.db');

console.log('--- Applying B4.1 Hardened Database Migration ---');

// 1. Add columns to Company if missing
const companyCols = db.prepare('PRAGMA table_info(Company)').all().map(c => c.name);
if (!companyCols.includes('contractorClassification')) {
  db.prepare("ALTER TABLE Company ADD COLUMN contractorClassification TEXT DEFAULT 'COMPANY'").run();
  console.log('✓ Added Company.contractorClassification');
}
if (!companyCols.includes('panNumber')) {
  db.prepare('ALTER TABLE Company ADD COLUMN panNumber TEXT').run();
  console.log('✓ Added Company.panNumber');
}
if (!companyCols.includes('gstin')) {
  db.prepare('ALTER TABLE Company ADD COLUMN gstin TEXT').run();
  console.log('✓ Added Company.gstin');
}
if (!companyCols.includes('taxExemptionDetails')) {
  db.prepare('ALTER TABLE Company ADD COLUMN taxExemptionDetails TEXT').run();
  console.log('✓ Added Company.taxExemptionDetails');
}

// 2. Add columns to ContractScopeRevision if missing
const revCols = db.prepare('PRAGMA table_info(ContractScopeRevision)').all().map(c => c.name);
if (!revCols.includes('approvalStatus')) {
  db.prepare("ALTER TABLE ContractScopeRevision ADD COLUMN approvalStatus TEXT DEFAULT 'APPROVED'").run();
  console.log('✓ Added ContractScopeRevision.approvalStatus');
}
if (!revCols.includes('delegationAuthority')) {
  db.prepare('ALTER TABLE ContractScopeRevision ADD COLUMN delegationAuthority TEXT').run();
  console.log('✓ Added ContractScopeRevision.delegationAuthority');
}
if (!revCols.includes('signedDocRef')) {
  db.prepare('ALTER TABLE ContractScopeRevision ADD COLUMN signedDocRef TEXT').run();
  console.log('✓ Added ContractScopeRevision.signedDocRef');
}
if (!revCols.includes('effectiveDate')) {
  db.prepare('ALTER TABLE ContractScopeRevision ADD COLUMN effectiveDate DATETIME').run();
  console.log('✓ Added ContractScopeRevision.effectiveDate');
}

// 3. Add column to Payment if missing
const paymentCols = db.prepare('PRAGMA table_info(Payment)').all().map(c => c.name);
if (!paymentCols.includes('statutoryDeductionsSnapshot')) {
  db.prepare('ALTER TABLE Payment ADD COLUMN statutoryDeductionsSnapshot TEXT').run();
  console.log('✓ Added Payment.statutoryDeductionsSnapshot');
}

// 4. Create BillAllocationMeasurementEntry table for 100% MB traceability
db.exec(`
  CREATE TABLE IF NOT EXISTS "BillAllocationMeasurementEntry" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "allocationId" TEXT NOT NULL,
    "mbEntryId" TEXT NOT NULL,
    "allocatedQuantity" REAL NOT NULL,
    "mbNumber" TEXT NOT NULL,
    "pageNumber" INTEGER,
    "entryDate" DATETIME,
    "measuredBy" TEXT,
    "checkedBy" TEXT,
    "checkedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BillAllocationMeasurementEntry_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "BillItemAllocation" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BillAllocationMeasurementEntry_mbEntryId_fkey" FOREIGN KEY ("mbEntryId") REFERENCES "MeasurementBookEntry" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
  );
  CREATE INDEX IF NOT EXISTS "BillAllocationMeasurementEntry_allocationId_idx" ON "BillAllocationMeasurementEntry" ("allocationId");
  CREATE INDEX IF NOT EXISTS "BillAllocationMeasurementEntry_mbEntryId_idx" ON "BillAllocationMeasurementEntry" ("mbEntryId");
`);
console.log('✓ Verified BillAllocationMeasurementEntry table and indexes');

// 5. Verify integrity and foreign keys
console.log('Integrity check:', db.prepare('PRAGMA integrity_check').all());
console.log('FK Violations:', db.prepare('PRAGMA foreign_key_check').all());
console.log('--- Migration Applied Successfully ---');

