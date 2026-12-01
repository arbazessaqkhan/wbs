const Database = require('better-sqlite3');
const fs = require('fs');

function applyB42Schema(dbPath) {
  console.log(`Applying B4.2 Schema to ${dbPath}...`);
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');

  // Existing columns check helper
  const existingCols = (table) => {
    try {
      return new Set(db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name));
    } catch {
      return new Set();
    }
  };

  const paymentCols = existingCols('Payment');

  const addPaymentCols = [
    { name: 'billType', sql: 'ALTER TABLE Payment ADD COLUMN billType TEXT DEFAULT "RA_BILL"' },
    { name: 'billingPeriodStart', sql: 'ALTER TABLE Payment ADD COLUMN billingPeriodStart DATETIME' },
    { name: 'billingPeriodEnd', sql: 'ALTER TABLE Payment ADD COLUMN billingPeriodEnd DATETIME' },
    { name: 'receivedDate', sql: 'ALTER TABLE Payment ADD COLUMN receivedDate DATETIME' },
    { name: 'claimPurpose', sql: 'ALTER TABLE Payment ADD COLUMN claimPurpose TEXT' },
    { name: 'paymentTermId', sql: 'ALTER TABLE Payment ADD COLUMN paymentTermId TEXT REFERENCES ContractPaymentTerm(id) ON DELETE SET NULL' },
    { name: 'submittingParty', sql: 'ALTER TABLE Payment ADD COLUMN submittingParty TEXT' },
    { name: 'submittingPartyRole', sql: 'ALTER TABLE Payment ADD COLUMN submittingPartyRole TEXT' },
    { name: 'submissionChannel', sql: 'ALTER TABLE Payment ADD COLUMN submissionChannel TEXT DEFAULT "PORTAL"' },
    { name: 'receivingOfficerId', sql: 'ALTER TABLE Payment ADD COLUMN receivingOfficerId TEXT' },
    { name: 'receivingOfficerName', sql: 'ALTER TABLE Payment ADD COLUMN receivingOfficerName TEXT' },
    { name: 'enteredById', sql: 'ALTER TABLE Payment ADD COLUMN enteredById TEXT' },
    { name: 'enteredByName', sql: 'ALTER TABLE Payment ADD COLUMN enteredByName TEXT' },
    { name: 'supportingDocuments', sql: 'ALTER TABLE Payment ADD COLUMN supportingDocuments TEXT' },
    { name: 'revisionNumber', sql: 'ALTER TABLE Payment ADD COLUMN revisionNumber INTEGER DEFAULT 1' },
    { name: 'parentBillId', sql: 'ALTER TABLE Payment ADD COLUMN parentBillId TEXT' },
    { name: 'technicalStatus', sql: 'ALTER TABLE Payment ADD COLUMN technicalStatus TEXT' },
    { name: 'technicalVerifiedById', sql: 'ALTER TABLE Payment ADD COLUMN technicalVerifiedById TEXT' },
    { name: 'technicalVerifiedByName', sql: 'ALTER TABLE Payment ADD COLUMN technicalVerifiedByName TEXT' },
    { name: 'technicalVerifiedAt', sql: 'ALTER TABLE Payment ADD COLUMN technicalVerifiedAt DATETIME' },
    { name: 'technicalRemarks', sql: 'ALTER TABLE Payment ADD COLUMN technicalRemarks TEXT' },
    { name: 'technicalEvidence', sql: 'ALTER TABLE Payment ADD COLUMN technicalEvidence TEXT' },
    { name: 'technicalAcceptedAmount', sql: 'ALTER TABLE Payment ADD COLUMN technicalAcceptedAmount REAL' },
    { name: 'technicalAcceptedPaise', sql: 'ALTER TABLE Payment ADD COLUMN technicalAcceptedPaise BIGINT' },
    { name: 'financeStatus', sql: 'ALTER TABLE Payment ADD COLUMN financeStatus TEXT' },
    { name: 'financeAuditedAt', sql: 'ALTER TABLE Payment ADD COLUMN financeAuditedAt DATETIME' },
    { name: 'financeRemarks', sql: 'ALTER TABLE Payment ADD COLUMN financeRemarks TEXT' },
    { name: 'financeVerifiedAmount', sql: 'ALTER TABLE Payment ADD COLUMN financeVerifiedAmount REAL' },
    { name: 'financeVerifiedPaise', sql: 'ALTER TABLE Payment ADD COLUMN financeVerifiedPaise BIGINT' },
    { name: 'approvalStatus', sql: 'ALTER TABLE Payment ADD COLUMN approvalStatus TEXT' },
    { name: 'approvedById', sql: 'ALTER TABLE Payment ADD COLUMN approvedById TEXT' },
    { name: 'approvedByName', sql: 'ALTER TABLE Payment ADD COLUMN approvedByName TEXT' },
    { name: 'approvedAt', sql: 'ALTER TABLE Payment ADD COLUMN approvedAt DATETIME' },
    { name: 'approvalRemarks', sql: 'ALTER TABLE Payment ADD COLUMN approvalRemarks TEXT' },
    { name: 'approvalReference', sql: 'ALTER TABLE Payment ADD COLUMN approvalReference TEXT' },
    { name: 'isFinalBill', sql: 'ALTER TABLE Payment ADD COLUMN isFinalBill BOOLEAN DEFAULT 0' },
    { name: 'finalReconciliationSnapshot', sql: 'ALTER TABLE Payment ADD COLUMN finalReconciliationSnapshot TEXT' }
  ];

  for (const col of addPaymentCols) {
    if (!paymentCols.has(col.name)) {
      db.prepare(col.sql).run();
      console.log(`  + Payment.${col.name}`);
    }
  }

  const allocCols = existingCols('BillItemAllocation');
  const addAllocCols = [
    { name: 'deliverableReference', sql: 'ALTER TABLE BillItemAllocation ADD COLUMN deliverableReference TEXT' },
    { name: 'technicalEvidence', sql: 'ALTER TABLE BillItemAllocation ADD COLUMN technicalEvidence TEXT' },
    { name: 'verifiedQuantity', sql: 'ALTER TABLE BillItemAllocation ADD COLUMN verifiedQuantity REAL' },
    { name: 'verifiedAmount', sql: 'ALTER TABLE BillItemAllocation ADD COLUMN verifiedAmount REAL' },
    { name: 'verifiedAmountPaise', sql: 'ALTER TABLE BillItemAllocation ADD COLUMN verifiedAmountPaise BIGINT' }
  ];

  for (const col of addAllocCols) {
    if (!allocCols.has(col.name)) {
      db.prepare(col.sql).run();
      console.log(`  + BillItemAllocation.${col.name}`);
    }
  }

  // Create PaymentDisbursement table if not exists
  db.prepare(`
    CREATE TABLE IF NOT EXISTS PaymentDisbursement (
      id TEXT PRIMARY KEY,
      paymentId TEXT NOT NULL REFERENCES Payment(id) ON DELETE RESTRICT,
      voucherNumber TEXT NOT NULL,
      paymentDate DATETIME NOT NULL,
      disbursedAmount REAL NOT NULL,
      disbursedAmountPaise BIGINT NOT NULL,
      bankTxnRef TEXT,
      paymentMode TEXT DEFAULT 'NEFT_RTGS',
      payingOffice TEXT,
      payingAuthority TEXT,
      recordedById TEXT,
      recordedByName TEXT NOT NULL,
      recordedByRole TEXT,
      supportingEvidence TEXT,
      remarks TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  db.prepare('CREATE INDEX IF NOT EXISTS idx_payment_disbursement_paymentId ON PaymentDisbursement(paymentId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_payment_disbursement_voucher ON PaymentDisbursement(voucherNumber)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_payment_disbursement_bankTxnRef ON PaymentDisbursement(bankTxnRef)').run();

  const integrity = db.pragma('integrity_check');
  const fk = db.pragma('foreign_key_check');
  console.log('Integrity check:', integrity);
  console.log('Foreign key check:', fk);

  db.close();
}

module.exports = { applyB42Schema };

if (require.main === module) {
  const target = process.argv[2] || 'scratch/isolated_test_b4_2.db';
  applyB42Schema(target);
}

