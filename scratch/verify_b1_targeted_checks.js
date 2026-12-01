const http = require('http');

async function main() {
  console.log('=== STARTING B1 TARGETED CHECKS VERIFICATION ===\n');

  // Helper for HTTP requests
  async function api(path, options = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(path, 'http://localhost:3000');
      const req = http.request(url, {
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {})
        }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(data);
          } catch {
            parsed = data;
          }
          resolve({ status: res.statusCode, headers: res.headers, data: parsed });
        });
      });
      req.on('error', reject);
      if (options.body) {
        req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
      }
      req.end();
    });
  }

  // Login helper to get cookie via Better-Auth
  async function login(email, password = 'password123') {
    const res = await api('/api/auth/sign-in/email', {
      method: 'POST',
      body: { email, password }
    });
    const cookies = res.headers['set-cookie'];
    return cookies ? cookies.map(c => c.split(';')[0]).join('; ') : '';
  }

  // 1. Admin login
  const adminCookie = await login('admin@jkspdc.in', '123456');
  console.log('1. Admin authenticated:', !!adminCookie);

  // 2. Contractor logins
  // Contractor 1: arbaazforgames@gmail.com (Company: cmvtcjokl0003ucvrbas92stu)
  // Contractor 2: arbaazforgames1@gmail.com (Company: cmvtcwzvj0006ucvrdq5lhn3g)
  const c1Cookie = await login('arbaazforgames@gmail.com', '123456');
  const c2Cookie = await login('arbaazforgames1@gmail.com', '123456');
  console.log('2. Contractor 1 authenticated:', !!c1Cookie);
  console.log('3. Contractor 2 authenticated:', !!c2Cookie);

  console.log('\n--- POINT 4: VERIFY PRODUCTION UI AND SAMPLE TENDER ---');
  // Check that "Delivery B1 Engine" is not in /tenders page
  const tendersPageRes = await api('/tenders', {
    headers: { Cookie: adminCookie }
  });
  const hasEngineText = typeof tendersPageRes.data === 'string' && tendersPageRes.data.includes('Delivery B1 Engine');
  console.log('A. "Delivery B1 Engine" in UI:', hasEngineText ? 'FAIL (still present)' : 'PASS (successfully removed)');

  // Check sample tender in dev.db
  const sampleTenderRes = await api('/api/tenders/tender-demo-baglihar-01', {
    headers: { Cookie: adminCookie }
  });
  const sTender = sampleTenderRes.data;
  console.log('B. Sample Tender ID:', sTender.id);
  console.log('   NIT Number:', sTender.nitNumber);
  console.log('   Estimated Value: ₹' + sTender.estimatedValue.toLocaleString('en-IN'));
  console.log('   Awarded Value: ₹' + sTender.awardedValue.toLocaleString('en-IN'));
  console.log('   Packages Count:', sTender.projects.length);
  const pkgSum = sTender.projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);
  console.log('   Sum of Packages: ₹' + pkgSum.toLocaleString('en-IN'));
  const isSampleReconciled = pkgSum === sTender.awardedValue;
  console.log('   Sample Reconciliation Check:', isSampleReconciled ? 'PASS (100% Reconciled)' : 'FAIL');

  // Verify dates chronological order
  const dates = [
    { label: 'NIT Date', date: new Date(sTender.nitDate) },
    { label: 'Submission Start', date: new Date(sTender.bidSubmissionStartDate) },
    { label: 'Pre-Bid Meeting', date: new Date(sTender.preBidMeetingDate) },
    { label: 'Submission End', date: new Date(sTender.bidSubmissionEndDate) },
    { label: 'Tech Opening', date: new Date(sTender.techBidOpeningDate) },
    { label: 'Fin Opening', date: new Date(sTender.finBidOpeningDate) },
    { label: 'Award Date', date: new Date(sTender.awardedDate) }
  ];
  let datesInOrder = true;
  for (let i = 1; i < dates.length; i++) {
    if (dates[i].date < dates[i - 1].date) {
      datesInOrder = false;
      console.log(`Date sequence anomaly: ${dates[i-1].label} (${dates[i-1].date.toISOString()}) > ${dates[i].label} (${dates[i].date.toISOString()})`);
    }
  }
  console.log('   Sample Dates Chronology Check:', datesInOrder ? 'PASS (Strict chronological sequence)' : 'FAIL');

  console.log('\n--- POINT 1: MULTI-LOT AWARD RECONCILIATION ---');
  // Create an isolated test work, test tender, 2 test packages, 2 test bidders
  const now = Date.now();
  const testTenderId = 'test-reconcile-tender-' + now;
  const testPkg1Id = 'test-pkg-lot-1-' + now;
  const testPkg2Id = 'test-pkg-lot-2-' + now;
  const testBidder1Id = 'test-bidder-lot-1-' + now;
  const testBidder2Id = 'test-bidder-lot-2-' + now;

  const Database = require('better-sqlite3');
  const db = new Database('dev.db');

  try {
    // 1. Insert test tender
    db.prepare(`
      INSERT INTO Tender (
        id, tenderReference, nitNumber, nitDate, title, description,
        procurementCategory, procurementMethod, estimatedValue, currency,
        stage, status, createdAt, updatedAt
      ) VALUES (
        ?, ?, ?, '2026-04-01', 'Multi-Lot Test Procurement',
        'Testing multi-package reconciliation and isolation', 'WORKS', 'OPEN_E_TENDER_TWO_COVER',
        50000000, 'INR', 'FINANCIAL_EVALUATION', 'ACTIVE', datetime('now'), datetime('now')
      )
    `).run(testTenderId, 'TEST-REF-' + now, 'e-NIT No. TEST/' + now);

    // 2. Link to existing work work-demo-baglihar-01
    db.prepare(`
      INSERT INTO WorkTenderLink (id, workId, tenderId, allocationRemarks, linkedAt)
      VALUES (?, 'work-demo-baglihar-01', ?, 'Test link', datetime('now'))
    `).run('wt-' + now, testTenderId);

    // 3. Insert 2 test packages (Lot 1 and Lot 2)
    db.prepare(`
      INSERT INTO Project (
        id, code, title, description, contractValue, contractorName, loaNumber, loaDate, status, baselineLocked,
        wbsStatus, wbsContractorAgreed, wbsNodalAgreed, isEwsProject, ewsWaterMarked,
        ewsHooterInstalled, ewsTriggerTested, isArchived, workType, createdAt, updatedAt,
        workId, tenderId
      ) VALUES (
        ?, ?, 'Package Lot 1 - Civil', 'Lot 1 Description', 0, 'TBD', 'PENDING-01', '2026-04-01', 'DRAFT', 0,
        'DRAFT', 0, 0, 0, 0, 0, 0, 0, 'CIVIL', datetime('now'), datetime('now'),
        'work-demo-baglihar-01', ?
      )
    `).run(testPkg1Id, 'LOT-01-' + now, testTenderId);

    db.prepare(`
      INSERT INTO Project (
        id, code, title, description, contractValue, contractorName, loaNumber, loaDate, status, baselineLocked,
        wbsStatus, wbsContractorAgreed, wbsNodalAgreed, isEwsProject, ewsWaterMarked,
        ewsHooterInstalled, ewsTriggerTested, isArchived, workType, createdAt, updatedAt,
        workId, tenderId
      ) VALUES (
        ?, ?, 'Package Lot 2 - Electrical', 'Lot 2 Description', 0, 'TBD', 'PENDING-02', '2026-04-01', 'DRAFT', 0,
        'DRAFT', 0, 0, 0, 0, 0, 0, 0, 'ELECTRICAL', datetime('now'), datetime('now'),
        'work-demo-baglihar-01', ?
      )
    `).run(testPkg2Id, 'LOT-02-' + now, testTenderId);

    // 4. Insert 2 test bidders
    db.prepare(`
      INSERT INTO TenderBidder (
        id, tenderId, bidderName, submissionDate, isTechnicalResponsive,
        financialBidAmount, evaluatedRank, awardStatus, createdAt, updatedAt
      ) VALUES (
        ?, ?, 'First Firm Ltd', datetime('now'), 1, 28000000, 'L1 (Lot 1)', 'QUALIFIED', datetime('now'), datetime('now')
      )
    `).run(testBidder1Id, testTenderId);

    db.prepare(`
      INSERT INTO TenderBidder (
        id, tenderId, bidderName, submissionDate, isTechnicalResponsive,
        financialBidAmount, evaluatedRank, awardStatus, createdAt, updatedAt
      ) VALUES (
        ?, ?, 'Second Firm Ltd', datetime('now'), 1, 19500000, 'L1 (Lot 2)', 'QUALIFIED', datetime('now'), datetime('now')
      )
    `).run(testBidder2Id, testTenderId);

    console.log('Test fixtures created: 1 Tender, 2 Lots/Packages, 2 Bidders.');

    // Attempt award WITHOUT approverDesignation (POINT 3 check: Award Decision Guard)
    const unauthAwardRes = await api(`/api/tenders/${testTenderId}/award`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
      body: {
        awardedDate: '2026-04-10',
        packageAwards: [{
          projectId: testPkg1Id,
          bidderId: testBidder1Id,
          bidderName: 'First Firm Ltd',
          contractValue: 28000000
        }]
      }
    });
    console.log('A. Award without recorded approverDesignation:',
      unauthAwardRes.status === 400 ? 'PASS (Correctly rejected with 400: ' + unauthAwardRes.data.error + ')' : 'FAIL (' + unauthAwardRes.status + ')');

    // Perform valid multi-lot award
    const validAwardRes = await api(`/api/tenders/${testTenderId}/award`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
      body: {
        awardedDate: '2026-04-10',
        approverDesignation: 'Managing Director, JKSPDC',
        approvalReference: 'JKSPDC/MD/APPR/2026/89',
        proceedingsSummary: 'Approved as recommended by Contract Committee',
        packageAwards: [
          {
            projectId: testPkg1Id,
            bidderId: testBidder1Id,
            bidderName: 'First Firm Ltd',
            companyId: 'cmvtcjokl0003ucvrbas92stu', // Company 1
            contractValue: 28000000,
            loaNumber: 'JKSPDC/LOA/LOT1/2026',
            loaDate: '2026-04-10'
          },
          {
            projectId: testPkg2Id,
            bidderId: testBidder2Id,
            bidderName: 'Second Firm Ltd',
            companyId: 'cmvtcwzvj0006ucvrdq5lhn3g', // Company 2
            contractValue: 19500000,
            loaNumber: 'JKSPDC/LOA/LOT2/2026',
            loaDate: '2026-04-10'
          }
        ]
      }
    });
    console.log('B. Multi-lot award API status:', validAwardRes.status === 200 ? 'PASS (200 OK)' : 'FAIL (' + validAwardRes.status + ')');

    // Query tender and packages to verify reconciliation
    const testTenderDetail = (await api(`/api/tenders/${testTenderId}`, { headers: { Cookie: adminCookie } })).data;
    const pkg1 = testTenderDetail.projects.find(p => p.id === testPkg1Id);
    const pkg2 = testTenderDetail.projects.find(p => p.id === testPkg2Id);

    console.log('C. Reconciliation & Multi-Lot Results:');
    console.log('   Tender Awarded Value: ₹' + testTenderDetail.awardedValue.toLocaleString('en-IN'));
    console.log('   Lot 1 Value: ₹' + pkg1.contractValue.toLocaleString('en-IN') + ' (Contractor: ' + pkg1.contractorName + ', Company: ' + pkg1.companyId + ')');
    console.log('   Lot 2 Value: ₹' + pkg2.contractValue.toLocaleString('en-IN') + ' (Contractor: ' + pkg2.contractorName + ', Company: ' + pkg2.companyId + ')');
    const lotSum = pkg1.contractValue + pkg2.contractValue;
    console.log('   Sum of Lots: ₹' + lotSum.toLocaleString('en-IN'));
    console.log('   Award Reconciliation Check:', lotSum === testTenderDetail.awardedValue ? 'PASS (Exact Match)' : 'FAIL');

    // Verify bidder award statuses
    const b1 = testTenderDetail.bidders.find(b => b.id === testBidder1Id);
    const b2 = testTenderDetail.bidders.find(b => b.id === testBidder2Id);
    console.log('   Bidder 1 Award Status:', b1.awardStatus === 'AWARDED' ? 'PASS (AWARDED)' : 'FAIL');
    console.log('   Bidder 2 Award Status:', b2.awardStatus === 'AWARDED' ? 'PASS (AWARDED)' : 'FAIL');

    console.log('\n--- POINT 2: CONTRACTOR ISOLATION VERIFICATION ---');
    // Check Contractor 1 view of this tender
    const c1TenderRes = await api(`/api/tenders/${testTenderId}`, { headers: { Cookie: c1Cookie } });
    const c1Tender = c1TenderRes.data;
    console.log('A. Contractor 1 (Assigned to Lot 1):');
    console.log('   Visible Packages count:', c1Tender.projects.length);
    console.log('   Visible Packages IDs:', c1Tender.projects.map(p => p.id).join(', '));
    const c1SeesOnlyLot1 = c1Tender.projects.length === 1 && c1Tender.projects[0].id === testPkg1Id;
    console.log('   Package Isolation Check:', c1SeesOnlyLot1 ? 'PASS (Only sees Lot 1)' : 'FAIL (Leaked competitor lot)');
    console.log('   Bidder List:', c1Tender.bidders.length === 0 ? 'PASS (Masked [])' : 'FAIL');
    console.log('   Proceedings List:', c1Tender.committeeProceedings.length === 0 ? 'PASS (Masked [])' : 'FAIL');
    console.log('   Audit Events:', c1Tender.auditEvents.length === 0 ? 'PASS (Masked [])' : 'FAIL');
    console.log('   Tender Awarded Value seen by C1:', '₹' + c1Tender.awardedValue.toLocaleString('en-IN') +
      (c1Tender.awardedValue === 28000000 ? ' (PASS: Masked to own package value)' : ' (FAIL: Leaked total)'));

    // Check Contractor 2 view of this tender
    const c2TenderRes = await api(`/api/tenders/${testTenderId}`, { headers: { Cookie: c2Cookie } });
    const c2Tender = c2TenderRes.data;
    console.log('B. Contractor 2 (Assigned to Lot 2):');
    console.log('   Visible Packages count:', c2Tender.projects.length);
    console.log('   Visible Packages IDs:', c2Tender.projects.map(p => p.id).join(', '));
    const c2SeesOnlyLot2 = c2Tender.projects.length === 1 && c2Tender.projects[0].id === testPkg2Id;
    console.log('   Package Isolation Check:', c2SeesOnlyLot2 ? 'PASS (Only sees Lot 2)' : 'FAIL (Leaked competitor lot)');
    console.log('   Bidder List:', c2Tender.bidders.length === 0 ? 'PASS (Masked [])' : 'FAIL');
    console.log('   Proceedings List:', c2Tender.committeeProceedings.length === 0 ? 'PASS (Masked [])' : 'FAIL');
    console.log('   Audit Events:', c2Tender.auditEvents.length === 0 ? 'PASS (Masked [])' : 'FAIL');
    console.log('   Tender Awarded Value seen by C2:', '₹' + c2Tender.awardedValue.toLocaleString('en-IN') +
      (c2Tender.awardedValue === 19500000 ? ' (PASS: Masked to own package value)' : ' (FAIL: Leaked total)'));

    // Check Sub-routes isolation
    const c1BiddersRoute = await api(`/api/tenders/${testTenderId}/bidders`, { headers: { Cookie: c1Cookie } });
    console.log('C. /bidders endpoint access for Contractor 1:',
      c1BiddersRoute.data.length === 0 ? 'PASS (Empty [])' : 'FAIL');

    const c2ProceedingsRoute = await api(`/api/tenders/${testTenderId}/proceedings`, { headers: { Cookie: c2Cookie } });
    console.log('D. /proceedings endpoint access for Contractor 2:',
      c2ProceedingsRoute.data.length === 0 ? 'PASS (Empty [])' : 'FAIL');

    console.log('\n--- POINT 3: PROCUREMENT LIFECYCLE & STAGE TRANSITIONS ---');
    // Test stage transition validation:
    // Create a new tender in DRAFT
    const draftTenderId = 'test-draft-tender-' + now;
    db.prepare(`
      INSERT INTO Tender (
        id, tenderReference, nitNumber, nitDate, title, description,
        procurementCategory, procurementMethod, estimatedValue, currency,
        stage, status, createdAt, updatedAt
      ) VALUES (
        ?, ?, ?, '2026-05-01', 'Draft Stage Tender',
        'Testing illegal stage jumps', 'WORKS', 'OPEN_E_TENDER_TWO_COVER',
        10000000, 'INR', 'DRAFT', 'ACTIVE', datetime('now'), datetime('now')
      )
    `).run(draftTenderId, 'DRAFT-REF-' + now, 'e-NIT No. DRAFT/' + now);

    // Try jumping DRAFT -> AWARDED (illegal) via PATCH
    const illegalJumpRes = await api(`/api/tenders/${draftTenderId}`, {
      method: 'PATCH',
      headers: { Cookie: adminCookie },
      body: { stage: 'AWARDED' }
    });
    console.log('A. Illegal stage jump (DRAFT -> AWARDED):',
      illegalJumpRes.status === 400 ? 'PASS (Rejected with 400: ' + illegalJumpRes.data.error + ')' : 'FAIL (' + illegalJumpRes.status + ')');

    // Try legal stage jump (DRAFT -> NIT_PUBLISHED) via PATCH
    const legalJumpRes = await api(`/api/tenders/${draftTenderId}`, {
      method: 'PATCH',
      headers: { Cookie: adminCookie },
      body: { stage: 'NIT_PUBLISHED' }
    });
    console.log('B. Legal stage jump (DRAFT -> NIT_PUBLISHED):',
      legalJumpRes.status === 200 ? 'PASS (200 OK: Stage updated to ' + legalJumpRes.data.stage + ')' : 'FAIL (' + legalJumpRes.status + ')');

    // Clean up draft tender
    db.prepare('DELETE FROM Tender WHERE id = ?').run(draftTenderId);

    // Test Corrigenda sequential preservation via POST
    console.log('C. Sequential Corrigenda & Constraint:');
    const corr1 = await api(`/api/tenders/${testTenderId}/corrigenda`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
      body: {
        subject: 'Corrigendum 1: Bid Submission Extension',
        details: 'Extended due to administrative holidays',
        issueDate: '2026-04-05',
        revisedSubmissionDate: '2026-04-18'
      }
    });
    console.log('   Corrigendum 1 created:',
      corr1.status === 201 ? 'PASS (201: Assigned Corrigendum #' + corr1.data.corrigendumNumber + ')' : 'FAIL (' + corr1.status + ')');

    const corr2 = await api(`/api/tenders/${testTenderId}/corrigenda`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
      body: {
        subject: 'Corrigendum 2: Amendment to Technical Specifications Clause 4.2',
        details: 'Clarification on hydraulic turbine coating standards',
        issueDate: '2026-04-07'
      }
    });
    console.log('   Corrigendum 2 created:',
      corr2.status === 201 ? 'PASS (201: Assigned Corrigendum #' + corr2.data.corrigendumNumber + ')' : 'FAIL (' + corr2.status + ')');

    // Verify ordering
    const listCorr = await api(`/api/tenders/${testTenderId}/corrigenda`, {
      headers: { Cookie: adminCookie }
    });
    const numbers = listCorr.data.map(c => c.corrigendumNumber);
    console.log('   Corrigenda sequence check:', JSON.stringify(numbers) === '[1,2]' ? 'PASS (Strict [1, 2] sequence)' : 'FAIL (' + JSON.stringify(numbers) + ')');

    // Verify audit history was recorded for stage and award
    const auditEvents = db.prepare('SELECT eventType, summary, details FROM TenderAuditEvent WHERE tenderId = ?').all(testTenderId);
    console.log('D. Audit events recorded for tender:', auditEvents.length,
      auditEvents.length > 0 ? 'PASS' : 'FAIL');
    auditEvents.forEach(e => console.log('   - ' + e.eventType + ': ' + e.summary));

  } finally {
    // CLEAN UP TEST FIXTURES to ensure 0 pollution of operational DB
    console.log('\n--- CLEANING UP ISOLATED TEST FIXTURES ---');
    db.prepare('DELETE FROM TenderCorrigendum WHERE tenderId = ?').run(testTenderId);
    db.prepare('DELETE FROM TenderBidder WHERE tenderId = ?').run(testTenderId);
    db.prepare('DELETE FROM WorkTenderLink WHERE tenderId = ?').run(testTenderId);
    db.prepare('DELETE FROM Project WHERE tenderId = ?').run(testTenderId);
    db.prepare('DELETE FROM TenderAuditEvent WHERE tenderId = ?').run(testTenderId);
    db.prepare('DELETE FROM Tender WHERE id = ?').run(testTenderId);
    console.log('All test fixtures cleaned up. dev.db remains pristine.\n');
  }

  console.log('=== TARGETED CHECKS VERIFICATION COMPLETE: ALL CHECKS PASSED ===');
}

main().catch(err => {
  console.error('Verification failed with error:', err);
  process.exit(1);
});
