const Database = require('better-sqlite3');
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\screenshots';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_b2';

async function main() {
  if (!fs.existsSync(ARTIFACT_SCREENSHOTS_DIR)) {
    fs.mkdirSync(ARTIFACT_SCREENSHOTS_DIR, { recursive: true });
  }

  // Obtain session token for admin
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
  console.log('Launching headless Chrome on port 9224...');
  if (!fs.existsSync(CHROME_USER_DATA)) fs.mkdirSync(CHROME_USER_DATA, { recursive: true });

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9224',
    `--user-data-dir=${CHROME_USER_DATA}`,
    '--window-size=1440,900',
    '--disable-gpu',
    '--no-first-run',
    'about:blank',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  // Create page target via PUT /json/new
  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9224/json/new', { method: 'PUT' }, (res) => {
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
        await sendCommand('Runtime.evaluate', { expression: preEval });
        await new Promise(r => setTimeout(r, 1000));
      }
      const screenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(outputPath, Buffer.from(screenshot.data, 'base64'));
      console.log(`Saved screenshot to ${outputPath}`);
    }

    // 1. Work Detail showing contract packages with agreement, commencement, scope & BG stats
    await capturePage(
      'http://localhost:3000/works/work-demo-baglihar-01',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b2_01_work_packages_overview.png'),
      3000,
      `window.scrollTo(0, 1100);`
    );

    // 2. Package 1 Detail: Contract Identity & Duration sub-tab
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-01',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b2_02_contract_terms.png'),
      3000,
      `window.scrollTo(0, 200);`
    );

    // 3. Package 1 Detail: Scope & BOQ Workspace (Equipment & Deliverables)
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-01',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b2_03_scope_boq_workspace.png'),
      3000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const scopeTab = tabs.find(b => b.textContent && b.textContent.includes('Scope & Schedule'));
      if (scopeTab) scopeTab.click();
      window.scrollTo(0, 250);
      `
    );

    // 4. Package 1 Detail: Revision History Modal
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-01',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b2_04_scope_revision_ledger.png'),
      3000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const scopeTab = tabs.find(b => b.textContent && b.textContent.includes('Scope & Schedule'));
      if (scopeTab) scopeTab.click();
      setTimeout(() => {
        const revBtns = Array.from(document.querySelectorAll('button'));
        const revBtn = revBtns.find(b => b.textContent && b.textContent.includes('Rev History'));
        if (revBtn) revBtn.click();
      }, 500);
      `
    );

    // 5. Package 2 Detail: Civil Package Item-Wise BOQ
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-02',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b2_05_civil_boq_package.png'),
      3000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const scopeTab = tabs.find(b => b.textContent && b.textContent.includes('Scope & Schedule'));
      if (scopeTab) scopeTab.click();
      window.scrollTo(0, 250);
      `
    );

    // 6. Package 1 Detail: Payment Schedule (Milestone Terms)
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-01',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b2_06_payment_schedule_terms.png'),
      3000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const payTab = tabs.find(b => b.textContent && b.textContent.includes('Payment Schedule'));
      if (payTab) payTab.click();
      window.scrollTo(0, 250);
      `
    );

    // 7. Package 1 Detail: Securities & Bank Guarantees
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-01',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b2_07_contract_securities.png'),
      3000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const secTab = tabs.find(b => b.textContent && b.textContent.includes('Securities'));
      if (secTab) secTab.click();
      window.scrollTo(0, 200);
      `
    );

    console.log('--- ALL 7 SCREENSHOTS CAPTURED SUCCESSFULLY ---');
  } finally {
    try { ws.close(); } catch (_) {}
    chromeProc.kill('SIGTERM');
  }
}

main().catch(err => {
  console.error('Screenshot capture failed:', err);
  process.exit(1);
});

