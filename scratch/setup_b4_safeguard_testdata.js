const Database = require('better-sqlite3');
const db = new Database('dev.db');

console.log('--- Setting up B4 Safeguard Test Data ---');

// 1. Assign contractor (arbaazforgames@gmail.com) to pkg-demo-baglihar-02
const contractorUser = db.prepare('SELECT id FROM user WHERE email = ?').get('arbaazforgames@gmail.com');
if (contractorUser) {
  const existingAssigned = db.prepare('SELECT * FROM ProjectUser WHERE projectId = ? AND userId = ?').get('pkg-demo-baglihar-02', contractorUser.id);
  if (!existingAssigned) {
    db.prepare(`
      INSERT INTO ProjectUser (id, projectId, userId, role, isActive, assignedAt)
      VALUES (?, ?, ?, 'CONTRACTOR', 1, datetime('now'))
    `).run(`pu-contractor-${Date.now()}`, 'pkg-demo-baglihar-02', contractorUser.id);
    console.log('✓ Contractor assigned to pkg-demo-baglihar-02');
  } else {
    console.log('✓ Contractor already assigned to pkg-demo-baglihar-02');
  }
}

// 2. Set 2 MB entries to CHECKED / VERIFIED by Site Engineer on scope-bgl2-01
// Entry 0: 2250 sqm, Entry 1: 1200 sqm => Total 3450 sqm verified
db.prepare(`
  UPDATE MeasurementBookEntry 
  SET status = 'CHECKED', checkedByName = 'Er. Rajesh Sharma, AEE', checkedAt = datetime('now')
  WHERE id IN ('cmw3g7l0x0004s4vr10bbehvv', 'cmw3g7l1o0005s4vrpmqw2qac')
`).run();
console.log('✓ Marked 2 MB entries as CHECKED/VERIFIED (3,450 sqm verified)');

// 3. For scope-bgl2-03 (contractual 250 MT), add a verified MB entry of 300 MT to test variation-linked excess
const existingMb03 = db.prepare('SELECT id FROM MeasurementBookEntry WHERE scopeItemId = ?').get('scope-bgl2-03');
if (!existingMb03) {
  db.prepare(`
    INSERT INTO MeasurementBookEntry (
      id, projectId, workId, scopeItemId, mbNumber, pageNumber, entryDate, workLocation,
      description, measuredQuantity, unit, previousCumulativeQty, cumulativeQuantity,
      contractualQuantity, balanceQuantity, status, measuredByName, checkedByName, checkedAt, createdAt, updatedAt
    ) VALUES (
      'mb-test-bgl2-03', 'pkg-demo-baglihar-02', 'work-demo-baglihar-01', 'scope-bgl2-03',
      'MB-BHEP2-GROUT-2026/01', 5, datetime('now'), 'Bifurcation Block',
      'Contact Grouting (Excess beyond 250 MT)', 300.0, 'MT', 0.0, 300.0,
      250.0, -50.0, 'CHECKED', 'Er. Amit Sharma, JE', 'Er. Rajesh Sharma, AEE', datetime('now'), datetime('now'), datetime('now')
    )
  `).run();
  console.log('✓ Created 300 MT verified MB entry for scope-bgl2-03 (50 MT excess beyond 250 MT ceiling)');
} else {
  console.log('✓ Verified MB entry for scope-bgl2-03 already exists');
}

console.log('--- Test Data Setup Complete ---');
