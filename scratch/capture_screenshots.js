const Database = require('better-sqlite3');
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\screenshots';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data';

async function main() {
  console.log('--- Preparing Database Seed for UI Screenshots ---');
  const db = new Database('./dev.db');

  const demoWorkId = 'work-demo-baglihar-01';
  const demoLocationId = 'loc-demo-baglihar-01';
  const demoAssignId = 'assign-demo-baglihar-01';
  const demoTenderId = 'tender-demo-baglihar-01';
  const demoWorkTenderId = 'wt-demo-baglihar-01';
  const demoAuditId1 = 'audit-demo-baglihar-01';
  const demoAuditId2 = 'audit-demo-baglihar-02';
  const demoPkgId = 'pkg-demo-baglihar-01';

  try {
    // Clean any prior demo work
    db.prepare(`DELETE FROM ProjectCompany WHERE projectId = ?`).run(demoPkgId);
    db.prepare(`DELETE FROM Project WHERE id = ?`).run(demoPkgId);
    db.prepare(`DELETE FROM WorkAuditEvent WHERE workId = ?`).run(demoWorkId);
    db.prepare(`DELETE FROM WorkTenderLink WHERE id = ?`).run(demoWorkTenderId);
    db.prepare(`DELETE FROM Tender WHERE id = ?`).run(demoTenderId);
    db.prepare(`DELETE FROM WorkAssignment WHERE id = ?`).run(demoAssignId);
    db.prepare(`DELETE FROM WorkLocation WHERE id = ?`).run(demoLocationId);
    db.prepare(`DELETE FROM Work WHERE id = ?`).run(demoWorkId);

    // 1. Insert Work
    db.prepare(`
      INSERT INTO Work (
        id, workReference, officialReference, title, description, workType, status, priority,
        owningUnitId, createdById, plannedStartDate, plannedEndDate,
        adminApprovalRef, adminApprovalDate, techSanctionRef, techSanctionDate,
        approvedEstimate, createdAt, updatedAt
      )
      VALUES (
        ?, 'WR-2026-HYDRO-001', 'JKSPDC/CE/BGL/2026/W-12',
        'Baglihar HEP Stage-II Powerhouse & Penstock Overhaul',
        'Comprehensive overhaul, runner refurbishment, underwater part inspection, and penstock piezometric instrumentation overhaul.',
        'HYDRO', 'IN_PROGRESS', 'HIGH',
        'cmw0hppke0000a4vr5xwcvm5z', 'cms5vqukj0000j4vr54e83rw4',
        '2026-04-01T00:00:00.000Z', '2027-03-31T00:00:00.000Z',
        'JKSPDC/MD/AA/2026/89', '2026-02-15T00:00:00.000Z',
        'JKSPDC/CE/TS/2026/42', '2026-03-10T00:00:00.000Z',
        125000000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(demoWorkId);

    // 2. Insert Location
    db.prepare(`
      INSERT INTO WorkLocation (
        id, workId, name, description, district, coordinates, createdAt
      )
      VALUES (
        ?, ?, 'Baglihar Stage-II Powerhouse Site', 'Right Bank Cavity, Chanderkote, Chenab Valley', 'Ramban',
        '33.1975, 75.1842', CURRENT_TIMESTAMP
      )
    `).run(demoLocationId, demoWorkId);

    // 3. Insert WorkAssignment
    db.prepare(`
      INSERT INTO WorkAssignment (
        id, workId, userId, assignmentRole, isPrimary, assignedById, assignedAt, isActive, updatedAt
      )
      VALUES (
        ?, ?, 'cms5vkkn400008svrm3fdjkn0', 'NODAL_OFFICER', 1, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP
      )
    `).run(demoAssignId, demoWorkId);

    // 4. Insert Tender & Link
    db.prepare(`
      INSERT INTO Tender (
        id, tenderReference, title, description, estimatedValue, status, createdAt, updatedAt
      )
      VALUES (
        ?, 'e-NIT No. 04 of 2026-27', 'Turnkey Overhaul & Maintenance of Penstock and Turbines at Baglihar-II',
        'Consolidated procurement covering hydro mechanical parts overhaul', 120000000, 'AWARDED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(demoTenderId);

    db.prepare(`
      INSERT INTO WorkTenderLink (
        id, workId, tenderId, allocationRemarks, linkedById, linkedAt
      )
      VALUES (
        ?, ?, ?, 'Consolidated procurement covering hydro mechanical parts overhaul', 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP
      )
    `).run(demoWorkTenderId, demoWorkId, demoTenderId);

    // 5. Insert Linked Project Package
    db.prepare(`
      INSERT INTO Project (
        id, code, title, description, loaNumber, loaDate, contractorName,
        contractValue, ldRatePerDay, maxLdPercentage, status, baselineLocked,
        wbsStatus, wbsContractorAgreed, wbsNodalAgreed, isEwsProject, ewsWaterMarked,
        ewsHooterInstalled, ewsTriggerTested, isArchived, workType, workId, tenderId,
        companyId, createdAt, updatedAt
      )
      VALUES (
        ?, 'PKG-BGL-01', 'Hydro-Mechanical Overhaul Package A',
        'Runner repair, wicket gate realignment and governor oil pressure upgrade',
        'JKSPDC/MD/LOA/2026/104', '2026-03-25', 'M/s Voith-Andritz Consortium',
        65000000, 0.05, 10, 'IN_PROGRESS', 1,
        'BOTH_AGREED', 1, 1, 0, 0,
        0, 0, 0, 'HYDRO', ?, ?,
        'cmvtcjokl0003ucvrbas92stu', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(demoPkgId, demoWorkId, demoTenderId);

    // 6. Insert Audit Events
    db.prepare(`
      INSERT INTO WorkAuditEvent (
        id, workId, eventType, actorUserId, actorNameSnapshot, details, summary, timestamp
      )
      VALUES (
        ?, ?, 'WORK_CREATED', 'cms5vqukj0000j4vr54e83rw4', 'System Administrator',
        '{"title":"Baglihar HEP Stage-II Powerhouse & Penstock Overhaul","estimate":125000000}',
        'Work record created and approved',
        CURRENT_TIMESTAMP
      )
    `).run(demoAuditId1, demoWorkId);

    db.prepare(`
      INSERT INTO WorkAuditEvent (
        id, workId, eventType, actorUserId, actorNameSnapshot, details, summary, timestamp
      )
      VALUES (
        ?, ?, 'PACKAGE_LINKED', 'cms5vqukj0000j4vr54e83rw4', 'System Administrator',
        '{"projectId":"pkg-demo-baglihar-01","projectCode":"PKG-BGL-01","contractValue":65000000}',
        'Contract package PKG-BGL-01 linked to work',
        CURRENT_TIMESTAMP
      )
    `).run(demoAuditId2, demoWorkId);

    console.log('Demo Work record seeded with full relations.');
  } finally {
    db.close();
  }

  // Log in as Admin to obtain session cookie
  console.log('Logging in as Admin over HTTP to get session cookie...');
  const sessionCookie = await new Promise((resolve, reject) => {
    const postData = JSON.stringify({ email: 'admin@jkspdc.in', password: 'Admin@123' });
    const req = http.request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
    }, (res) => {
      const setCookies = res.headers['set-cookie'] || [];
      const tokenCookie = setCookies.find(c => c.includes('better-auth.session_token'));
      if (!tokenCookie) {
        return reject(new Error('Failed to find better-auth.session_token in cookies: ' + JSON.stringify(setCookies)));
      }
      const tokenVal = tokenCookie.split(';')[0].split('=')[1];
      resolve(tokenVal);
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
  console.log('Obtained session token:', sessionCookie.substring(0, 15) + '...');

  // Launch Chrome Headless
  console.log('Launching headless Chrome with remote debugging on port 9222...');
  if (!fs.existsSync(CHROME_USER_DATA)) {
    fs.mkdirSync(CHROME_USER_DATA, { recursive: true });
  }

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9222',
    `--user-data-dir=${CHROME_USER_DATA}`,
    '--window-size=1440,900',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ]);

  // Give Chrome 2 seconds to bind port
  await new Promise(r => setTimeout(r, 2000));

  // Connect to Chrome DevTools Protocol
  console.log('Creating a page target via PUT /json/new...');
  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9222/json/new', { method: 'PUT' }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => { resolve(JSON.parse(data)); });
    });
    req.on('error', reject);
    req.end();
  });

  if (!newPage || !newPage.webSocketDebuggerUrl) {
    throw new Error('Failed to create page target: ' + JSON.stringify(newPage));
  }
  console.log('Connecting to WebSocket:', newPage.webSocketDebuggerUrl);

  const ws = new WebSocket(newPage.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  console.log('Connected to Chrome DevTools Protocol.');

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

    // Set cookie for localhost
    console.log('Injecting auth cookie into browser context...');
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
        console.log('Executing pre-eval script on page...');
        await sendCommand('Runtime.evaluate', { expression: preEval });
        await new Promise(r => setTimeout(r, 800));
      }
      console.log(`Capturing screenshot -> ${outputPath}...`);
      const { data } = await sendCommand('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(outputPath, Buffer.from(data, 'base64'));
      console.log(`Saved screenshot: ${path.basename(outputPath)} (${data.length} bytes base64)`);
    }

    // 1. Work Register
    await capturePage(
      'http://localhost:3000/works',
      path.join(ARTIFACT_SCREENSHOTS_DIR, '01_work_register.png'),
      3000
    );

    // 2. New Work Form
    await capturePage(
      'http://localhost:3000/works/new',
      path.join(ARTIFACT_SCREENSHOTS_DIR, '02_new_work_form.png'),
      2500
    );

    // 3. Work Detail Page (Top section & summary)
    await capturePage(
      `http://localhost:3000/works/${demoWorkId}`,
      path.join(ARTIFACT_SCREENSHOTS_DIR, '03_work_detail.png'),
      3000
    );

    // 4. Contracts & Packages Section (Scrolled to section)
    await capturePage(
      `http://localhost:3000/works/${demoWorkId}`,
      path.join(ARTIFACT_SCREENSHOTS_DIR, '04_contracts_packages_section.png'),
      2000,
      `
        const elem = document.evaluate("//h3[contains(text(), 'Contracts') or contains(text(), 'Packages') or contains(text(), 'Contract Packages')]", document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
        if (elem) {
          elem.scrollIntoView({ behavior: 'instant', block: 'center' });
        } else {
          window.scrollTo(0, 600);
        }
      `
    );

    // 5. Unlinked Projects Queue Modal
    await capturePage(
      `http://localhost:3000/works/${demoWorkId}`,
      path.join(ARTIFACT_SCREENSHOTS_DIR, '05_unlinked_projects_modal.png'),
      2000,
      `
        // Find and click the "Link Existing Project" or "Link Existing Package" button
        const buttons = Array.from(document.querySelectorAll('button'));
        const linkBtn = buttons.find(b => b.textContent.includes('Link Existing') || b.textContent.includes('Link Package'));
        if (linkBtn) {
          linkBtn.click();
        } else {
          console.warn('Link button not found');
        }
      `
    );

    console.log('\n=== ALL 5 UI SCREENSHOTS SUCCESSFULLY CAPTURED! ===');
  } finally {
    ws.close();
    chromeProc.kill();
  }
}

main().catch(err => {
  console.error('Fatal error in capture script:', err);
  process.exit(1);
});
