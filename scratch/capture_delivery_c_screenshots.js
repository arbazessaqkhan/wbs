const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\screenshots';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_c2';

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
    '--remote-debugging-port=9245',
    '--user-data-dir=' + CHROME_USER_DATA,
    '--window-size=1500,980',
    '--disable-gpu',
    '--no-first-run',
    'about:blank',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9245/json/new', { method: 'PUT' }, (res) => {
      let data = ''; res.on('data', c => data += c);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.end();
  });

  const ws = new WebSocket(newPage.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

  let idCounter = 1;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg.result);
      pending.delete(msg.id);
    }
  };

  const send = (method, params = {}) => new Promise((resolve) => {
    const id = idCounter++;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });

  await send('Network.enable');
  await send('Page.enable');
  await send('Network.setCookie', {
    name: 'better-auth.session_token',
    value: adminCookie,
    domain: 'localhost',
    path: '/',
    httpOnly: true,
  });

  async function clickButtonText(text) {
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const target = btns.find(b => b.innerText && b.innerText.toLowerCase().includes('${text.toLowerCase()}'));
        if (target) { target.click(); return true; }
        return false;
      })()`,
    });
  }

  // 1. Work Detail - Completion & Closure Tab
  console.log('Navigating to Work detail...');
  await send('Page.navigate', { url: 'http://localhost:3000/works/work-demo-baglihar-01' });
  await new Promise(r => setTimeout(r, 3000));
  await clickButtonText('Completion & Closure');
  await new Promise(r => setTimeout(r, 2000));
  let snap = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'c_01_work_completion_overview.png'), Buffer.from(snap.data, 'base64'));
  console.log('Saved c_01_work_completion_overview.png');

  // Navigate to Package Detail and switch to Completion & Closeout tab
  console.log('Navigating to Project detail...');
  await send('Page.navigate', { url: 'http://localhost:3000/projects/pkg-demo-baglihar-01' });

  // Wait until page has finished loading (spinner gone, button available)
  let loaded = false;
  for (let i = 0; i < 30; i++) {
    const res = await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        return btns.some(b => b.innerText && b.innerText.includes('Completion & Closeout'));
      })()`,
      returnByValue: true,
    });
    if (res && res.result && res.result.value) {
      loaded = true;
      break;
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log('Project detail loaded:', loaded);
  await clickButtonText('Completion & Closeout');
  await new Promise(r => setTimeout(r, 2000));

  // 2. Readiness sub-tab
  await clickButtonText('Completion Readiness');
  await new Promise(r => setTimeout(r, 1500));
  snap = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'c_02_package_readiness_tab.png'), Buffer.from(snap.data, 'base64'));
  console.log('Saved c_02_package_readiness_tab.png');

  // 3. Technical Acceptance sub-tab
  await clickButtonText('Technical Acceptance');
  await new Promise(r => setTimeout(r, 1500));
  snap = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'c_03_technical_acceptance_tab.png'), Buffer.from(snap.data, 'base64'));
  console.log('Saved c_03_technical_acceptance_tab.png');

  // 4. Certificates sub-tab
  await clickButtonText('Certificates');
  await new Promise(r => setTimeout(r, 1500));
  snap = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'c_04_completion_certificates_tab.png'), Buffer.from(snap.data, 'base64'));
  console.log('Saved c_04_completion_certificates_tab.png');

  // 5. Handover sub-tab
  await clickButtonText('Taking-Over / Handover');
  await new Promise(r => setTimeout(r, 1500));
  snap = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'c_05_handover_tab.png'), Buffer.from(snap.data, 'base64'));
  console.log('Saved c_05_handover_tab.png');

  // 6. Warranties and Defects sub-tab
  await clickButtonText('DLP & Warranty');
  await new Promise(r => setTimeout(r, 1500));
  snap = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'c_06_warranties_and_defects_tab.png'), Buffer.from(snap.data, 'base64'));
  console.log('Saved c_06_warranties_and_defects_tab.png');

  // 7. Financial Discharge sub-tab
  await clickButtonText('Financial Discharge');
  await new Promise(r => setTimeout(r, 1500));
  snap = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'c_07_financial_discharge_tab.png'), Buffer.from(snap.data, 'base64'));
  console.log('Saved c_07_financial_discharge_tab.png');

  // 8. Contractual Closure sub-tab
  await clickButtonText('Contractual Closure');
  await new Promise(r => setTimeout(r, 1500));
  snap = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'c_08_contractual_closure_tab.png'), Buffer.from(snap.data, 'base64'));
  console.log('Saved c_08_contractual_closure_tab.png');

  ws.close();
  chromeProc.kill();
  console.log('Successfully captured all Delivery C screenshots.');
}

main().catch(err => {
  console.error('Screenshot error:', err);
  process.exit(1);
});
