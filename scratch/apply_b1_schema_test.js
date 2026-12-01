const Database = require('better-sqlite3');

function runMigration(dbPath) {
  console.log(`Applying Delivery B1 Schema to ${dbPath}...`);
  const db = new Database(dbPath);

  db.pragma('foreign_keys = OFF'); // standard SQLite migration practice

  // 1. Add columns to Tender
  const tenderCols = db.prepare('PRAGMA table_info(Tender)').all().map(c => c.name);
  const newCols = [
    { name: 'nitNumber', type: 'TEXT' },
    { name: 'nitDate', type: 'DATETIME' },
    { name: 'procurementCategory', type: 'TEXT DEFAULT "WORKS"' },
    { name: 'procurementMethod', type: 'TEXT DEFAULT "OPEN_E_TENDER_TWO_COVER"' },
    { name: 'currency', type: 'TEXT DEFAULT "INR"' },
    { name: 'bidSubmissionStartDate', type: 'DATETIME' },
    { name: 'bidSubmissionEndDate', type: 'DATETIME' },
    { name: 'bidOpeningDate', type: 'DATETIME' },
    { name: 'preBidMeetingDate', type: 'DATETIME' },
    { name: 'preBidMeetingVenue', type: 'TEXT' },
    { name: 'techBidOpeningDate', type: 'DATETIME' },
    { name: 'finBidOpeningDate', type: 'DATETIME' },
    { name: 'evalCompletedDate', type: 'DATETIME' },
    { name: 'awardedDate', type: 'DATETIME' },
    { name: 'winningBidderName', type: 'TEXT' },
    { name: 'awardedValue', type: 'REAL' },
    { name: 'stage', type: 'TEXT DEFAULT "NIT_PUBLISHED"' },
    { name: 'createdById', type: 'TEXT REFERENCES User(id) ON DELETE SET NULL' },
  ];

  for (const col of newCols) {
    if (!tenderCols.includes(col.name)) {
      console.log(`Adding column Tender.${col.name}...`);
      db.prepare(`ALTER TABLE Tender ADD COLUMN ${col.name} ${col.type}`).run();
    }
  }

  // 2. Create TenderCorrigendum
  db.prepare(`
    CREATE TABLE IF NOT EXISTS TenderCorrigendum (
      id TEXT PRIMARY KEY,
      tenderId TEXT NOT NULL REFERENCES Tender(id) ON DELETE CASCADE,
      corrigendumNumber INTEGER NOT NULL,
      issueDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      subject TEXT NOT NULL,
      details TEXT,
      revisedSubmissionDate DATETIME,
      revisedOpeningDate DATETIME,
      documentUrl TEXT,
      issuedById TEXT REFERENCES User(id) ON DELETE SET NULL,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(tenderId, corrigendumNumber)
    )
  `).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_corrigendum_tender ON TenderCorrigendum(tenderId)`).run();

  // 3. Create TenderClarification
  db.prepare(`
    CREATE TABLE IF NOT EXISTS TenderClarification (
      id TEXT PRIMARY KEY,
      tenderId TEXT NOT NULL REFERENCES Tender(id) ON DELETE CASCADE,
      queryNumber INTEGER NOT NULL,
      queryText TEXT NOT NULL,
      raisedBy TEXT NOT NULL,
      sourceChannel TEXT NOT NULL DEFAULT 'LETTER',
      receivedDate DATETIME,
      response TEXT,
      clarificationDate DATETIME,
      answeredById TEXT REFERENCES User(id) ON DELETE SET NULL,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_clarification_tender ON TenderClarification(tenderId)`).run();

  // 4. Create TenderBidder
  db.prepare(`
    CREATE TABLE IF NOT EXISTS TenderBidder (
      id TEXT PRIMARY KEY,
      tenderId TEXT NOT NULL REFERENCES Tender(id) ON DELETE CASCADE,
      bidderName TEXT NOT NULL,
      leadPartner TEXT,
      consortiumDetails TEXT,
      submissionDate DATETIME,
      isTechnicalResponsive BOOLEAN,
      technicalScore REAL,
      technicalEvaluationRemarks TEXT,
      financialBidAmount REAL,
      evaluatedRank TEXT,
      financialEvaluationRemarks TEXT,
      awardStatus TEXT NOT NULL DEFAULT 'PENDING',
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_bidder_tender ON TenderBidder(tenderId)`).run();

  // 5. Create TenderCommitteeProceeding
  db.prepare(`
    CREATE TABLE IF NOT EXISTS TenderCommitteeProceeding (
      id TEXT PRIMARY KEY,
      tenderId TEXT NOT NULL REFERENCES Tender(id) ON DELETE CASCADE,
      meetingType TEXT NOT NULL,
      meetingDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      proceedingsSummary TEXT NOT NULL,
      recommendations TEXT,
      approverDesignation TEXT,
      isApproved BOOLEAN NOT NULL DEFAULT 0,
      approvedAt DATETIME,
      approvedById TEXT REFERENCES User(id) ON DELETE SET NULL,
      recordedById TEXT REFERENCES User(id) ON DELETE SET NULL,
      documentUrl TEXT,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_committee_tender ON TenderCommitteeProceeding(tenderId)`).run();

  // 6. Create TenderDocument
  db.prepare(`
    CREATE TABLE IF NOT EXISTS TenderDocument (
      id TEXT PRIMARY KEY,
      tenderId TEXT NOT NULL REFERENCES Tender(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      fileUrl TEXT NOT NULL,
      fileSize INTEGER,
      mimeType TEXT,
      documentDate DATETIME,
      receivedDate DATETIME,
      submittingParty TEXT,
      sourceChannel TEXT DEFAULT 'OFFICIAL_CHANNEL',
      version INTEGER NOT NULL DEFAULT 1,
      isLatest BOOLEAN NOT NULL DEFAULT 1,
      isConfidential BOOLEAN NOT NULL DEFAULT 1,
      uploadedById TEXT NOT NULL REFERENCES User(id),
      verifiedById TEXT REFERENCES User(id) ON DELETE SET NULL,
      verifiedAt DATETIME,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_tenderdoc_tender ON TenderDocument(tenderId)`).run();

  // 7. Create TenderAuditEvent
  db.prepare(`
    CREATE TABLE IF NOT EXISTS TenderAuditEvent (
      id TEXT PRIMARY KEY,
      tenderId TEXT NOT NULL REFERENCES Tender(id) ON DELETE CASCADE,
      eventType TEXT NOT NULL,
      actorUserId TEXT REFERENCES User(id) ON DELETE SET NULL,
      actorNameSnapshot TEXT NOT NULL,
      summary TEXT,
      details TEXT,
      timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_tenderaudit_tender ON TenderAuditEvent(tenderId)`).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_tenderaudit_time ON TenderAuditEvent(timestamp)`).run();

  db.pragma('foreign_keys = ON');

  // Verify
  const integrity = db.pragma('integrity_check');
  const fk = db.pragma('foreign_key_check');

  console.log('Integrity check:', integrity);
  console.log('Foreign key check:', fk);

  db.close();
  return { integrity, fk };
}

runMigration('./dev.db.b1_test.db');

