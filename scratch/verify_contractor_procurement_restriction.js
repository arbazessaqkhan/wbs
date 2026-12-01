const Database = require('better-sqlite3');
const http = require('http');

async function main() {
  console.log('=== TEST 10: CONTRACTOR PROCUREMENT RESTRICTION VERIFICATION ===');
  const db = new Database('./dev.db');

  const contractorEmail = 'arbaazforgames@gmail.com';
  const contractorCompanyId = 'cmvtcjokl0003ucvrbas92stu';

  // We set up a tender with confidential documents, bidders, and proceedings
  const tenderId = 'tender-sec-test-01';
  const workId = 'work-sec-test-01';
  const pkgId = 'pkg-sec-test-01';

  try {
    // 1. Clean previous residues
    db.prepare(`DELETE FROM TenderDocument WHERE tenderId = ?`).run(tenderId);
    db.prepare(`DELETE FROM TenderCommitteeProceeding WHERE tenderId = ?`).run(tenderId);
    db.prepare(`DELETE FROM TenderBidder WHERE tenderId = ?`).run(tenderId);
    db.prepare(`DELETE FROM Project WHERE id = ?`).run(pkgId);
    db.prepare(`DELETE FROM WorkTenderLink WHERE tenderId = ?`).run(tenderId);
    db.prepare(`DELETE FROM Work WHERE id = ?`).run(workId);
    db.prepare(`DELETE FROM Tender WHERE id = ?`).run(tenderId);

    // 2. Insert Work
    db.prepare(`
      INSERT INTO Work (id, workReference, title, workType, status, owningUnitId, createdById, createdAt, updatedAt)
      VALUES (?, 'WR-SEC-01', 'Confidential Procurement Work', 'HYDRO', 'APPROVED', 'cmw0hppke0000a4vr5xwcvm5z', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(workId);

    // 3. Insert Tender with confidential data
    db.prepare(`
      INSERT INTO Tender (
        id, tenderReference, title, status, stage, procurementCategory, estimatedValue, createdById, createdAt, updatedAt
      )
      VALUES (
        ?, 'e-NIT No. 99 of 2026-27', 'Confidential Hydro Overhaul Tender', 'PUBLISHED', 'FINANCIAL_EVALUATION', 'WORKS', 60000000, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(tenderId);

    // Link tender to work
    db.prepare(`
      INSERT INTO WorkTenderLink (id, workId, tenderId, linkedById, linkedAt)
      VALUES ('wtl-sec-01', ?, ?, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP)
    `).run(workId, tenderId);

    // Insert 2 bidders (Confidential evaluation data)
    db.prepare(`
      INSERT INTO TenderBidder (id, tenderId, bidderName, isTechnicalResponsive, technicalScore, financialBidAmount, evaluatedRank, awardStatus, createdAt, updatedAt)
      VALUES ('b-sec-01', ?, 'M/s Secret Bidder A', 1, 95.0, 58000000, 'L1', 'RECOMMENDED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    db.prepare(`
      INSERT INTO TenderBidder (id, tenderId, bidderName, isTechnicalResponsive, technicalScore, financialBidAmount, evaluatedRank, awardStatus, createdAt, updatedAt)
      VALUES ('b-sec-02', ?, 'M/s Secret Bidder B', 1, 88.0, 62000000, 'L2', 'QUALIFIED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    // Insert confidential committee proceeding
    db.prepare(`
      INSERT INTO TenderCommitteeProceeding (id, tenderId, meetingType, meetingDate, proceedingsSummary, recommendations, approverDesignation, isApproved, recordedById, createdAt, updatedAt)
      VALUES ('comm-sec-01', ?, 'FINANCIAL_EVALUATION', '2026-06-15', 'Confidential comparative statement deliberations', 'Unanimously recommend L1 Bidder A', 'Managing Director', 1, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    // Insert 1 public doc and 1 confidential doc
    db.prepare(`
      INSERT INTO TenderDocument (id, tenderId, title, category, fileUrl, isConfidential, uploadedById, createdAt, updatedAt)
      VALUES ('tdoc-pub-01', ?, 'Public e-NIT Tender Notice', 'NIT', '/uploads/nit-notice.pdf', 0, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    db.prepare(`
      INSERT INTO TenderDocument (id, tenderId, title, category, fileUrl, isConfidential, uploadedById, createdAt, updatedAt)
      VALUES ('tdoc-conf-01', ?, 'Internal Evaluation Report & Marks', 'TECH_EVAL_REPORT', '/uploads/secret-eval.pdf', 1, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(tenderId);

    // Helper for HTTP requests
    function makeRequest(method, path, body = null, headers = {}) {
      return new Promise((resolve, reject) => {
        const parsedUrl = new URL(path, 'http://localhost:3000');
        const reqHeaders = { ...headers };
        let payload = null;
        if (body) {
          payload = typeof body === 'string' ? body : JSON.stringify(body);
          reqHeaders['Content-Type'] = 'application/json';
          reqHeaders['Content-Length'] = Buffer.byteLength(payload);
        }

        const options = {
          hostname: parsedUrl.hostname,
          port: parsedUrl.port,
          path: parsedUrl.pathname + parsedUrl.search,
          method,
          headers: reqHeaders,
        };

        const req = http.request(options, (res) => {
          let resData = '';
          res.on('data', (chunk) => { resData += chunk; });
          res.on('end', () => {
            let json = null;
            try { json = JSON.parse(resData); } catch (e) { json = resData; }
            resolve({ statusCode: res.statusCode, headers: res.headers, setCookie: res.headers['set-cookie'], data: json });
          });
        });
        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
      });
    }

    async function login(email, password) {
      const res = await makeRequest('POST', '/api/auth/sign-in/email', { email, password });
      if (res.statusCode !== 200) throw new Error(`Login failed for ${email}`);
      const rawCookies = res.setCookie || [];
      return rawCookies.map(c => c.split(';')[0]).join('; ');
    }

    // Step A: Login Contractor
    console.log(`Logging in Contractor (${contractorEmail})...`);
    const contractorCookie = await login(contractorEmail, '123456');

    // Step B: Contractor attempts to access an UNRELATED tender (no package assigned)
    console.log('\n--- Test 10.1: Contractor accessing unrelated tender via URL / API ---');
    const resUnrelated = await makeRequest('GET', `/api/tenders/${tenderId}`, null, { Cookie: contractorCookie });
    console.log(`Status for unrelated tender: ${resUnrelated.statusCode} (Expected: 403 Forbidden)`);
    if (resUnrelated.statusCode !== 403) {
      throw new Error(`FAILURE: Contractor was not blocked from accessing unrelated tender! Status: ${resUnrelated.statusCode}`);
    }

    // Step C: Assign Contractor's package to this tender
    console.log('\nLinking contractor package to tender...');
    db.prepare(`
      INSERT INTO Project (
        id, code, title, description, loaNumber, loaDate, contractorName,
        contractValue, ldRatePerDay, maxLdPercentage, status, baselineLocked,
        wbsStatus, wbsContractorAgreed, wbsNodalAgreed, isEwsProject, ewsWaterMarked,
        ewsHooterInstalled, ewsTriggerTested, isArchived, workType, workId, tenderId, companyId,
        createdAt, updatedAt
      )
      VALUES (
        ?, 'PKG-SEC-01', 'Contractor Package', 'Civil package',
        'LOA-SEC-01', '2026-06-01', 'First Firm',
        20000000, 0.05, 10, 'IN_PROGRESS', 0,
        'DRAFT', 0, 0, 0, 0,
        0, 0, 0, 'HYDRO', ?, ?, ?,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(pkgId, workId, tenderId, contractorCompanyId);

    // Step D: Contractor now queries the tender endpoint
    console.log('\n--- Test 10.2: Contractor accessing linked tender endpoint ---');
    const resLinked = await makeRequest('GET', `/api/tenders/${tenderId}`, null, { Cookie: contractorCookie });
    console.log(`Status for linked tender: ${resLinked.statusCode} (Expected: 200 OK)`);
    if (resLinked.statusCode !== 200) {
      throw new Error(`Failed to fetch linked tender: ${resLinked.statusCode}`);
    }

    const tData = resLinked.data;
    console.log(`Bidders visible to Contractor: ${tData.bidders ? tData.bidders.length : 0} (Expected: 0)`);
    console.log(`Committee proceedings visible to Contractor: ${tData.committeeProceedings ? tData.committeeProceedings.length : 0} (Expected: 0)`);
    console.log(`Documents returned to Contractor: ${tData.documents ? tData.documents.length : 0} (Expected: 1 public document, 0 confidential)`);
    
    const hasConfidentialDoc = tData.documents?.some(d => d.isConfidential === true || d.id === 'tdoc-conf-01');
    console.log(`Confidential document leaked: ${hasConfidentialDoc} (Expected: false)`);

    if (tData.bidders?.length > 0 || tData.committeeProceedings?.length > 0 || hasConfidentialDoc) {
      throw new Error('SECURITY FAILURE: Confidential procurement data leaked to contractor!');
    }

    // Step E: Direct sub-route calls by contractor
    console.log('\n--- Test 10.3: Contractor direct API queries to restricted endpoints ---');
    const resBiddersDirect = await makeRequest('GET', `/api/tenders/${tenderId}/bidders`, null, { Cookie: contractorCookie });
    console.log(`Direct GET /bidders returns: ${JSON.stringify(resBiddersDirect.data)} (Expected: [])`);

    const resProcDirect = await makeRequest('GET', `/api/tenders/${tenderId}/proceedings`, null, { Cookie: contractorCookie });
    console.log(`Direct GET /proceedings returns: ${JSON.stringify(resProcDirect.data)} (Expected: [])`);

    const resDocsDirect = await makeRequest('GET', `/api/tenders/${tenderId}/documents`, null, { Cookie: contractorCookie });
    console.log(`Direct GET /documents returned count: ${resDocsDirect.data.length} (Expected: 1, only public)`);
    const leakedInDirect = resDocsDirect.data.some(d => d.isConfidential === true);
    console.log(`Confidential doc in direct endpoint: ${leakedInDirect} (Expected: false)`);

    if (resBiddersDirect.data.length !== 0 || resProcDirect.data.length !== 0 || leakedInDirect) {
      throw new Error('SECURITY FAILURE: Direct API sub-routes leaked restricted procurement records!');
    }

    console.log('\n=== TEST 10 (CONTRACTOR RESTRICTION) PASSED PERFECTLY ===');
    console.log('Summary:');
    console.log('- Unassigned tender access by contractor: Blocked with HTTP 403 Forbidden.');
    console.log('- Linked tender query: Bidders, rankings, scores, and committee proceedings completely omitted.');
    console.log('- Confidential evaluation documents: 100% hidden, only public NIT returned.');
    console.log('- Direct API endpoints: Strictly filtered with zero cross-tenant or commercial leakage.');

  } finally {
    // Clean up test records
    console.log('\nCleaning up security test fixtures from dev.db...');
    db.prepare(`DELETE FROM TenderDocument WHERE tenderId = ?`).run(tenderId);
    db.prepare(`DELETE FROM TenderCommitteeProceeding WHERE tenderId = ?`).run(tenderId);
    db.prepare(`DELETE FROM TenderBidder WHERE tenderId = ?`).run(tenderId);
    db.prepare(`DELETE FROM Project WHERE id = ?`).run(pkgId);
    db.prepare(`DELETE FROM WorkTenderLink WHERE tenderId = ?`).run(tenderId);
    db.prepare(`DELETE FROM Work WHERE id = ?`).run(workId);
    db.prepare(`DELETE FROM Tender WHERE id = ?`).run(tenderId);
    db.close();
    console.log('dev.db cleanly restored.');
  }
}

main().catch(err => {
  console.error('Fatal error during Test 10:', err);
  process.exit(1);
});

