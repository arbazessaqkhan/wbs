const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\screenshots';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_b4_3';

if (!fs.existsSync(ARTIFACT_SCREENSHOTS_DIR)) {
  fs.mkdirSync(ARTIFACT_SCREENSHOTS_DIR, { recursive: true });
}

async function getSessionCookie(email, password) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ email, password });
    const req = http.request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData) },
    }, (res) => {
      const setCookies = res.headers['set-cookie'] || [];
      const tokenCookie = setCookies.find(c => c.includes('better-auth.session_token'));
      if (!tokenCookie) return reject(new Error('Cookie not found for ' + email));
      resolve(tokenCookie.split(';')[0].split('=')[1]);
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function main() {
  console.log('Obtaining authentication session for admin...');
  const adminCookie = await getSessionCookie('admin@jkspdc.in', '123456');

  console.log('Launching headless Chrome...');
  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9230',
    '--user-data-dir=' + CHROME_USER_DATA,
    '--window-size=1500,980',
    '--disable-gpu',
    '--no-first-run',
    'about:blank',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9230/json/new', { method: 'PUT' }, (res) => {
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
      value: adminCookie,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    });

    console.log('1. Navigating to Project Detail (Package A)...');
    await sendCommand('Page.navigate', { url: 'http://localhost:3000/projects/pkg-demo-baglihar-01' });
    await new Promise(r => setTimeout(r, 4000));

    // Switch to Contract Administration tab
    console.log('Switching to Contract Administration tab...');
    await sendCommand('Runtime.evaluate', {
      expression: `
        const tab = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Contract Administration'));
        if (tab) tab.click();
      `
    });
    await new Promise(r => setTimeout(r, 2000));

    // Screenshot 1: Delays Register
    console.log('Capturing b4_3_01_contract_admin_delays.png...');
    const ss1 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_3_01_contract_admin_delays.png'), Buffer.from(ss1.data, 'base64'));

    // Switch to EOT Subtab
    console.log('Switching to Extension of Time (EOT) subtab...');
    await sendCommand('Runtime.evaluate', {
      expression: `
        const eotSub = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Extension of Time (EOT)'));
        if (eotSub) eotSub.click();
      `
    });
    await new Promise(r => setTimeout(r, 1200));
    console.log('Capturing b4_3_02_contract_admin_eot.png...');
    const ss2 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_3_02_contract_admin_eot.png'), Buffer.from(ss2.data, 'base64'));

    // Switch to LD Subtab
    console.log('Switching to Liquidated Damages (LD) subtab...');
    await sendCommand('Runtime.evaluate', {
      expression: `
        const ldSub = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Liquidated Damages (LD)'));
        if (ldSub) ldSub.click();
      `
    });
    await new Promise(r => setTimeout(r, 1200));
    console.log('Capturing b4_3_03_contract_admin_ld.png...');
    const ss3 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_3_03_contract_admin_ld.png'), Buffer.from(ss3.data, 'base64'));

    // Switch to Variations Subtab
    console.log('Switching to Variations & Change Orders subtab...');
    await sendCommand('Runtime.evaluate', {
      expression: `
        const voSub = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Variations & Change Orders'));
        if (voSub) voSub.click();
      `
    });
    await new Promise(r => setTimeout(r, 1200));
    console.log('Capturing b4_3_04_contract_admin_variations.png...');
    const ss4 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_3_04_contract_admin_variations.png'), Buffer.from(ss4.data, 'base64'));

    // Switch to Securities Subtab
    console.log('Switching to Securities & BG Lifecycle subtab...');
    await sendCommand('Runtime.evaluate', {
      expression: `
        const secSub = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Securities & BG Lifecycle'));
        if (secSub) secSub.click();
      `
    });
    await new Promise(r => setTimeout(r, 1200));
    console.log('Capturing b4_3_05_contract_admin_securities.png...');
    const ss5 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_3_05_contract_admin_securities.png'), Buffer.from(ss5.data, 'base64'));

    // Navigate to Work Detail and capture Contract Administration cross-package summary
    const db = require('better-sqlite3')('dev.db');
    const work = db.prepare('SELECT id FROM Work LIMIT 1').get();
    db.close();

    if (work) {
      console.log(`Navigating to Work Detail (${work.id})...`);
      await sendCommand('Page.navigate', { url: `http://localhost:3000/works/${work.id}` });
      await new Promise(r => setTimeout(r, 4000));

      await sendCommand('Runtime.evaluate', {
        expression: `
          const workCaTab = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Contract Administration'));
          if (workCaTab) workCaTab.click();
        `
      });
      await new Promise(r => setTimeout(r, 2000));
      console.log('Capturing b4_3_06_work_contract_admin_summary.png...');
      const ss6 = await sendCommand('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_3_06_work_contract_admin_summary.png'), Buffer.from(ss6.data, 'base64'));
    }

    console.log('All 6 screenshots captured successfully!');
  } finally {
    ws.close();
    chromeProc.kill();
  }
}

main().catch(console.error);

