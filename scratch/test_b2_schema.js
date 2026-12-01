const Database = require('better-sqlite3');
const fs = require('fs');

const testDbPath = 'dev.db.b2_test.db';
fs.copyFileSync('dev.db', testDbPath);
const db = new Database(testDbPath);

try {
  console.log('Testing additive schema changes on copy:', testDbPath);

  // 1. Additive columns to Project
  const projectCols = [
    `ALTER TABLE Project ADD COLUMN agreementNumber TEXT;`,
    `ALTER TABLE Project ADD COLUMN agreementDate TEXT;`,
    `ALTER TABLE Project ADD COLUMN agreementDocumentUrl TEXT;`,
    `ALTER TABLE Project ADD COLUMN contractCategory TEXT;`,
    `ALTER TABLE Project ADD COLUMN contractDescription TEXT;`,
    `ALTER TABLE Project ADD COLUMN currency TEXT DEFAULT 'INR';`,
    `ALTER TABLE Project ADD COLUMN engineerInChargeName TEXT;`,
    `ALTER TABLE Project ADD COLUMN engineerInChargeDesignation TEXT;`,
    `ALTER TABLE Project ADD COLUMN engineerInChargeOffice TEXT;`,
    `ALTER TABLE Project ADD COLUMN eicUserId TEXT;`,
    `ALTER TABLE Project ADD COLUMN commencementBasis TEXT;`,
    `ALTER TABLE Project ADD COLUMN commencementTriggerDate TEXT;`,
    `ALTER TABLE Project ADD COLUMN completionPeriodMonths REAL;`,
    `ALTER TABLE Project ADD COLUMN completionPeriodDays INTEGER;`,
    `ALTER TABLE Project ADD COLUMN commencementDate TEXT;`,
    `ALTER TABLE Project ADD COLUMN contractualCompletionDate TEXT;`,
    `ALTER TABLE Project ADD COLUMN commencementRemarks TEXT;`,
    `ALTER TABLE Project ADD COLUMN governingClauseRemarks TEXT;`,
    `ALTER TABLE Project ADD COLUMN commencementRequiresReview INTEGER DEFAULT 0;`
  ];

  for (const sql of projectCols) {
    try {
      db.prepare(sql).run();
    } catch (e) {
      if (!e.message.includes('duplicate column')) throw e;
    }
  }
  console.log('Project columns added successfully.');

  // 2. Additive columns to BankGuarantee
  const bgCols = [
    `ALTER TABLE BankGuarantee ADD COLUMN claimExpiryDate TEXT;`,
    `ALTER TABLE BankGuarantee ADD COLUMN documentUrl TEXT;`,
    `ALTER TABLE BankGuarantee ADD COLUMN remarks TEXT;`,
    `ALTER TABLE BankGuarantee ADD COLUMN instrumentCategory TEXT DEFAULT 'PERFORMANCE_BG';`
  ];

  for (const sql of bgCols) {
    try {
      db.prepare(sql).run();
    } catch (e) {
      if (!e.message.includes('duplicate column')) throw e;
    }
  }
  console.log('BankGuarantee columns added successfully.');

  // 3. Create ContractScopeItem table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS ContractScopeItem (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      itemType TEXT NOT NULL DEFAULT 'BOQ_ITEM',
      itemNumber TEXT NOT NULL,
      description TEXT NOT NULL,
      technicalSpecification TEXT,
      category TEXT,
      unit TEXT,
      quantity REAL,
      acceptedRate REAL,
      totalAmount REAL,
      oemManufacturer TEXT,
      modelNumber TEXT,
      drawingReference TEXT,
      frequency TEXT,
      expectedEvidence TEXT,
      responsibleParty TEXT,
      contractualReference TEXT,
      sourceDocumentRef TEXT,
      displayOrder INTEGER NOT NULL DEFAULT 0,
      revisionNumber INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'ACCEPTED',
      amendmentReference TEXT,
      amendmentDate TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      createdById TEXT,
      FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE
    );
  `).run();

  db.prepare(`CREATE INDEX IF NOT EXISTS idx_cs_project ON ContractScopeItem(projectId);`).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_cs_type ON ContractScopeItem(itemType);`).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_cs_status ON ContractScopeItem(status);`).run();
  console.log('ContractScopeItem table created.');

  // 4. Create ContractScopeRevision table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS ContractScopeRevision (
      id TEXT PRIMARY KEY,
      scopeItemId TEXT NOT NULL,
      projectId TEXT NOT NULL,
      revisionNumber INTEGER NOT NULL,
      changeType TEXT NOT NULL,
      previousQuantity REAL,
      newQuantity REAL,
      previousRate REAL,
      newRate REAL,
      previousAmount REAL,
      newAmount REAL,
      amendmentRef TEXT,
      reason TEXT NOT NULL,
      authorizedBy TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (scopeItemId) REFERENCES ContractScopeItem(id) ON DELETE CASCADE,
      FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE
    );
  `).run();

  db.prepare(`CREATE INDEX IF NOT EXISTS idx_csr_item ON ContractScopeRevision(scopeItemId);`).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_csr_project ON ContractScopeRevision(projectId);`).run();
  console.log('ContractScopeRevision table created.');

  // 5. Create ContractPaymentTerm table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS ContractPaymentTerm (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      milestoneName TEXT NOT NULL,
      sequence INTEGER NOT NULL DEFAULT 1,
      percentage REAL,
      fixedAmount REAL,
      calculationBasis TEXT,
      applicableItemGroup TEXT,
      triggerEvent TEXT NOT NULL,
      requiredEvidence TEXT,
      contractReference TEXT,
      remarks TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE
    );
  `).run();

  db.prepare(`CREATE INDEX IF NOT EXISTS idx_cpt_project ON ContractPaymentTerm(projectId);`).run();
  console.log('ContractPaymentTerm table created.');

  // Check integrity
  const integrity = db.prepare('PRAGMA integrity_check;').get();
  const fks = db.prepare('PRAGMA foreign_key_check;').all();
  console.log('Integrity check:', integrity);
  console.log('Foreign key check:', fks.length === 0 ? 'PASS (0 violations)' : fks);

} finally {
  db.close();
  fs.unlinkSync(testDbPath);
  console.log('Cleaned up test copy:', testDbPath);
}

