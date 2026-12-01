const Database = require('better-sqlite3');
const db = new Database('dev.db', { readonly: true });

console.log('=== AUDIT OF 90 B4.2 TEST BILLS IN DEV.DB ===');
const pkg1Payments = db.prepare(`
  SELECT id, invoiceNumber, title, status, grossAmount, releasedAmount, billType, createdAt 
  FROM Payment 
  WHERE projectId = 'pkg-demo-baglihar-01'
  ORDER BY createdAt ASC
`).all();

console.log(`Total bills on pkg-demo-baglihar-01: ${pkg1Payments.length}`);

const pIds = pkg1Payments.map(p => p.id);
const placeholders = pIds.map(() => '?').join(',');

const allocs = db.prepare(`SELECT count(*) as cnt FROM BillItemAllocation WHERE paymentId IN (${placeholders})`).get(...pIds);
const disbs = db.prepare(`SELECT count(*) as cnt FROM PaymentDisbursement WHERE paymentId IN (${placeholders})`).get(...pIds);
const audits = db.prepare(`SELECT count(*) as cnt FROM BillAllocationAudit WHERE paymentId IN (${placeholders})`).get(...pIds);

// MB allocations
const allocRows = db.prepare(`SELECT id FROM BillItemAllocation WHERE paymentId IN (${placeholders})`).all(...pIds);
let mbCount = 0;
if (allocRows.length > 0) {
  const aPlaceholders = allocRows.map(() => '?').join(',');
  const mbRes = db.prepare(`SELECT count(*) as cnt FROM BillAllocationMeasurementEntry WHERE allocationId IN (${aPlaceholders})`).get(...allocRows.map(a => a.id));
  mbCount = mbRes.cnt;
}

console.log(`Associated records:`);
console.log(`  - BillItemAllocation records: ${allocs.cnt}`);
console.log(`  - BillAllocationMeasurementEntry records: ${mbCount}`);
console.log(`  - PaymentDisbursement records: ${disbs.cnt}`);
console.log(`  - BillAllocationAudit records: ${audits.cnt}`);

// Breakdown by billType
const typeBreakdown = db.prepare(`
  SELECT billType, count(*) as count, sum(grossAmount) as totalGross, sum(releasedAmount) as totalReleased
  FROM Payment 
  WHERE projectId = 'pkg-demo-baglihar-01'
  GROUP BY billType
`).all();
console.log('\nBreakdown by billType:', typeBreakdown);

// Breakdown by status
const statusBreakdown = db.prepare(`
  SELECT status, count(*) as count, sum(grossAmount) as totalGross, sum(releasedAmount) as totalReleased
  FROM Payment 
  WHERE projectId = 'pkg-demo-baglihar-01'
  GROUP BY status
`).all();
console.log('\nBreakdown by status:', statusBreakdown);

// Invoice prefixes
const prefixes = {};
pkg1Payments.forEach(p => {
  const prefix = p.invoiceNumber ? p.invoiceNumber.split('-').slice(0, 2).join('-') : 'NO_INV';
  prefixes[prefix] = (prefixes[prefix] || 0) + 1;
});
console.log('\nInvoice Prefixes distribution:', prefixes);

