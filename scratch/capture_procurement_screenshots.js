const Database = require('better-sqlite3');
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\screenshots';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_b1';

async function main() {
  console.log('--- Preparing Rich Demonstration Procurement Record in dev.db ---');
  const db = new Database('./dev.db');

  const demoTenderId = 'tender-demo-baglihar-01';
  const demoWorkId = 'work-demo-baglihar-01';

  try {
    // 1. Update demo tender with full B1 fields
    db.prepare(`
      UPDATE Tender
      SET nitNumber = 'e-NIT No. 04 of 2026-27',
          nitDate = '2026-03-01T00:00:00.000Z',
          procurementCategory = 'WORKS',
          procurementMethod = 'OPEN_E_TENDER_TWO_COVER',
          currency = 'INR',
          estimatedValue = 120000000,
          publicationDate = '2026-03-01T00:00:00.000Z',
          bidSubmissionStartDate = '2026-03-05T00:00:00.000Z',
          bidSubmissionEndDate = '2026-03-22T00:00:00.000Z',
          bidOpeningDate = '2026-03-23T00:00:00.000Z',
          preBidMeetingDate = '2026-03-10T00:00:00.000Z',
          preBidMeetingVenue = 'Conference Room, Corporate Office, Srinagar',
          techBidOpeningDate = '2026-03-23T00:00:00.000Z',
          finBidOpeningDate = '2026-03-24T00:00:00.000Z',
          stage = 'AWARDED',
          status = 'AWARDED',
          winningBidderName = 'M/s Voith-Andritz Consortium',
          awardedValue = 114500000,
          awardedDate = '2026-03-25T00:00:00.000Z',
          updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(demoTenderId);

    // 2. Insert Corrigenda
    db.prepare(`DELETE FROM TenderCorrigendum WHERE tenderId = ?`).run(demoTenderId);
    db.prepare(`
      INSERT INTO TenderCorrigendum (id, tenderId, corrigendumNumber, issueDate, subject, details, revisedSubmissionDate, revisedOpeningDate, documentUrl, createdAt, updatedAt)
      VALUES ('corr-demo-01', ?, 1, '2026-03-08', 'Corrigendum-I: Clarification on Turbine Alloy Specifications', 'Specification amended to allow 13Cr4Ni alloy runners as per international standards.', NULL, NULL, '/uploads/corr-1.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    db.prepare(`
      INSERT INTO TenderCorrigendum (id, tenderId, corrigendumNumber, issueDate, subject, details, revisedSubmissionDate, revisedOpeningDate, documentUrl, createdAt, updatedAt)
      VALUES ('corr-demo-02', ?, 2, '2026-03-15', 'Corrigendum-II: Extension of Submission Date', 'Bid submission deadline extended by 3 days following pre-bid representations.', '2026-03-22', '2026-03-23', '/uploads/corr-2.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    // 3. Insert Clarifications
    db.prepare(`DELETE FROM TenderClarification WHERE tenderId = ?`).run(demoTenderId);
    db.prepare(`
      INSERT INTO TenderClarification (id, tenderId, queryNumber, queryText, raisedBy, sourceChannel, receivedDate, response, clarificationDate, answeredById, createdAt, updatedAt)
      VALUES ('clar-demo-01', ?, 1, 'Whether consortium partner experience in 150MW Pelton turbines will be considered for Francis unit qualification?', 'M/s BHEL Ltd', 'PRE_BID_MEETING', '2026-03-10', 'Clarified: As per Clause 3.2, experience must be specifically in high-head Francis turbines of capacity >= 100MW.', '2026-03-12', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    db.prepare(`
      INSERT INTO TenderClarification (id, tenderId, queryNumber, queryText, raisedBy, sourceChannel, receivedDate, response, clarificationDate, answeredById, createdAt, updatedAt)
      VALUES ('clar-demo-02', ?, 2, 'Request for piezometer calibration certificates and cavity layout drawings.', 'M/s Voith-Andritz Consortium', 'OFFICIAL_LETTER', '2026-03-12', 'Drawing Package Annexure-E uploaded on e-tender portal for verified bidders.', '2026-03-14', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    // 4. Insert Bidders & Scrutiny
    db.prepare(`DELETE FROM TenderBidder WHERE tenderId = ?`).run(demoTenderId);
    db.prepare(`
      INSERT INTO TenderBidder (id, tenderId, bidderName, leadPartner, submissionDate, isTechnicalResponsive, technicalScore, technicalEvaluationRemarks, financialBidAmount, evaluatedRank, financialEvaluationRemarks, awardStatus, createdAt, updatedAt)
      VALUES ('bidder-demo-01', ?, 'M/s Voith-Andritz Consortium', 'Voith Hydro GmbH', '2026-03-21', 1, 95.5, 'Meets all criteria; proven execution at Baglihar Stage-I.', 114500000, 'L1', 'Lowest responsive tenderer (L1), 4.58% below approved estimate.', 'AWARDED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    db.prepare(`
      INSERT INTO TenderBidder (id, tenderId, bidderName, leadPartner, submissionDate, isTechnicalResponsive, technicalScore, technicalEvaluationRemarks, financialBidAmount, evaluatedRank, financialEvaluationRemarks, awardStatus, createdAt, updatedAt)
      VALUES ('bidder-demo-02', ?, 'M/s Bharat Heavy Electricals Ltd (BHEL)', 'BHEL Haridwar', '2026-03-22', 1, 91.0, 'Technically responsive; OEM facility verified.', 118200000, 'L2', 'Second lowest responsive bidder (L2).', 'QUALIFIED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    db.prepare(`
      INSERT INTO TenderBidder (id, tenderId, bidderName, submissionDate, isTechnicalResponsive, technicalScore, technicalEvaluationRemarks, awardStatus, createdAt, updatedAt)
      VALUES ('bidder-demo-03', ?, 'M/s Delta Power Services JV', '2026-03-22', 0, 48.0, 'Non-responsive: Did not furnish mandatory performance security of previous completed works.', 'DISQUALIFIED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    // 5. Insert Committee Proceeding
    db.prepare(`DELETE FROM TenderCommitteeProceeding WHERE tenderId = ?`).run(demoTenderId);
    db.prepare(`
      INSERT INTO TenderCommitteeProceeding (id, tenderId, meetingType, meetingDate, proceedingsSummary, recommendations, approverDesignation, isApproved, approvedAt, approvedById, recordedById, createdAt, updatedAt)
      VALUES ('proc-demo-01', ?, 'AWARD_RECOMMENDATION', '2026-03-24', 'Tender Opening & Evaluation Committee opened price bids of technically qualified tenderers. M/s Voith-Andritz Consortium emerged as lowest responsive bidder (L1) at quoted price of ₹11,45,00,000.', 'Committee unanimously recommends award of contract to L1 bidder at ₹11.45 Cr.', 'Managing Director, JKSPDC', 1, '2026-03-25', 'cms75zjfz0005p0vr28tx6z0x', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    // 6. Insert Documents
    db.prepare(`DELETE FROM TenderDocument WHERE tenderId = ?`).run(demoTenderId);
    db.prepare(`
      INSERT INTO TenderDocument (id, tenderId, title, category, fileUrl, submittingParty, sourceChannel, isConfidential, uploadedById, createdAt, updatedAt)
      VALUES ('tdoc-demo-01', ?, 'e-NIT No. 04 of 2026-27 Tender Document', 'NIT', '/uploads/nit-04-baglihar.pdf', 'JKSPDC Corporate Office', 'PORTAL', 0, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    db.prepare(`
      INSERT INTO TenderDocument (id, tenderId, title, category, fileUrl, submittingParty, sourceChannel, isConfidential, uploadedById, createdAt, updatedAt)
      VALUES ('tdoc-demo-02', ?, 'Technical Evaluation Scrutiny Report', 'TECH_EVAL_REPORT', '/uploads/tech-eval-bgl.pdf', 'Evaluation Committee', 'OFFICIAL_LETTER', 1, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    db.prepare(`
      INSERT INTO TenderDocument (id, tenderId, title, category, fileUrl, submittingParty, sourceChannel, isConfidential, uploadedById, createdAt, updatedAt)
      VALUES ('tdoc-demo-03', ?, 'Financial Comparative Statement & L1 Determination', 'FIN_COMPARATIVE_STATEMENT', '/uploads/comparative-statement.pdf', 'Finance Wing', 'OFFICIAL_LETTER', 1, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(demoTenderId);

    console.log('Demo Tender records successfully seeded.');
  } finally {
    db.close();
  }

  // Obtain session token
  console.log('Logging in as Admin over HTTP to get session cookie...');
  const sessionCookie = await new Promise((resolve, reject) => {
    const postData = JSON.stringify({ email: 'admin@jkspdc.in', password: '123456' });
    const req = http.request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData) },
    }, (res) => {
      const setCookies = res.headers['set-cookie'] || [];
      const tokenCookie = setCookies.find(c => c.includes('better-auth.session_token'));
      if (!tokenCookie) return reject(new Error('Cookie not found'));
      resolve(tokenCookie.split(';')[0].split('=')[1]);
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });

  // Launch Chrome
  console.log('Launching headless Chrome on port 9223...');
  if (!fs.existsSync(CHROME_USER_DATA)) fs.mkdirSync(CHROME_USER_DATA, { recursive: true });

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9223',
    `--user-data-dir=${CHROME_USER_DATA}`,
    '--window-size=1440,900',
    '--disable-gpu',
    '--no-first-run',
    'about:blank',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  // Create page target via PUT /json/new
  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9223/json/new', { method: 'PUT' }, (res) => {
      let data = ''; res.on('data', c => data += c);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.end();
  });

  const ws = new WebSocket(newPage.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

  let msgId = 1;
  const pendingRequests = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pendingRequests.has(msg.id)) {
      const { resolve, reject } = pendingRequests.get(msg.id);
      pendingRequests.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  };

  function sendCommand(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = msgId++;
      pendingRequests.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  try {
    await sendCommand('Network.enable');
    await sendCommand('Page.enable');

    await sendCommand('Network.setCookie', {
      name: 'better-auth.session_token',
      value: sessionCookie,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    });

    async function capturePage(url, outputPath, waitMs = 2500, preEval = null) {
      console.log(`Navigating to ${url}...`);
      await sendCommand('Page.navigate', { url });
      await new Promise(r => setTimeout(r, waitMs));
      if (preEval) {
        console.log('Executing script...');
        await sendCommand('Runtime.evaluate', { expression: preEval });
        await new Promise(r => setTimeout(r, 1000));
      }
      const { data } = await sendCommand('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(outputPath, Buffer.from(data, 'base64'));
      console.log(`Saved screenshot: ${path.basename(outputPath)} (${data.length} bytes base64)`);
    }

    // 1. Procurement Register
    await capturePage(
      'http://localhost:3000/tenders',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b1_01_procurement_register.png'),
      3000
    );

    // 2. Tender Detail: Overview & Packages
    await capturePage(
      `http://localhost:3000/tenders/${demoTenderId}`,
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b1_02_tender_overview.png'),
      3000
    );

    // 3. Corrigenda & Addenda Tab
    await capturePage(
      `http://localhost:3000/tenders/${demoTenderId}`,
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b1_03_corrigenda_ledger.png'),
      2000,
      `
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Corrigenda'));
        if (btn) btn.click();
      `
    );

    // 4. Pre-Bid & Clarifications Tab
    await capturePage(
      `http://localhost:3000/tenders/${demoTenderId}`,
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b1_04_prebid_clarifications.png'),
      2000,
      `
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Pre-Bid'));
        if (btn) btn.click();
      `
    );

    // 5. Bidders & Scrutiny Tab
    await capturePage(
      `http://localhost:3000/tenders/${demoTenderId}`,
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b1_05_bidder_scrutiny.png'),
      2000,
      `
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Bidders'));
        if (btn) btn.click();
      `
    );

    // 6. Work Detail - Procurement Integration Tab
    await capturePage(
      `http://localhost:3000/works/${demoWorkId}`,
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b1_06_work_detail_procurement_integration.png'),
      2500,
      `
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Procurement'));
        if (btn) btn.click();
      `
    );

    console.log('\n=== ALL 6 PROCUREMENT WORKFLOW SCREENSHOTS CAPTURED! ===');
  } finally {
    ws.close();
    chromeProc.kill();
  }
}

main().catch(err => {
  console.error('Fatal error during screenshot capture:', err);
  process.exit(1);
});

