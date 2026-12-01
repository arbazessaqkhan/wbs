const Database = require('better-sqlite3');

async function runIsolatedTests() {
  console.log('=== STARTING DELIVERY B1 ACCEPTANCE TEST SUITE (ISOLATED CLONE) ===');
  const db = new Database('./dev.db.b1_test.db');
  db.pragma('foreign_keys = ON');

  try {
    // -------------------------------------------------------------
    // Test 1: Creating and editing a tender record
    // -------------------------------------------------------------
    console.log('\n--- Test 1: Creating and editing a tender record ---');
    const tenderId = 'tender-b1-test-01';
    db.prepare(`
      INSERT INTO Tender (
        id, tenderReference, nitNumber, nitDate, title, description,
        procurementCategory, procurementMethod, estimatedValue,
        publicationDate, bidSubmissionStartDate, bidSubmissionEndDate,
        bidOpeningDate, preBidMeetingDate, preBidMeetingVenue,
        status, stage, createdById, createdAt, updatedAt
      )
      VALUES (
        ?, 'e-NIT No. 15 of 2026-27', 'NIT-15/JKSPDC/2026', '2026-05-10',
        'Turnkey Electro-Mechanical Overhaul of Chenani HEP Unit-1',
        'Complete overhaul of 3.5MW horizontal Francis turbine, governor, excitation and 33kV switchyard.',
        'WORKS', 'OPEN_E_TENDER_TWO_COVER', 45000000,
        '2026-05-10', '2026-05-15', '2026-06-15',
        '2026-06-16', '2026-05-25', 'Conference Room, Corporate Office, Srinagar',
        'PUBLISHED', 'NIT_PUBLISHED', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(tenderId);

    const createdTender = db.prepare('SELECT * FROM Tender WHERE id = ?').get(tenderId);
    console.log(`Created Tender: ${createdTender.tenderReference} (${createdTender.title})`);
    console.log(`Estimated Value: ₹${createdTender.estimatedValue.toLocaleString('en-IN')}, Stage: ${createdTender.stage}`);

    // Edit tender record
    db.prepare(`
      UPDATE Tender
      SET title = 'Turnkey E&M Overhaul and Modernization of Chenani HEP Unit-1 & Unit-2',
          estimatedValue = 52000000,
          stage = 'PRE_BID',
          updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(tenderId);

    const updatedTender = db.prepare('SELECT * FROM Tender WHERE id = ?').get(tenderId);
    console.log(`Updated Tender Title: ${updatedTender.title}`);
    console.log(`Updated Estimated Value: ₹${updatedTender.estimatedValue.toLocaleString('en-IN')}, Updated Stage: ${updatedTender.stage}`);

    if (updatedTender.estimatedValue !== 52000000 || updatedTender.stage !== 'PRE_BID') {
      throw new Error('Test 1 Failed: Tender update failed');
    }
    console.log('Test 1 Result: PASS');

    // -------------------------------------------------------------
    // Test 2: Linking one tender to multiple Works (Consolidated Procurement)
    // -------------------------------------------------------------
    console.log('\n--- Test 2: Linking one tender to multiple Works ---');
    const work1Id = 'work-b1-test-01';
    const work2Id = 'work-b1-test-02';

    // Insert 2 test works
    db.prepare(`
      INSERT INTO Work (id, workReference, title, workType, status, owningUnitId, createdById, createdAt, updatedAt)
      VALUES (?, 'WR-2026-CH-01', 'Chenani HEP Powerhouse Civil & Underwater Structures', 'CIVIL', 'APPROVED', 'cmw0hppke0000a4vr5xwcvm5z', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(work1Id);

    db.prepare(`
      INSERT INTO Work (id, workReference, title, workType, status, owningUnitId, createdById, createdAt, updatedAt)
      VALUES (?, 'WR-2026-CH-02', 'Chenani HEP Switchyard & Telemetry Upgrade', 'ELECTRICAL', 'APPROVED', 'cmw0hppke0000a4vr5xwcvm5z', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(work2Id);

    // Link tender to both Works
    db.prepare(`
      INSERT INTO WorkTenderLink (id, workId, tenderId, allocationRemarks, linkedById, linkedAt)
      VALUES ('wtl-b1-01', ?, ?, 'Powerhouse overhaul component', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP)
    `).run(work1Id, tenderId);

    db.prepare(`
      INSERT INTO WorkTenderLink (id, workId, tenderId, allocationRemarks, linkedById, linkedAt)
      VALUES ('wtl-b1-02', ?, ?, 'Switchyard and cabling component', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP)
    `).run(work2Id, tenderId);

    const linkedWorks = db.prepare(`
      SELECT w.id, w.workReference, w.title, wtl.allocationRemarks
      FROM Work w
      JOIN WorkTenderLink wtl ON w.id = wtl.workId
      WHERE wtl.tenderId = ?
    `).all(tenderId);

    console.log(`Tender ${tenderId} linked to ${linkedWorks.length} Works:`);
    linkedWorks.forEach(w => console.log(` - ${w.workReference}: ${w.title} [${w.allocationRemarks}]`));

    const tenderRows = db.prepare('SELECT COUNT(*) as count FROM Tender WHERE id = ?').get(tenderId).count;
    console.log(`Unique Tender rows representing both links: ${tenderRows} (Expected: 1, Zero Duplication)`);

    if (linkedWorks.length !== 2 || tenderRows !== 1) {
      throw new Error('Test 2 Failed: Multi-work tender linkage failed');
    }
    console.log('Test 2 Result: PASS');

    // -------------------------------------------------------------
    // Test 3: Linking multiple tenders to one Work
    // -------------------------------------------------------------
    console.log('\n--- Test 3: Linking multiple tenders to one Work ---');
    const tender2Id = 'tender-b1-test-02';
    db.prepare(`
      INSERT INTO Tender (id, tenderReference, title, status, stage, procurementCategory, createdById, createdAt, updatedAt)
      VALUES (?, 'e-NIT No. 16 of 2026-27', 'Supply of Digital Governors for Chenani Units', 'PUBLISHED', 'NIT_PUBLISHED', 'GOODS', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tender2Id);

    db.prepare(`
      INSERT INTO WorkTenderLink (id, workId, tenderId, allocationRemarks, linkedById, linkedAt)
      VALUES ('wtl-b1-03', ?, ?, 'Dedicated governor procurement package', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP)
    `).run(work1Id, tender2Id);

    const tendersForWork1 = db.prepare(`
      SELECT t.id, t.tenderReference, t.title, wtl.allocationRemarks
      FROM Tender t
      JOIN WorkTenderLink wtl ON t.id = wtl.tenderId
      WHERE wtl.workId = ?
    `).all(work1Id);

    console.log(`Work ${work1Id} has ${tendersForWork1.length} linked tenders:`);
    tendersForWork1.forEach(t => console.log(` - ${t.tenderReference}: ${t.title}`));

    if (tendersForWork1.length !== 2) {
      throw new Error('Test 3 Failed: Linking multiple tenders to one work failed');
    }
    console.log('Test 3 Result: PASS');

    // -------------------------------------------------------------
    // Test 4: Recording multiple corrigenda in correct sequence
    // -------------------------------------------------------------
    console.log('\n--- Test 4: Recording multiple corrigenda in correct sequence ---');
    db.prepare(`
      INSERT INTO TenderCorrigendum (id, tenderId, corrigendumNumber, issueDate, subject, details, revisedSubmissionDate, revisedOpeningDate, documentUrl, issuedById, createdAt, updatedAt)
      VALUES ('corr-01', ?, 1, '2026-05-20', 'Corrigendum-I: Extension of Pre-Bid Meeting Date', 'Pre-bid meeting rescheduled from 25-May to 30-May due to administrative reasons.', NULL, NULL, '/uploads/tenders/corr-1.pdf', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    db.prepare(`
      INSERT INTO TenderCorrigendum (id, tenderId, corrigendumNumber, issueDate, subject, details, revisedSubmissionDate, revisedOpeningDate, documentUrl, issuedById, createdAt, updatedAt)
      VALUES ('corr-02', ?, 2, '2026-06-01', 'Corrigendum-II: Extension of Bid Submission and Opening Dates', 'Bid submission deadline extended to 25-June-2026; Bid opening on 26-June-2026.', '2026-06-25', '2026-06-26', '/uploads/tenders/corr-2.pdf', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    db.prepare(`
      INSERT INTO TenderCorrigendum (id, tenderId, corrigendumNumber, issueDate, subject, details, revisedSubmissionDate, revisedOpeningDate, documentUrl, issuedById, createdAt, updatedAt)
      VALUES ('corr-03', ?, 3, '2026-06-10', 'Corrigendum-III: Modification of Technical Specification Clause 4.2', 'Amendment to runner material specification: Grade 13Cr4Ni accepted.', NULL, NULL, '/uploads/tenders/corr-3.pdf', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    const corrigenda = db.prepare('SELECT * FROM TenderCorrigendum WHERE tenderId = ? ORDER BY corrigendumNumber ASC').all(tenderId);
    console.log(`Corrigenda count: ${corrigenda.length}`);
    corrigenda.forEach(c => console.log(` - Corrigendum No. ${c.corrigendumNumber}: "${c.subject}" [Dated: ${c.issueDate}]`));

    // Verify uniqueness of (tenderId, corrigendumNumber)
    let duplicateRejected = false;
    try {
      db.prepare(`
        INSERT INTO TenderCorrigendum (id, tenderId, corrigendumNumber, subject, createdAt, updatedAt)
        VALUES ('corr-dup', ?, 1, 'Duplicate Corrigendum No 1', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(tenderId);
    } catch (e) {
      duplicateRejected = true;
    }
    console.log(`Duplicate corrigendum sequence rejected by DB constraint: ${duplicateRejected}`);

    if (corrigenda.length !== 3 || !duplicateRejected) {
      throw new Error('Test 4 Failed: Corrigenda sequence test failed');
    }
    console.log('Test 4 Result: PASS');

    // -------------------------------------------------------------
    // Test 5: Recording pre-bid information and clarifications
    // -------------------------------------------------------------
    console.log('\n--- Test 5: Recording pre-bid information and clarifications ---');
    db.prepare(`
      INSERT INTO TenderClarification (id, tenderId, queryNumber, queryText, raisedBy, sourceChannel, receivedDate, response, clarificationDate, answeredById, createdAt, updatedAt)
      VALUES ('clar-01', ?, 1, 'Whether ISO 9001:2015 is mandatory for consortium partners or only lead partner?', 'M/s Andritz Hydro Pvt Ltd', 'PRE_BID_MEETING', '2026-05-30', 'Clarified: Lead partner must possess ISO 9001. Other partners must comply with relevant safety certifications.', '2026-06-02', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    db.prepare(`
      INSERT INTO TenderClarification (id, tenderId, queryNumber, queryText, raisedBy, sourceChannel, receivedDate, response, clarificationDate, answeredById, createdAt, updatedAt)
      VALUES ('clar-02', ?, 2, 'Request for site visit to inspect Chenani powerhouse cavity before quotation.', 'M/s Voith Hydro Pvt Ltd', 'OFFICIAL_LETTER', '2026-06-03', 'Site visit permitted on 08-June-2026 with prior intimation to Executive Engineer, Chenani.', '2026-06-05', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    const clarifications = db.prepare('SELECT * FROM TenderClarification WHERE tenderId = ? ORDER BY queryNumber ASC').all(tenderId);
    console.log(`Clarifications recorded: ${clarifications.length}`);
    clarifications.forEach(cl => console.log(` - Q#${cl.queryNumber} from "${cl.raisedBy}" [Channel: ${cl.sourceChannel}]: ${cl.queryText} -> Response: "${cl.response}"`));

    if (clarifications.length !== 2) {
      throw new Error('Test 5 Failed: Clarifications recording failed');
    }
    console.log('Test 5 Result: PASS');

    // -------------------------------------------------------------
    // Test 6: Recording technical and financial bid-opening events
    // -------------------------------------------------------------
    console.log('\n--- Test 6: Recording technical and financial bid-opening events ---');
    // Update tender stage to TECHNICAL_BID_OPENED
    db.prepare(`
      UPDATE Tender
      SET techBidOpeningDate = '2026-06-26T11:00:00.000Z',
          stage = 'TECHNICAL_BID_OPENED'
      WHERE id = ?
    `).run(tenderId);

    // Record Bidders after technical opening
    const bidder1Id = 'bidder-01';
    const bidder2Id = 'bidder-02';
    const bidder3Id = 'bidder-03';

    db.prepare(`
      INSERT INTO TenderBidder (id, tenderId, bidderName, leadPartner, submissionDate, isTechnicalResponsive, technicalScore, technicalEvaluationRemarks, awardStatus, createdAt, updatedAt)
      VALUES (?, ?, 'M/s Andritz Hydro Pvt Ltd', 'Andritz Austria', '2026-06-24', 1, 92.5, 'Meets all experience, turnover and technical requirements.', 'QUALIFIED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(bidder1Id, tenderId);

    db.prepare(`
      INSERT INTO TenderBidder (id, tenderId, bidderName, leadPartner, submissionDate, isTechnicalResponsive, technicalScore, technicalEvaluationRemarks, awardStatus, createdAt, updatedAt)
      VALUES (?, ?, 'M/s Voith Hydro Pvt Ltd', 'Voith Germany', '2026-06-25', 1, 89.0, 'Complies with technical specifications and quality criteria.', 'QUALIFIED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(bidder2Id, tenderId);

    db.prepare(`
      INSERT INTO TenderBidder (id, tenderId, bidderName, submissionDate, isTechnicalResponsive, technicalScore, technicalEvaluationRemarks, awardStatus, createdAt, updatedAt)
      VALUES (?, ?, 'M/s Local Engineering Enterprises', '2026-06-25', 0, 42.0, 'Non-responsive: Did not submit valid EMD; lacks required 3-year audited balance sheet.', 'DISQUALIFIED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(bidder3Id, tenderId);

    // Record Financial Opening
    db.prepare(`
      UPDATE Tender
      SET finBidOpeningDate = '2026-07-05T14:30:00.000Z',
          stage = 'FINANCIAL_EVALUATION'
      WHERE id = ?
    `).run(tenderId);

    // Update financial bids & comparative statement
    db.prepare(`
      UPDATE TenderBidder
      SET financialBidAmount = 47800000,
          evaluatedRank = 'L1',
          financialEvaluationRemarks = 'Lowest responsive bidder (L1). ₹4.78 Cr vs Estimate ₹5.20 Cr.'
      WHERE id = ?
    `).run(bidder1Id);

    db.prepare(`
      UPDATE TenderBidder
      SET financialBidAmount = 49950000,
          evaluatedRank = 'L2',
          financialEvaluationRemarks = 'Second lowest responsive bidder (L2).'
      WHERE id = ?
    `).run(bidder2Id);

    const evaluatedBidders = db.prepare('SELECT * FROM TenderBidder WHERE tenderId = ? ORDER BY evaluatedRank ASC').all(tenderId);
    console.log(`Evaluated bidders count: ${evaluatedBidders.length}`);
    evaluatedBidders.forEach(b => console.log(` - Rank ${b.evaluatedRank || 'N/A'}: ${b.bidderName} (Responsive: ${b.isTechnicalResponsive}, Fin Bid: ₹${b.financialBidAmount?.toLocaleString('en-IN') || 'N/A'})`));

    const l1 = evaluatedBidders.find(b => b.evaluatedRank === 'L1');
    if (!l1 || l1.bidderName !== 'M/s Andritz Hydro Pvt Ltd') {
      throw new Error('Test 6 Failed: Technical & Financial evaluation failed');
    }
    console.log('Test 6 Result: PASS');

    // -------------------------------------------------------------
    // Test 7: Recording bidder evaluation and committee recommendations
    // -------------------------------------------------------------
    console.log('\n--- Test 7: Recording committee proceedings & recommendations ---');
    db.prepare(`
      INSERT INTO TenderCommitteeProceeding (id, tenderId, meetingType, meetingDate, proceedingsSummary, recommendations, approverDesignation, isApproved, approvedAt, approvedById, recordedById, createdAt, updatedAt)
      VALUES ('comm-01', ?, 'TECHNICAL_EVALUATION', '2026-07-01', 'Technical Evaluation Committee examined 3 submitted bids. 2 found responsive, 1 non-responsive.', 'Recommended opening of financial bids of M/s Andritz Hydro and M/s Voith Hydro.', 'Chief Engineer (Procurement)', 1, '2026-07-02', 'cms5vqukj0000j4vr54e83rw4', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    db.prepare(`
      INSERT INTO TenderCommitteeProceeding (id, tenderId, meetingType, meetingDate, proceedingsSummary, recommendations, approverDesignation, isApproved, approvedAt, approvedById, recordedById, createdAt, updatedAt)
      VALUES ('comm-02', ?, 'AWARD_RECOMMENDATION', '2026-07-10', 'Tender Opening & Evaluation Committee opened price bids. M/s Andritz Hydro emerged as lowest responsive tenderer (L1) at ₹4,78,00,000.', 'Committee unanimously recommends contract award to L1 bidder M/s Andritz Hydro at negotiated rate of ₹4.78 Cr.', 'Managing Director, JKSPDC', 1, '2026-07-12', 'cms75zjfz0005p0vr28tx6z0x', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    const proceedings = db.prepare('SELECT * FROM TenderCommitteeProceeding WHERE tenderId = ? ORDER BY meetingDate ASC').all(tenderId);
    console.log(`Committee proceedings: ${proceedings.length}`);
    proceedings.forEach(p => console.log(` - ${p.meetingType}: "${p.proceedingsSummary.substring(0, 50)}..." [Approved: ${p.isApproved ? 'YES' : 'NO'}]`));

    if (proceedings.length !== 2) {
      throw new Error('Test 7 Failed: Committee proceedings recording failed');
    }
    console.log('Test 7 Result: PASS');

    // -------------------------------------------------------------
    // Test 8: Recording procurement outcome and award
    // -------------------------------------------------------------
    console.log('\n--- Test 8: Recording procurement outcome and award ---');
    db.prepare(`
      UPDATE Tender
      SET status = 'AWARDED',
          stage = 'AWARDED',
          winningBidderName = 'M/s Andritz Hydro Pvt Ltd',
          awardedValue = 47800000,
          awardedDate = '2026-07-15T00:00:00.000Z',
          updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(tenderId);

    db.prepare(`
      UPDATE TenderBidder
      SET awardStatus = 'AWARDED'
      WHERE id = ?
    `).run(bidder1Id);

    const awardedTender = db.prepare('SELECT status, stage, winningBidderName, awardedValue, awardedDate FROM Tender WHERE id = ?').get(tenderId);
    console.log(`Tender Award Outcome: Status=${awardedTender.status}, Stage=${awardedTender.stage}, Awardee="${awardedTender.winningBidderName}", Value=₹${awardedTender.awardedValue.toLocaleString('en-IN')}`);

    if (awardedTender.status !== 'AWARDED' || awardedTender.awardedValue !== 47800000) {
      throw new Error('Test 8 Failed: Procurement award outcome failed');
    }
    console.log('Test 8 Result: PASS');

    // -------------------------------------------------------------
    // Test 9: Linking multiple awarded packages to one tender without duplication
    // -------------------------------------------------------------
    console.log('\n--- Test 9: Linking multiple awarded packages to one tender without duplication ---');
    const pkg1Id = 'proj-b1-pkg-01';
    const pkg2Id = 'proj-b1-pkg-02';

    db.prepare(`
      INSERT INTO Project (
        id, code, title, description, loaNumber, loaDate, contractorName,
        contractValue, ldRatePerDay, maxLdPercentage, status, baselineLocked,
        wbsStatus, wbsContractorAgreed, wbsNodalAgreed, isEwsProject, ewsWaterMarked,
        ewsHooterInstalled, ewsTriggerTested, isArchived, workType, workId, tenderId,
        createdAt, updatedAt
      )
      VALUES (
        ?, 'PKG-CH-01', 'Hydro Turbine Refurbishment Package', 'Turbine overhaul works',
        'JKSPDC/MD/LOA/2026/112', '2026-07-15', 'M/s Andritz Hydro Pvt Ltd',
        32000000, 0.05, 10, 'IN_PROGRESS', 0,
        'DRAFT', 0, 0, 0, 0,
        0, 0, 0, 'HYDRO', ?, ?,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(pkg1Id, work1Id, tenderId);

    db.prepare(`
      INSERT INTO Project (
        id, code, title, description, loaNumber, loaDate, contractorName,
        contractValue, ldRatePerDay, maxLdPercentage, status, baselineLocked,
        wbsStatus, wbsContractorAgreed, wbsNodalAgreed, isEwsProject, ewsWaterMarked,
        ewsHooterInstalled, ewsTriggerTested, isArchived, workType, workId, tenderId,
        createdAt, updatedAt
      )
      VALUES (
        ?, 'PKG-CH-02', 'Switchyard Modernization Package', '33kV switchyard works',
        'JKSPDC/MD/LOA/2026/113', '2026-07-15', 'M/s Andritz Hydro Pvt Ltd',
        15800000, 0.05, 10, 'IN_PROGRESS', 0,
        'DRAFT', 0, 0, 0, 0,
        0, 0, 0, 'ELECTRICAL', ?, ?,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(pkg2Id, work2Id, tenderId);

    const linkedPackages = db.prepare(`
      SELECT p.id, p.code, p.title, p.contractValue, p.workId, w.workReference
      FROM Project p
      LEFT JOIN Work w ON p.workId = w.id
      WHERE p.tenderId = ?
    `).all(tenderId);

    console.log(`Tender ${tenderId} produced ${linkedPackages.length} distinct packages across 2 different Works:`);
    linkedPackages.forEach(p => console.log(` - Package ${p.code}: "${p.title}" [Value: ₹${p.contractValue.toLocaleString('en-IN')}] -> Parent Work: ${p.workReference}`));

    const totalTenderRows = db.prepare('SELECT COUNT(*) as c FROM Tender WHERE id = ?').get(tenderId).c;
    console.log(`Total Tender records for all 2 packages and 2 works: ${totalTenderRows} (Zero Duplication)`);

    if (linkedPackages.length !== 2 || totalTenderRows !== 1) {
      throw new Error('Test 9 Failed: Multiple package linkage to single tender failed');
    }
    console.log('Test 9 Result: PASS');

    console.log('\n=== ALL ISOLATED ACCEPTANCE TESTS (1 through 9) PASSED PERFECTLY ===');
  } finally {
    db.close();
  }
}

runIsolatedTests().catch(err => {
  console.error('Fatal error during isolated acceptance tests:', err);
  process.exit(1);
});

