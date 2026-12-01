const Database = require('better-sqlite3');
const db = new Database('dev.db');

const existing = db.prepare('SELECT id FROM Project WHERE id = ?').get('pkg-demo-baglihar-02');
if (!existing) {
  db.prepare(`
    INSERT INTO Project (
      id, code, title, description,
      loaNumber, loaDate, contractorName,
      contractValue, ldRatePerDay, maxLdPercentage,
      status, baselineLocked, wbsStatus,
      wbsContractorAgreed, wbsNodalAgreed,
      isEwsProject, ewsWaterMarked, ewsHooterInstalled, ewsTriggerTested,
      isArchived, workType, createdAt, updatedAt,
      companyId, wbsSignoffs, workId, tenderId
    ) VALUES (
      'pkg-demo-baglihar-02', 'PKG-BGL-02', 'Penstock & Valve Refurbishment Package B',
      'Main inlet valve refurbishing and penstock lining protection',
      'JKSPDC/MD/LOA/2026/105', '2026-03-25', 'M/s Voith-Andritz Consortium',
      49500000, 0.05, 10,
      'IN_PROGRESS', 1, 'BOTH_AGREED',
      1, 1,
      0, 0, 0, 0,
      0, 'HYDRO', datetime('now'), datetime('now'),
      'cmvtcjokl0003ucvrbas92stu', '[]', 'work-demo-baglihar-01', 'tender-demo-baglihar-01'
    )
  `).run();
  console.log('Inserted pkg-demo-baglihar-02 successfully.');
} else {
  console.log('pkg-demo-baglihar-02 already exists.');
}

const tender = db.prepare('SELECT id, nitNumber, estimatedValue, awardedValue FROM Tender WHERE id = ?').get('tender-demo-baglihar-01');
const pkgs = db.prepare('SELECT id, code, title, contractValue FROM Project WHERE tenderId = ?').all('tender-demo-baglihar-01');
const sum = pkgs.reduce((acc, p) => acc + (p.contractValue || 0), 0);

console.log('Tender Awarded Value:', tender.awardedValue);
console.log('Sum of Packages Contract Values:', sum);
console.log('Reconciliation status:', sum === tender.awardedValue ? 'PERFECT MATCH' : 'MISMATCH');

