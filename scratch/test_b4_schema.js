const Database = require('better-sqlite3');
const fs = require('fs');

async function testSchemaMigration() {
  console.log('--- TESTING B4 FINANCIAL SAFEGUARDS SCHEMA MIGRATION ON ISOLATED DB ---');
  
  if (fs.existsSync('test_b4.db')) fs.unlinkSync('test_b4.db');
  fs.copyFileSync('dev.db', 'test_b4.db');

  const db = new Database('test_b4.db');
  db.pragma('foreign_keys = OFF');

  // Add columns to Payment
  const paymentCols = db.prepare('PRAGMA table_info(Payment)').all().map(c => c.name);
  if (!paymentCols.includes('claimedGrossPaise')) {
    db.prepare('ALTER TABLE Payment ADD COLUMN claimedGrossPaise INTEGER').run();
  }
  if (!paymentCols.includes('verifiedGrossPaise')) {
    db.prepare('ALTER TABLE Payment ADD COLUMN verifiedGrossPaise INTEGER').run();
  }
  if (!paymentCols.includes('approvedGrossPaise')) {
    db.prepare('ALTER TABLE Payment ADD COLUMN approvedGrossPaise INTEGER').run();
  }
  if (!paymentCols.includes('netDisbursablePaise')) {
    db.prepare('ALTER TABLE Payment ADD COLUMN netDisbursablePaise INTEGER').run();
  }
  if (!paymentCols.includes('calculationBreakdown')) {
    db.prepare('ALTER TABLE Payment ADD COLUMN calculationBreakdown TEXT').run();
  }

  // Create BillItemAllocation table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS BillItemAllocation (
      id TEXT PRIMARY KEY NOT NULL,
      paymentId TEXT NOT NULL,
      scopeItemId TEXT NOT NULL,
      mbEntryId TEXT,
      billedQuantity REAL NOT NULL,
      acceptedRate REAL NOT NULL,
      grossAmountPaise INTEGER NOT NULL,
      grossAmount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'ALLOCATED',
      adjustmentQuantity REAL NOT NULL DEFAULT 0.0,
      adjustmentReason TEXT,
      variationRef TEXT,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (paymentId) REFERENCES Payment(id) ON DELETE CASCADE,
      FOREIGN KEY (scopeItemId) REFERENCES ContractScopeItem(id) ON DELETE CASCADE
    )
  `).run();

  db.prepare('CREATE INDEX IF NOT EXISTS idx_bill_alloc_payment ON BillItemAllocation(paymentId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_bill_alloc_scopeItem ON BillItemAllocation(scopeItemId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_bill_alloc_status ON BillItemAllocation(status)').run();

  // Create BillAllocationAudit table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS BillAllocationAudit (
      id TEXT PRIMARY KEY NOT NULL,
      paymentId TEXT NOT NULL,
      scopeItemId TEXT,
      action TEXT NOT NULL,
      actorId TEXT,
      actorName TEXT NOT NULL,
      actorRole TEXT NOT NULL,
      previousQuantity REAL,
      newQuantity REAL,
      amountPaise INTEGER,
      details TEXT NOT NULL,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (paymentId) REFERENCES Payment(id) ON DELETE CASCADE
    )
  `).run();

  db.prepare('CREATE INDEX IF NOT EXISTS idx_bill_audit_payment ON BillAllocationAudit(paymentId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_bill_audit_scopeItem ON BillAllocationAudit(scopeItemId)').run();

  db.pragma('foreign_keys = ON');

  const integrity = db.prepare('PRAGMA integrity_check').get();
  const fks = db.prepare('PRAGMA foreign_key_check').all();
  console.log('Integrity check:', integrity.integrity_check);
  console.log('Foreign key check violations:', fks.length);

  db.close();
  fs.unlinkSync('test_b4.db');

  if (integrity.integrity_check === 'ok' && fks.length === 0) {
    console.log('>>> TEST DB MIGRATION PASSED WITH ZERO VIOLATIONS! <<<');
    process.exit(0);
  } else {
    console.log('>>> TEST DB MIGRATION FAILED <<<');
    process.exit(1);
  }
}

testSchemaMigration();

