const Database = require('better-sqlite3');
const fs = require('fs');

function applyB43Schema(dbPath) {
  console.log(`Applying B4.3 Schema to ${dbPath}...`);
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

  // 1. BankGuarantee columns
  const bgCols = existingCols('BankGuarantee');
  const addBgCols = [
    { name: 'workId', sql: 'ALTER TABLE BankGuarantee ADD COLUMN workId TEXT REFERENCES Work(id) ON DELETE SET NULL' },
    { name: 'originalAmount', sql: 'ALTER TABLE BankGuarantee ADD COLUMN originalAmount REAL' },
    { name: 'securedObligation', sql: 'ALTER TABLE BankGuarantee ADD COLUMN securedObligation TEXT' },
    { name: 'beneficiary', sql: 'ALTER TABLE BankGuarantee ADD COLUMN beneficiary TEXT' },
    { name: 'verificationDate', sql: 'ALTER TABLE BankGuarantee ADD COLUMN verificationDate DATETIME' },
    { name: 'verifiedBy', sql: 'ALTER TABLE BankGuarantee ADD COLUMN verifiedBy TEXT' },
    { name: 'invokedAmount', sql: 'ALTER TABLE BankGuarantee ADD COLUMN invokedAmount REAL DEFAULT 0' },
    { name: 'invocationNoticeRef', sql: 'ALTER TABLE BankGuarantee ADD COLUMN invocationNoticeRef TEXT' },
    { name: 'invocationDate', sql: 'ALTER TABLE BankGuarantee ADD COLUMN invocationDate DATETIME' },
    { name: 'invocationOrderRef', sql: 'ALTER TABLE BankGuarantee ADD COLUMN invocationOrderRef TEXT' },
    { name: 'releasedAmount', sql: 'ALTER TABLE BankGuarantee ADD COLUMN releasedAmount REAL DEFAULT 0' },
    { name: 'releaseDate', sql: 'ALTER TABLE BankGuarantee ADD COLUMN releaseDate DATETIME' },
    { name: 'releaseAuthority', sql: 'ALTER TABLE BankGuarantee ADD COLUMN releaseAuthority TEXT' },
    { name: 'releaseOrderRef', sql: 'ALTER TABLE BankGuarantee ADD COLUMN releaseOrderRef TEXT' },
    { name: 'releaseClearanceRef', sql: 'ALTER TABLE BankGuarantee ADD COLUMN releaseClearanceRef TEXT' },
    { name: 'replacementBgNumber', sql: 'ALTER TABLE BankGuarantee ADD COLUMN replacementBgNumber TEXT' },
    { name: 'previousBgNumber', sql: 'ALTER TABLE BankGuarantee ADD COLUMN previousBgNumber TEXT' },
  ];

  for (const col of addBgCols) {
    if (!bgCols.has(col.name)) {
      db.prepare(col.sql).run();
      console.log(`  + BankGuarantee.${col.name}`);
    }
  }

  // 2. BankGuaranteeLifecycleEvent table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS BankGuaranteeLifecycleEvent (
      id TEXT PRIMARY KEY,
      bankGuaranteeId TEXT NOT NULL REFERENCES BankGuarantee(id) ON DELETE CASCADE,
      eventType TEXT NOT NULL,
      previousExpiryDate DATETIME,
      newExpiryDate DATETIME,
      previousClaimExpiryDate DATETIME,
      newClaimExpiryDate DATETIME,
      previousAmount REAL,
      newAmount REAL,
      reason TEXT NOT NULL,
      remarks TEXT,
      referenceNumber TEXT,
      orderReference TEXT,
      performedById TEXT,
      performedByName TEXT,
      performedByRole TEXT,
      delegationRef TEXT,
      supportingDocUrls TEXT DEFAULT '[]',
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_bg_event_bgId ON BankGuaranteeLifecycleEvent(bankGuaranteeId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_bg_event_type ON BankGuaranteeLifecycleEvent(eventType)').run();
  console.log('  + BankGuaranteeLifecycleEvent table created / verified');

  // 3. ContractDelayEvent table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS ContractDelayEvent (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL REFERENCES Project(id) ON DELETE CASCADE,
      workId TEXT REFERENCES Work(id) ON DELETE SET NULL,
      milestoneId TEXT REFERENCES Milestone(id) ON DELETE SET NULL,
      delayRef TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      eventStartDate DATETIME NOT NULL,
      eventEndDate DATETIME,
      reportedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
      recordedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
      causeCategory TEXT NOT NULL,
      delayClassification TEXT NOT NULL,
      responsibleParty TEXT,
      potentialImpactDays INTEGER DEFAULT 0,
      noticeReference TEXT,
      correspondenceRef TEXT,
      supportingDocUrls TEXT DEFAULT '[]',
      reviewingOfficerId TEXT,
      reviewingOfficerName TEXT,
      reviewingOfficerRemarks TEXT,
      status TEXT DEFAULT 'RECORDED',
      createdById TEXT,
      createdByName TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_delay_event_proj ON ContractDelayEvent(projectId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_delay_event_work ON ContractDelayEvent(workId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_delay_event_status ON ContractDelayEvent(status)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_delay_event_classification ON ContractDelayEvent(delayClassification)').run();
  console.log('  + ContractDelayEvent table created / verified');

  // 4. ContractEotRequest table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS ContractEotRequest (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL REFERENCES Project(id) ON DELETE CASCADE,
      workId TEXT REFERENCES Work(id) ON DELETE SET NULL,
      eotRef TEXT UNIQUE NOT NULL,
      submissionType TEXT DEFAULT 'CONTRACTOR_APPLICATION',
      applicationRef TEXT NOT NULL,
      receivedDate DATETIME NOT NULL,
      requestedExtensionDays INTEGER NOT NULL,
      requestedRevisedCompletionDate DATETIME,
      justification TEXT NOT NULL,
      governingClauseRef TEXT,
      supportingDocUrls TEXT DEFAULT '[]',
      relatedDelayEventIds TEXT DEFAULT '[]',
      status TEXT DEFAULT 'SUBMITTED',
      technicalScrutinyRemarks TEXT,
      technicalScrutinizedBy TEXT,
      technicalScrutinizedAt DATETIME,
      recommendationRemarks TEXT,
      recommendedBy TEXT,
      recommendedDays INTEGER,
      recommendedAt DATETIME,
      decision TEXT DEFAULT 'PENDING',
      approvedExtensionDays INTEGER DEFAULT 0,
      previousCompletionDate DATETIME,
      revisedContractualCompletionDate DATETIME,
      decisionReference TEXT,
      decisionIssuedBy TEXT,
      decisionIssuedAt DATETIME,
      decisionRemarks TEXT,
      delegationRef TEXT,
      createdById TEXT,
      createdByName TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_eot_proj ON ContractEotRequest(projectId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_eot_work ON ContractEotRequest(workId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_eot_status ON ContractEotRequest(status)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_eot_decision ON ContractEotRequest(decision)').run();
  console.log('  + ContractEotRequest table created / verified');

  // 5. ContractLdAssessment table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS ContractLdAssessment (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL REFERENCES Project(id) ON DELETE CASCADE,
      workId TEXT REFERENCES Work(id) ON DELETE SET NULL,
      assessmentRef TEXT UNIQUE NOT NULL,
      relevantContractClause TEXT NOT NULL,
      contractOriginalCompletionDate DATETIME NOT NULL,
      approvedEotDays INTEGER DEFAULT 0,
      effectiveCompletionDate DATETIME NOT NULL,
      assessmentDate DATETIME NOT NULL,
      delayDaysTotal INTEGER NOT NULL,
      excludedExcusedDays INTEGER DEFAULT 0,
      concurrentDelayDays INTEGER DEFAULT 0,
      netLdDelayDays INTEGER NOT NULL,
      applicableLdRateDaily REAL NOT NULL,
      contractualCapPercentage REAL NOT NULL,
      contractAuthorisedValue REAL NOT NULL,
      calculatedPotentialLdAmount REAL NOT NULL,
      noticeReference TEXT,
      noticeIssuedDate DATETIME,
      contractorRepresentationDate DATETIME,
      contractorRepresentationRemarks TEXT,
      contractorRepresentationDocUrls TEXT DEFAULT '[]',
      officerRecommendationRemarks TEXT,
      recommendedLdAmount REAL,
      recommendedBy TEXT,
      recommendedAt DATETIME,
      decisionStatus TEXT DEFAULT 'PROPOSED',
      approvedLdAmount REAL,
      decisionReference TEXT,
      decisionIssuedBy TEXT,
      decisionIssuedAt DATETIME,
      decisionRemarks TEXT,
      delegationRef TEXT,
      recoveryStatus TEXT DEFAULT 'PENDING_RECOVERY',
      recoveredAmount REAL DEFAULT 0,
      recoveryPaymentId TEXT REFERENCES Payment(id) ON DELETE SET NULL,
      recoveryRef TEXT,
      createdById TEXT,
      createdByName TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_ld_proj ON ContractLdAssessment(projectId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_ld_work ON ContractLdAssessment(workId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_ld_decision ON ContractLdAssessment(decisionStatus)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_ld_recovery ON ContractLdAssessment(recoveryStatus)').run();
  console.log('  + ContractLdAssessment table created / verified');

  // 6. ContractVariation table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS ContractVariation (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL REFERENCES Project(id) ON DELETE CASCADE,
      workId TEXT REFERENCES Work(id) ON DELETE SET NULL,
      variationRef TEXT UNIQUE NOT NULL,
      variationDate DATETIME NOT NULL,
      title TEXT NOT NULL,
      originatingParty TEXT DEFAULT 'JKSPDC_ENGINEER',
      reason TEXT NOT NULL,
      justification TEXT NOT NULL,
      contractualClauseRef TEXT,
      status TEXT DEFAULT 'DRAFT',
      financialImpact REAL DEFAULT 0,
      timeImpactDays INTEGER DEFAULT 0,
      relatedDelayEventId TEXT,
      relatedEotId TEXT,
      technicalAssessmentRemarks TEXT,
      technicalAssessedBy TEXT,
      technicalAssessedAt DATETIME,
      financeScrutinyRemarks TEXT,
      financeScrutinizedBy TEXT,
      financeScrutinizedAt DATETIME,
      recommendationRemarks TEXT,
      recommendedBy TEXT,
      recommendedAt DATETIME,
      decisionReference TEXT,
      decisionIssuedBy TEXT,
      decisionIssuedAt DATETIME,
      decisionRemarks TEXT,
      delegationRef TEXT,
      previousContractValue REAL NOT NULL,
      revisedContractValue REAL,
      previousCompletionDate DATETIME,
      revisedCompletionDate DATETIME,
      supportingDocUrls TEXT DEFAULT '[]',
      createdById TEXT,
      createdByName TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_vo_proj ON ContractVariation(projectId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_vo_work ON ContractVariation(workId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_vo_status ON ContractVariation(status)').run();
  console.log('  + ContractVariation table created / verified');

  // 7. ContractVariationItem table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS ContractVariationItem (
      id TEXT PRIMARY KEY,
      variationId TEXT NOT NULL REFERENCES ContractVariation(id) ON DELETE CASCADE,
      scopeItemId TEXT REFERENCES ContractScopeItem(id) ON DELETE SET NULL,
      itemAction TEXT NOT NULL,
      itemNumber TEXT NOT NULL,
      description TEXT NOT NULL,
      unit TEXT,
      originalQuantity REAL,
      revisedQuantity REAL,
      quantityChange REAL,
      originalRate REAL,
      revisedRate REAL,
      effectiveRate REAL,
      originalAmount REAL,
      revisedAmount REAL,
      amountChange REAL NOT NULL,
      technicalSpecification TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_vo_item_voId ON ContractVariationItem(variationId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_vo_item_scopeId ON ContractVariationItem(scopeItemId)').run();
  console.log('  + ContractVariationItem table created / verified');

  const integrity = db.pragma('integrity_check');
  const fk = db.pragma('foreign_key_check');
  console.log('Integrity check:', integrity);
  console.log('Foreign key check:', fk);

  db.close();
}

module.exports = { applyB43Schema };

if (require.main === module) {
  const target = process.argv[2] || 'scratch/isolated_test_b4_3.db';
  applyB43Schema(target);
}

