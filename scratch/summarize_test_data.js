const Database = require('better-sqlite3');
const db = new Database('dev.db');

const testPayments = db.prepare(`
  SELECT id, projectId, raBillNumber, amount, grossAmount, status, createdAt 
  FROM Payment 
  WHERE raBillNumber LIKE 'RA-HARDENED-%' 
     OR raBillNumber LIKE 'RA-SAFEGUARD-%' 
     OR raBillNumber LIKE 'RA-RACE-%' 
     OR raBillNumber LIKE 'RA-CONCUR-%' 
     OR raBillNumber LIKE 'RA-EXCESS-%'
`).all();

console.log('=== TEST PAYMENT RECORDS IN DEV.DB ===');
console.table(testPayments);

const testPaymentIds = testPayments.map(p => p.id);
const placeholders = testPaymentIds.map(() => '?').join(',');

const testAllocs = db.prepare(`SELECT id, paymentId, scopeItemId, billedQuantity, acceptedRate, grossAmount, status FROM BillItemAllocation WHERE paymentId IN (${placeholders})`).all(...testPaymentIds);
console.log('=== TEST ALLOCATIONS IN DEV.DB ===');
console.table(testAllocs);

const allocIds = testAllocs.map(a => a.id);
const allocPlaceholders = allocIds.map(() => '?').join(',');
const testMbEntries = db.prepare(`SELECT id, allocationId, mbEntryId, allocatedQuantity, mbNumber, pageNumber, measuredBy, checkedBy FROM BillAllocationMeasurementEntry WHERE allocationId IN (${allocPlaceholders})`).all(...allocIds);
console.log('=== TEST MB TRACEABILITY ENTRIES IN DEV.DB ===');
console.table(testMbEntries);

const testAudits = db.prepare(`SELECT id, paymentId, action, actorName, actorRole, details, createdAt FROM BillAllocationAudit WHERE paymentId IN (${placeholders})`).all(...testPaymentIds);
console.log('=== TEST AUDIT RECORDS IN DEV.DB ===');
console.table(testAudits);

const testRev = db.prepare("SELECT id, scopeItemId, revisionNumber, changeType, previousQuantity, newQuantity, amendmentRef, authorizedBy, approvalStatus FROM ContractScopeRevision WHERE amendmentRef LIKE '%VO%'").all();
console.log('=== TEST VARIATION ORDER REVISIONS IN DEV.DB ===');
console.table(testRev);

