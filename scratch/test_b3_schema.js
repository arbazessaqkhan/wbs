const Database = require('better-sqlite3');
const fs = require('fs');

// Copy pre-migration backup to test_b3.db
fs.copyFileSync('dev.db.backup_delivery_b3_premigration.db', 'test_b3.db');
const db = new Database('test_b3.db');

try {
  console.log('Testing B3 schema migration on test_b3.db...');

  // 1. Extend Phase
  const phaseCols = db.prepare('PRAGMA table_info(Phase)').all().map(c => c.name);
  if (!phaseCols.includes('baselineStartDate')) db.prepare('ALTER TABLE Phase ADD COLUMN baselineStartDate TEXT').run();
  if (!phaseCols.includes('baselineEndDate')) db.prepare('ALTER TABLE Phase ADD COLUMN baselineEndDate TEXT').run();
  if (!phaseCols.includes('forecastStartDate')) db.prepare('ALTER TABLE Phase ADD COLUMN forecastStartDate TEXT').run();
  if (!phaseCols.includes('forecastEndDate')) db.prepare('ALTER TABLE Phase ADD COLUMN forecastEndDate TEXT').run();
  if (!phaseCols.includes('progressPercent')) db.prepare('ALTER TABLE Phase ADD COLUMN progressPercent REAL DEFAULT 0').run();

  // 2. Extend Milestone
  const msCols = db.prepare('PRAGMA table_info(Milestone)').all().map(c => c.name);
  if (!msCols.includes('baselineStartDate')) db.prepare('ALTER TABLE Milestone ADD COLUMN baselineStartDate TEXT').run();
  if (!msCols.includes('baselineEndDate')) db.prepare('ALTER TABLE Milestone ADD COLUMN baselineEndDate TEXT').run();
  if (!msCols.includes('forecastStartDate')) db.prepare('ALTER TABLE Milestone ADD COLUMN forecastStartDate TEXT').run();
  if (!msCols.includes('forecastEndDate')) db.prepare('ALTER TABLE Milestone ADD COLUMN forecastEndDate TEXT').run();
  if (!msCols.includes('actualStartDate')) db.prepare('ALTER TABLE Milestone ADD COLUMN actualStartDate TEXT').run();
  if (!msCols.includes('plannedProgressPercent')) db.prepare('ALTER TABLE Milestone ADD COLUMN plannedProgressPercent REAL DEFAULT 0').run();
  if (!msCols.includes('reportedProgressPercent')) db.prepare('ALTER TABLE Milestone ADD COLUMN reportedProgressPercent REAL DEFAULT 0').run();
  if (!msCols.includes('forecastProgressPercent')) db.prepare('ALTER TABLE Milestone ADD COLUMN forecastProgressPercent REAL DEFAULT 0').run();
  if (!msCols.includes('verifiedProgressPercent')) db.prepare('ALTER TABLE Milestone ADD COLUMN verifiedProgressPercent REAL DEFAULT 0').run();
  if (!msCols.includes('scopeItemId')) db.prepare('ALTER TABLE Milestone ADD COLUMN scopeItemId TEXT').run();
  if (!msCols.includes('predecessorIds')) db.prepare("ALTER TABLE Milestone ADD COLUMN predecessorIds TEXT DEFAULT '[]'").run();
  if (!msCols.includes('responsibleParty')) db.prepare("ALTER TABLE Milestone ADD COLUMN responsibleParty TEXT DEFAULT 'CONTRACTOR'").run();
  if (!msCols.includes('verificationStatus')) db.prepare("ALTER TABLE Milestone ADD COLUMN verificationStatus TEXT DEFAULT 'PENDING'").run();
  if (!msCols.includes('progressEvidenceUrl')) db.prepare('ALTER TABLE Milestone ADD COLUMN progressEvidenceUrl TEXT').run();
  if (!msCols.includes('verificationRemarks')) db.prepare('ALTER TABLE Milestone ADD COLUMN verificationRemarks TEXT').run();
  if (!msCols.includes('verifiedById')) db.prepare('ALTER TABLE Milestone ADD COLUMN verifiedById TEXT').run();
  if (!msCols.includes('verifiedByName')) db.prepare('ALTER TABLE Milestone ADD COLUMN verifiedByName TEXT').run();

  // 3. Create MilestoneProgressLog
  db.prepare(`
    CREATE TABLE IF NOT EXISTS MilestoneProgressLog (
      id TEXT PRIMARY KEY,
      milestoneId TEXT NOT NULL,
      projectId TEXT NOT NULL,
      reportedPercent REAL NOT NULL,
      reportedAt TEXT NOT NULL DEFAULT (datetime('now')),
      reportedById TEXT,
      reportedByName TEXT NOT NULL,
      reportedRole TEXT NOT NULL,
      submissionChannel TEXT NOT NULL DEFAULT 'PORTAL',
      evidenceUrl TEXT,
      remarks TEXT,
      isVerified INTEGER NOT NULL DEFAULT 0,
      verifiedPercent REAL,
      verifiedAt TEXT,
      verifiedById TEXT,
      verifiedByName TEXT,
      verificationRemarks TEXT,
      verificationStatus TEXT NOT NULL DEFAULT 'PENDING',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (milestoneId) REFERENCES Milestone(id) ON DELETE CASCADE,
      FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_mpl_milestone ON MilestoneProgressLog(milestoneId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_mpl_project ON MilestoneProgressLog(projectId)').run();

  // 4. Create MeasurementBookEntry
  db.prepare(`
    CREATE TABLE IF NOT EXISTS MeasurementBookEntry (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      workId TEXT,
      scopeItemId TEXT NOT NULL,
      mbNumber TEXT NOT NULL,
      pageNumber INTEGER NOT NULL,
      entryDate TEXT NOT NULL,
      workLocation TEXT NOT NULL,
      description TEXT NOT NULL,
      dimensionLength REAL,
      dimensionBreadth REAL,
      dimensionDepth REAL,
      dimensionParticulars TEXT,
      measuredQuantity REAL NOT NULL,
      unit TEXT NOT NULL,
      previousCumulativeQty REAL NOT NULL DEFAULT 0,
      cumulativeQuantity REAL NOT NULL,
      contractualQuantity REAL,
      balanceQuantity REAL,
      isExcessAuthorized INTEGER NOT NULL DEFAULT 0,
      excessQuantity REAL NOT NULL DEFAULT 0,
      excessAuthorizationRef TEXT,
      documentUrl TEXT,
      measuredById TEXT,
      measuredByName TEXT NOT NULL,
      measuredByDesignation TEXT,
      checkedById TEXT,
      checkedByName TEXT,
      checkedAt TEXT,
      contractorRepresentative TEXT,
      contractorAcknowledged INTEGER NOT NULL DEFAULT 0,
      contractorAcknowledgedAt TEXT,
      submissionChannel TEXT NOT NULL DEFAULT 'JOINT_MEASUREMENT',
      enteredById TEXT,
      status TEXT NOT NULL DEFAULT 'RECORDED',
      remarks TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
      FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL,
      FOREIGN KEY (scopeItemId) REFERENCES ContractScopeItem(id) ON DELETE CASCADE
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_mb_project ON MeasurementBookEntry(projectId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_mb_scope ON MeasurementBookEntry(scopeItemId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_mb_number ON MeasurementBookEntry(mbNumber)').run();

  // 5. Create MeasurementBookRevision
  db.prepare(`
    CREATE TABLE IF NOT EXISTS MeasurementBookRevision (
      id TEXT PRIMARY KEY,
      mbEntryId TEXT NOT NULL,
      revisionNumber INTEGER NOT NULL,
      previousQuantity REAL NOT NULL,
      revisedQuantity REAL NOT NULL,
      changeReason TEXT NOT NULL,
      authorizedBy TEXT NOT NULL,
      amendmentOrderRef TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (mbEntryId) REFERENCES MeasurementBookEntry(id) ON DELETE CASCADE
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_mbr_entry ON MeasurementBookRevision(mbEntryId)').run();

  // 6. Create SiteInspection
  db.prepare(`
    CREATE TABLE IF NOT EXISTS SiteInspection (
      id TEXT PRIMARY KEY,
      inspectionRef TEXT NOT NULL UNIQUE,
      inspectionDate TEXT NOT NULL,
      projectId TEXT NOT NULL,
      workId TEXT,
      phaseId TEXT,
      milestoneId TEXT,
      scopeItemId TEXT,
      location TEXT NOT NULL,
      inspectionType TEXT NOT NULL,
      inspectingOfficerId TEXT,
      inspectingOfficerName TEXT NOT NULL,
      inspectingOfficerDesignation TEXT,
      participants TEXT,
      observations TEXT NOT NULL,
      complianceResult TEXT NOT NULL,
      documentUrls TEXT NOT NULL DEFAULT '[]',
      isNcrIssued INTEGER NOT NULL DEFAULT 0,
      ncrNumber TEXT,
      ncrDescription TEXT,
      correctiveActionRequired TEXT,
      responsibleParty TEXT,
      targetClosureDate TEXT,
      reinspectionDate TEXT,
      reinspectionNotes TEXT,
      closureEvidenceUrl TEXT,
      isClosed INTEGER NOT NULL DEFAULT 0,
      closedAt TEXT,
      closedById TEXT,
      closedByName TEXT,
      verificationStatus TEXT NOT NULL DEFAULT 'VERIFIED',
      submissionChannel TEXT NOT NULL DEFAULT 'OFFICIAL_LETTER',
      enteredById TEXT,
      remarks TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
      FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_insp_project ON SiteInspection(projectId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_insp_work ON SiteInspection(workId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_insp_result ON SiteInspection(complianceResult)').run();

  // 7. Create InspectionAuditLog
  db.prepare(`
    CREATE TABLE IF NOT EXISTS InspectionAuditLog (
      id TEXT PRIMARY KEY,
      inspectionId TEXT NOT NULL,
      action TEXT NOT NULL,
      actorName TEXT NOT NULL,
      actorRole TEXT,
      details TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (inspectionId) REFERENCES SiteInspection(id) ON DELETE CASCADE
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_ial_inspection ON InspectionAuditLog(inspectionId)').run();

  // 8. Create TechnicalEquipmentRecord
  db.prepare(`
    CREATE TABLE IF NOT EXISTS TechnicalEquipmentRecord (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      workId TEXT,
      scopeItemId TEXT,
      recordType TEXT NOT NULL,
      equipmentReference TEXT NOT NULL,
      serialNumber TEXT,
      supplierOem TEXT,
      location TEXT,
      eventDate TEXT NOT NULL,
      quantity REAL,
      unit TEXT,
      procedureReference TEXT,
      observations TEXT NOT NULL,
      outcomeResult TEXT NOT NULL,
      certificateReference TEXT,
      witnesses TEXT,
      responsibleOfficer TEXT,
      defectsIdentified TEXT,
      correctiveAction TEXT,
      documentUrls TEXT NOT NULL DEFAULT '[]',
      isResolved INTEGER NOT NULL DEFAULT 1,
      resolvedAt TEXT,
      submissionChannel TEXT NOT NULL DEFAULT 'OFFICIAL_LETTER',
      enteredById TEXT,
      verifiedById TEXT,
      verifiedByName TEXT,
      verificationStatus TEXT NOT NULL DEFAULT 'VERIFIED',
      remarks TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
      FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL,
      FOREIGN KEY (scopeItemId) REFERENCES ContractScopeItem(id) ON DELETE SET NULL
    )
  `).run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_ter_project ON TechnicalEquipmentRecord(projectId)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_ter_type ON TechnicalEquipmentRecord(recordType)').run();
  db.prepare('CREATE INDEX IF NOT EXISTS idx_ter_scope ON TechnicalEquipmentRecord(scopeItemId)').run();

  // Integrity checks
  const integrity = db.prepare('PRAGMA integrity_check').all();
  console.log('Integrity check on test_b3.db:', integrity);
  const fkCheck = db.prepare('PRAGMA foreign_key_check').all();
  console.log('Foreign key check on test_b3.db violations:', fkCheck.length);

  if (integrity[0].integrity_check === 'ok' && fkCheck.length === 0) {
    console.log('SUCCESS: test_b3.db migrated cleanly with zero errors.');
  } else {
    throw new Error('Integrity or FK check failed');
  }
} finally {
  db.close();
}

