const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const AUDIT_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\audit_evidence';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_audit';

if (!fs.existsSync(AUDIT_DIR)) {
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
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
    '--remote-debugging-port=9250',
    '--user-data-dir=' + CHROME_USER_DATA,
    '--window-size=1440,900',
    '--disable-gpu',
    '--no-first-run',
    'about:blank',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9250/json/new', { method: 'PUT' }, (res) => {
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

  async function snap(filename) {
    const res = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(AUDIT_DIR, filename), Buffer.from(res.data, 'base64'));
    console.log(`Saved ${filename}`);
  }

  async function setViewport(width, height) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 768,
    });
    await new Promise(r => setTimeout(r, 800));
  }

  async function navigateAndWait(url, waitTime = 2500) {
    await send('Page.navigate', { url });
    await new Promise(r => setTimeout(r, waitTime));
  }

  // 1. Desktop 1440x900 screenshots
  console.log('Capturing Desktop 1440x900 evidence...');
  await setViewport(1440, 900);

  // 1.1 Dashboard
  await navigateAndWait('http://localhost:3000/dashboard');
  await snap('desktop_01_dashboard.png');

  // 1.2 Works Register
  await navigateAndWait('http://localhost:3000/works');
  await snap('desktop_02_works_register.png');

  // 1.3 Work Detail
  await navigateAndWait('http://localhost:3000/works/work-demo-baglihar-01');
  await snap('desktop_03_work_detail_overview.png');

  // 1.4 Procurement Register
  await navigateAndWait('http://localhost:3000/tenders');
  await snap('desktop_04_tenders_register.png');

  // 1.5 Tender Detail
  await navigateAndWait('http://localhost:3000/tenders/tender-demo-baglihar-01');
  await snap('desktop_05_tender_detail.png');

  // 1.6 Projects (Packages) Register
  await navigateAndWait('http://localhost:3000/projects');
  await snap('desktop_06_projects_register.png');

  // 1.7 Package Detail (showing 12 horizontal tabs)
  await navigateAndWait('http://localhost:3000/projects/pkg-demo-baglihar-01');
  await snap('desktop_07_package_detail_tabs.png');

  // 1.8 Payments & Financials Register
  await navigateAndWait('http://localhost:3000/payments');
  await snap('desktop_08_payments_register.png');

  // 1.9 Admin & Governance
  await navigateAndWait('http://localhost:3000/admin');
  await snap('desktop_09_admin_governance.png');

  // 2. Responsive Viewports: Laptop 1366, Tablet 1024, Tablet Portrait 768, Mobile 390
  console.log('Capturing responsive viewports...');

  // 2.1 Laptop 1366x768 (Package Detail - tabs overflow)
  await setViewport(1366, 768);
  await navigateAndWait('http://localhost:3000/projects/pkg-demo-baglihar-01');
  await snap('laptop_1366_package_detail.png');

  // 2.2 Tablet Landscape 1024x768 (Works Register)
  await setViewport(1024, 768);
  await navigateAndWait('http://localhost:3000/works');
  await snap('tablet_landscape_1024_works.png');

  // 2.3 Tablet Portrait 768x1024 (Dashboard & Work Detail)
  await setViewport(768, 1024);
  await navigateAndWait('http://localhost:3000/dashboard');
  await snap('tablet_portrait_768_dashboard.png');

  await navigateAndWait('http://localhost:3000/works/work-demo-baglihar-01');
  await snap('tablet_portrait_768_work_detail.png');

  // 2.4 Mobile 390x844 (Mobile sidebar, cards & tables)
  await setViewport(390, 844);
  await navigateAndWait('http://localhost:3000/dashboard');
  await snap('mobile_390_dashboard.png');

  await navigateAndWait('http://localhost:3000/works');
  await snap('mobile_390_works_register.png');

  await navigateAndWait('http://localhost:3000/projects/pkg-demo-baglihar-01');
  await snap('mobile_390_package_detail.png');

  ws.close();
  chromeProc.kill();
  console.log('All audit screenshots captured successfully!');
}

main().catch(err => {
  console.error('Audit screenshot error:', err);
  process.exit(1);
});

