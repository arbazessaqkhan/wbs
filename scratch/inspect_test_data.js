const Database = require('better-sqlite3');
const db = new Database('dev.db');

console.log('=== LIVE DATABASE TEST-DATA INSPECTION ===\n');

// 1. Check for RA-HARDENED-5769
const pay5769 = db.prepare('SELECT * FROM Payment WHERE raBillNumber = ?').all('RA-HARDENED-5769');
console.log('Payment records for RA-HARDENED-5769:', pay5769.length);
console.table(pay5769);

// 2. Check for other test payments
const testPayments = db.prepare(`
  SELECT id, projectId, raBillNumber, amount, status, createdAt 
  FROM Payment 
  WHERE raBillNumber LIKE 'RA-HARDENED-%' 
     OR raBillNumber LIKE 'RA-SAFEGUARD-%' 
     OR raBillNumber LIKE 'RA-RACE-%' 
     OR raBillNumber LIKE 'RA-CONCUR-%' 
     OR raBillNumber LIKE 'RA-EXCESS-%'
`).all();
console.log('Total test payment records found:', testPayments.length);
console.table(testPayments);

// 3. Check BillItemAllocation records for test payments
const testPaymentIds = testPayments.map(p => p.id);
let testAllocations = [];
let testMbAllocations = [];
let testAudits = [];

if (testPaymentIds.length > 0) {
  const placeholders = testPaymentIds.map(() => '?').join(',');
  testAllocations = db.prepare(`SELECT * FROM BillItemAllocation WHERE paymentId IN (${placeholders})`).all(...testPaymentIds);
  console.log('\nTotal BillItemAllocation records for test payments:', testAllocations.length);
  console.table(testAllocations.map(a => ({
    id: a.id,
    paymentId: a.paymentId,
    scopeItemId: a.scopeItemId,
    billedQuantity: a.billedQuantity,
    acceptedRate: a.acceptedRate,
    grossAmount: a.grossAmount,
    status: a.status
  })));

  const allocIds = testAllocations.map(a => a.id);
  if (allocIds.length > 0) {
    const allocPlaceholders = allocIds.map(() => '?').join(',');
    testMbAllocations = db.prepare(`SELECT * FROM BillAllocationMeasurementEntry WHERE allocationId IN (${allocPlaceholders})`).all(...allocIds);
    console.log('\nTotal BillAllocationMeasurementEntry records for test allocations:', testMbAllocations.length);
    console.table(testMbAllocations);
  }

  testAudits = db.prepare(`SELECT * FROM BillAllocationAudit WHERE paymentId IN (${placeholders})`).all(...testPaymentIds);
  console.log('\nTotal BillAllocationAudit records for test payments:', testAudits.length);
  console.table(testAudits.map(au => ({
    id: au.id,
    paymentId: au.paymentId,
    action: au.action,
    actorName: au.actorName,
    actorRole: au.actorRole,
    details: au.details,
    createdAt: au.createdAt
  })));
}

// 4. Overall database counts
console.log('\n--- OVERALL DATABASE COUNTS ---');
console.log('Total Payments in dev.db:', db.prepare('SELECT COUNT(*) as c FROM Payment').get().c);
console.log('Total BillItemAllocations in dev.db:', db.prepare('SELECT COUNT(*) as c FROM BillItemAllocation').get().c);
console.log('Total BillAllocationMeasurementEntries in dev.db:', db.prepare('SELECT COUNT(*) as c FROM BillAllocationMeasurementEntry').get().c);
console.log('Total BillAllocationAudits in dev.db:', db.prepare('SELECT COUNT(*) as c FROM BillAllocationAudit').get().c);

// 5. Check ContractScopeRevision for test revisions
const testRevs = db.prepare("SELECT * FROM ContractScopeRevision WHERE amendmentRef LIKE '%VO%' OR id LIKE 'rev-%'").all();
console.log('\nTotal ContractScopeRevision records created during verification:', testRevs.length);
console.table(testRevs);

