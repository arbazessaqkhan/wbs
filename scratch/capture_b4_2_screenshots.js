const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\screenshots';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_b4_2';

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
  const adminCookie = await getSessionCookie('admin@jkspdc.in', '123456');

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9229',
    '--user-data-dir=' + CHROME_USER_DATA,
    '--window-size=1500,980',
    '--disable-gpu',
    '--no-first-run',
    'about:blank',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9229/json/new', { method: 'PUT' }, (res) => {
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

    console.log('1. Navigating to Bill & Payment Dashboard...');
    await sendCommand('Page.navigate', { url: 'http://localhost:3000/payments' });
    await new Promise(r => setTimeout(r, 3500));
    const ss1 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_2_01_bill_dashboard.png'), Buffer.from(ss1.data, 'base64'));
    console.log('Saved b4_2_01_bill_dashboard.png');

    console.log('2. Opening Bill Submission Modal (7 Bill Categories)...');
    await sendCommand('Runtime.evaluate', {
      expression: `
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && (b.textContent.includes('Submit New Bill') || b.textContent.includes('New Bill') || b.textContent.includes('Record Payment')));
        if (btn) btn.click();
      `
    });
    await new Promise(r => setTimeout(r, 1200));
    const ss2 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_2_02_new_bill_modal.png'), Buffer.from(ss2.data, 'base64'));
    console.log('Saved b4_2_02_new_bill_modal.png');

    // Close modal by clicking cancel or pressing Escape
    await sendCommand('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape' });
    await sendCommand('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' });
    await new Promise(r => setTimeout(r, 800));

    console.log('3. Opening Disbursement Modal for Approved Bill...');
    await sendCommand('Runtime.evaluate', {
      expression: `
        const disbBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Record Disbursement'));
        if (disbBtn) disbBtn.click();
      `
    });
    await new Promise(r => setTimeout(r, 1200));
    const ss3 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_2_03_payment_disbursement_modal.png'), Buffer.from(ss3.data, 'base64'));
    console.log('Saved b4_2_03_payment_disbursement_modal.png');

    // Close modal
    await sendCommand('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape' });
    await sendCommand('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' });
    await new Promise(r => setTimeout(r, 800));

    console.log('4. Switching to Technical Verification Tab...');
    await sendCommand('Runtime.evaluate', {
      expression: `
        const tvTab = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Technical Verification'));
        if (tvTab) tvTab.click();
      `
    });
    await new Promise(r => setTimeout(r, 1000));
    const ss4 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_2_04_technical_verification_tab.png'), Buffer.from(ss4.data, 'base64'));
    console.log('Saved b4_2_04_technical_verification_tab.png');

    console.log('All screenshots captured successfully!');
  } finally {
    ws.close();
    chromeProc.kill();
  }
}

main().catch(console.error);

