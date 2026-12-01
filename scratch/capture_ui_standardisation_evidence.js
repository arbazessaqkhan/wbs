const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\audit_evidence';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_ui_std';

if (!fs.existsSync(ARTIFACT_SCREENSHOTS_DIR)) {
  fs.mkdirSync(ARTIFACT_SCREENSHOTS_DIR, { recursive: true });
}

function getSessionCookie(email, password) {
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
    '--remote-debugging-port=9244',
    '--user-data-dir=' + CHROME_USER_DATA,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  console.log('Creating browser tab...');
  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://localhost:9244/json/new', { method: 'PUT' }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.end();
  });

  const ws = new WebSocket(newPage.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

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

    async function setViewport(width, height, isMobile = false) {
      await sendCommand('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: isMobile,
      });
    }

    async function capture(url, fileName, width = 1440, height = 900, isMobile = false, preEval = null, waitMs = 2000) {
      console.log(`Setting viewport ${width}x${height} and navigating to ${url}...`);
      await setViewport(width, height, isMobile);
      await sendCommand('Page.navigate', { url });
      await new Promise(r => setTimeout(r, waitMs));

      if (preEval) {
        console.log(`Executing pre-eval for ${fileName}...`);
        await sendCommand('Runtime.evaluate', { expression: preEval });
        await new Promise(r => setTimeout(r, 800));
      }

      console.log(`Capturing ${fileName}...`);
      const { data } = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const filePath = path.join(ARTIFACT_SCREENSHOTS_DIR, fileName);
      fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
      console.log(`Saved: ${filePath}`);
    }

    // 1. Unauthenticated Login screen
    await capture('http://localhost:3000/login', 'ui_01_login_clean.png', 1440, 900, false);

    // Set cookie
    await sendCommand('Network.setCookie', {
      name: 'better-auth.session_token',
      value: adminCookie,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    });

    // 2. Works Register with Cerulean custom select open
    await capture(
      'http://localhost:3000/works',
      'ui_02_works_register_select.png',
      1440,
      900,
      false,
      `(() => {
        const triggers = document.querySelectorAll('button[role="combobox"]');
        if (triggers.length > 0) triggers[0].click();
      })()`
    );

    // 3. Work detail overview (reorganized 6 tabs, no < > overflow)
    await capture(
      'http://localhost:3000/works/work-demo-baglihar-01',
      'ui_03_work_detail_tabs_clean.png',
      1366,
      768,
      false
    );

    // 4. Work detail Awarded Packages tab (no formula duplicate, PDC-38 clearly marked as Demo/Test Entity)
    await capture(
      'http://localhost:3000/works/work-demo-baglihar-01',
      'ui_04_work_detail_awarded_packages.png',
      1366,
      768,
      false,
      `(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const pkgBtn = buttons.find(b => b.innerText.includes('Awarded Packages'));
        if (pkgBtn) pkgBtn.click();
      })()`
    );

    // 5. Tender Clarifications (clean tabs, "No query text recorded")
    await capture(
      'http://localhost:3000/tenders/test-reconcile-tender-1793869457214',
      'ui_05_tender_clarifications_clean.png',
      1366,
      768,
      false,
      `(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const clarBtn = buttons.find(b => b.innerText.includes('Clarifications'));
        if (clarBtn) clarBtn.click();
      })()`
    );

    // 6. Project Detail 6 Lifecycle Tabs
    await capture(
      'http://localhost:3000/projects/pkg-demo-baglihar-01',
      'ui_06_project_detail_lifecycle_tabs.png',
      1366,
      768,
      false
    );

    // 7. Mobile 390x844 Dashboard (100% full width, no sidebar blowout)
    await capture(
      'http://localhost:3000/dashboard',
      'ui_07_mobile_390_dashboard.png',
      390,
      844,
      true
    );

    // 8. Mobile 390x844 Drawer Open
    await capture(
      'http://localhost:3000/dashboard',
      'ui_08_mobile_390_drawer_open.png',
      390,
      844,
      true,
      `(() => {
        const btn = document.querySelector('button[aria-label="Open Navigation Menu"]');
        if (btn) btn.click();
      })()`
    );

    console.log('All 8 UI standardisation screenshots successfully captured!');
  } finally {
    ws.close();
    chromeProc.kill();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
