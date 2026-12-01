const Database = require('better-sqlite3');
const db = new Database('dev.db', { readonly: true });

console.log('=== PAYMENTS ON PKG-DEMO-BAGLIHAR-02 ===');
const pkg2Payments = db.prepare(`
  SELECT id, projectId, title, invoiceNumber, billType, grossAmount, netDisbursableAmount, releasedAmount, status, isFinalBill, createdAt 
  FROM Payment 
  WHERE projectId = 'pkg-demo-baglihar-02'
  ORDER BY createdAt ASC
`).all();

console.log(`Found ${pkg2Payments.length} payments on pkg-demo-baglihar-02:`);
pkg2Payments.forEach((p, idx) => {
  console.log(`\n[Record #${idx+1}] ID: ${p.id}`);
  console.log(`  Title: ${p.title}`);
  console.log(`  Invoice: ${p.invoiceNumber} | BillType: ${p.billType} | Status: ${p.status}`);
  console.log(`  Gross: ₹${p.grossAmount} | Net: ₹${p.netDisbursableAmount} | Released: ₹${p.releasedAmount}`);
  console.log(`  Created: ${p.createdAt}`);

  // Related BillItemAllocation
  const allocations = db.prepare('SELECT id, scopeItemId, mbEntryId, billedQuantity, grossAmountPaise, grossAmount, status FROM BillItemAllocation WHERE paymentId = ?').all(p.id);
  console.log(`  Allocations (${allocations.length}):`);
  allocations.forEach(a => console.log('   -', JSON.stringify(a)));

  // Related BillAllocationMeasurementEntry
  if (allocations.length > 0) {
    const allocIds = allocations.map(a => a.id);
    const mbEntries = db.prepare(`SELECT * FROM BillAllocationMeasurementEntry WHERE allocationId IN (${allocIds.map(() => '?').join(',')})`).all(...allocIds);
    console.log(`  MB Entries (${mbEntries.length}):`);
    mbEntries.forEach(m => console.log('   -', JSON.stringify(m)));
  }

  // Related PaymentDisbursement
  const disbursements = db.prepare('SELECT * FROM PaymentDisbursement WHERE paymentId = ?').all(p.id);
  console.log(`  Disbursements (${disbursements.length}):`);
  disbursements.forEach(d => console.log('   -', JSON.stringify(d)));

  // Related Audits
  const audits = db.prepare("SELECT * FROM BillAllocationAudit WHERE paymentId = ?").all(p.id);
  console.log(`  Bill Allocation Audits (${audits.length}):`);
  audits.forEach(au => console.log('   -', JSON.stringify(au)));
});

console.log('\n=== PAYMENTS ON OTHER PROJECTS ===');
const otherPayments = db.prepare(`
  SELECT projectId, COUNT(*) as cnt 
  FROM Payment 
  GROUP BY projectId
`).all();
console.log('Payment distribution across projects:');
otherPayments.forEach(op => console.log(`  Project ${op.projectId}: ${op.cnt} payment records`));
