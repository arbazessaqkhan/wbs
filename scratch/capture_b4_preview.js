const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const ARTIFACT_SCREENSHOTS_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\screenshots';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_b4_preview';

async function main() {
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

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9228',
    '--user-data-dir=' + CHROME_USER_DATA,
    '--window-size=1440,900',
    '--disable-gpu',
    '--no-first-run',
    'about:blank',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://127.0.0.1:9228/json/new', { method: 'PUT' }, (res) => {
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

    console.log('Capturing Work Detail Progress Aggregation...');
    await sendCommand('Page.navigate', { url: 'http://localhost:3000/works/work-demo-baglihar-01' });
    await new Promise(r => setTimeout(r, 3000));
    await sendCommand('Runtime.evaluate', { expression: 'window.scrollTo(0, 600);' });
    await new Promise(r => setTimeout(r, 1000));
    const ss1 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_preview_work_progress_aggregation.png'), Buffer.from(ss1.data, 'base64'));

    console.log('Capturing Package 2 MB Billing Eligibility & Unit Methods...');
    await sendCommand('Page.navigate', { url: 'http://localhost:3000/projects/pkg-demo-baglihar-02' });
    await new Promise(r => setTimeout(r, 3000));
    await sendCommand('Runtime.evaluate', {
      expression: `
        const tabs = Array.from(document.querySelectorAll('button'));
        const t = tabs.find(b => b.textContent && b.textContent.includes('Execution'));
        if (t) t.click();
        setTimeout(() => {
          const st = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Measurement Book'));
          if (st) st.click();
        }, 300);
      `
    });
    await new Promise(r => setTimeout(r, 1500));
    await sendCommand('Runtime.evaluate', { expression: 'window.scrollTo(0, 200);' });
    const ss2 = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ARTIFACT_SCREENSHOTS_DIR, 'b4_preview_unit_aware_mb.png'), Buffer.from(ss2.data, 'base64'));

    console.log('Saved both B4 preview screenshots!');
  } finally {
    ws.close();
    chromeProc.kill();
  }
}
main();

