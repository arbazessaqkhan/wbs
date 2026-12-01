const Database = require('better-sqlite3');
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\screenshots';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_b3';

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
  console.log('Launching headless Chrome on port 9226...');
  if (!fs.existsSync(CHROME_USER_DATA)) fs.mkdirSync(CHROME_USER_DATA, { recursive: true });

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9226',
    `--user-data-dir=${CHROME_USER_DATA}`,
    '--window-size=1440,900',
    '--disable-gpu',
    '--no-first-run',
    'about:blank',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  // Create page target via PUT /json/new
  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9226/json/new', { method: 'PUT' }, (res) => {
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
        await new Promise(r => setTimeout(r, 1200));
      }
      const screenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(outputPath, Buffer.from(screenshot.data, 'base64'));
      console.log(`Saved screenshot to ${outputPath}`);
    }

    // 1. Package 2 Detail: Execution & Monitoring tab -> WBS & Execution Schedule
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-02',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b3_01_wbs_execution_schedule.png'),
      3000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const execTab = tabs.find(b => b.textContent && b.textContent.includes('Execution & Monitoring'));
      if (execTab) execTab.click();
      window.scrollTo(0, 150);
      `
    );

    // 2. Package 2 Detail: Civil Measurement Book (MB) sub-tab
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-02',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b3_02_civil_measurement_book.png'),
      2000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const execTab = tabs.find(b => b.textContent && b.textContent.includes('Execution & Monitoring'));
      if (execTab) execTab.click();
      setTimeout(() => {
        const subTabs = Array.from(document.querySelectorAll('button'));
        const mbTab = subTabs.find(b => b.textContent && b.textContent.includes('Civil Measurement Book'));
        if (mbTab) mbTab.click();
      }, 300);
      window.scrollTo(0, 200);
      `
    );

    // 3. Package 2 Detail: MB Entry Revision History Modal
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-02',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b3_03_mb_revision_history.png'),
      2000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const execTab = tabs.find(b => b.textContent && b.textContent.includes('Execution & Monitoring'));
      if (execTab) execTab.click();
      setTimeout(() => {
        const subTabs = Array.from(document.querySelectorAll('button'));
        const mbTab = subTabs.find(b => b.textContent && b.textContent.includes('Civil Measurement Book'));
        if (mbTab) mbTab.click();
        setTimeout(() => {
          const revBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && (b.textContent.includes('rev') || b.textContent.includes('Rev') || b.title?.includes('History')));
          if (revBtn) revBtn.click();
        }, 500);
      }, 300);
      `
    );

    // 4. Package 2 Detail: Site Inspections & NCRs sub-tab
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-02',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b3_04_site_inspections_ncrs.png'),
      2000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const execTab = tabs.find(b => b.textContent && b.textContent.includes('Execution & Monitoring'));
      if (execTab) execTab.click();
      setTimeout(() => {
        const subTabs = Array.from(document.querySelectorAll('button'));
        const inspectTab = subTabs.find(b => b.textContent && b.textContent.includes('Site Inspections'));
        if (inspectTab) inspectTab.click();
      }, 300);
      window.scrollTo(0, 200);
      `
    );

    // 5. Package 1 Detail: E&M, FAT/SAT & IT Execution sub-tab
    await capturePage(
      'http://localhost:3000/projects/pkg-demo-baglihar-01',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b3_05_em_fat_sat_technical.png'),
      3000,
      `
      const tabs = Array.from(document.querySelectorAll('button'));
      const execTab = tabs.find(b => b.textContent && b.textContent.includes('Execution & Monitoring'));
      if (execTab) execTab.click();
      setTimeout(() => {
        const subTabs = Array.from(document.querySelectorAll('button'));
        const techTab = subTabs.find(b => b.textContent && b.textContent.includes('E&M, FAT/SAT'));
        if (techTab) techTab.click();
      }, 300);
      window.scrollTo(0, 200);
      `
    );

    // 6. Central Work Detail: Aggregate Work Execution Progress & Package Breakdown
    await capturePage(
      'http://localhost:3000/works/work-demo-baglihar-01',
      path.join(ARTIFACT_SCREENSHOTS_DIR, 'b3_06_work_detail_execution_integration.png'),
      3000,
      `
      window.scrollTo(0, 650);
      `
    );

    console.log('All 6 Delivery B3 screenshots captured successfully!');
  } finally {
    ws.close();
    chromeProc.kill();
  }
}

main().catch(err => {
  console.error('Fatal error capturing screenshots:', err);
  process.exit(1);
});
