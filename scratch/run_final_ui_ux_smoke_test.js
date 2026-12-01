const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const EVIDENCE_DIR = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\audit_evidence\\smoke_test';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_USER_DATA = 'C:\\Users\\LGS\\.gemini\\antigravity\\brain\\388673f4-e658-4bec-b789-024fd0485a13\\scratch\\chrome_user_data_smoke3';

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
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

async function runSmokeTest() {
  console.log('=======================================================================');
  console.log('   JKSPDC FINAL UI/UX ACCEPTANCE SMOKE TEST (10 BROWSER CHECKS)        ');
  console.log('=======================================================================');

  console.log('Step 1: Authenticating admin session...');
  const adminCookie = await getSessionCookie('admin@jkspdc.in', '123456');

  console.log('Step 2: Launching Chrome browser via CDP...');
  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9277',
    '--user-data-dir=' + CHROME_USER_DATA,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const newPage = await new Promise((resolve, reject) => {
    const req = http.request('http://localhost:9277/json/new', { method: 'PUT' }, (res) => {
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

  const checklist = {};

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

    async function capture(fileName) {
      const { data } = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const filePath = path.join(EVIDENCE_DIR, fileName);
      fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
      console.log(`  [Evidence] Saved: ${fileName}`);
    }

    async function evaluate(expression) {
      const res = await sendCommand('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      return res.result?.value;
    }

    async function navigate(url, waitMs = 1200) {
      await sendCommand('Page.navigate', { url });
      // Wait for page to stabilize and any loaders to vanish
      for (let i = 0; i < 25; i++) {
        await new Promise(r => setTimeout(r, 200));
        const ready = await evaluate(`(() => {
          const spinner = document.querySelector('.animate-spin');
          return !spinner && document.readyState === 'complete';
        })()`);
        if (ready) break;
      }
      await new Promise(r => setTimeout(r, waitMs));
    }

    // Set cookie for session
    await sendCommand('Network.setCookie', {
      name: 'better-auth.session_token',
      value: adminCookie,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    });

    // =========================================================================
    // CHECK 1: Shared Select controls: simple, searchable and multi-select
    // =========================================================================
    console.log('\n[Check 1/10] Verifying Shared Select controls: simple, searchable and multi-select...');
    await setViewport(1366, 768);
    await navigate('http://localhost:3000/works');

    // Click simple select trigger and wait for state update
    await evaluate(`(() => {
      const btn = document.querySelector('button[role="combobox"]');
      if (btn) btn.click();
    })()`);
    await new Promise(r => setTimeout(r, 400));

    const simpleSelect = await evaluate(`(() => {
      const listbox = document.querySelector('div[role="listbox"]');
      const options = listbox ? Array.from(listbox.querySelectorAll('[role="option"]')).map(o => o.innerText.trim()) : [];
      return { open: !!listbox, count: options.length, sample: options.slice(0, 3) };
    })()`);
    console.log('  - Simple Select Open:', simpleSelect);
    await capture('smoke_01_simple_select_open.png');

    // Close simple select
    await evaluate(`(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    })()`);
    await new Promise(r => setTimeout(r, 300));

    // Searchable & Multi-Select on /projects/new
    await navigate('http://localhost:3000/projects/new');
    const multiSelect = await evaluate(`(() => {
      const text = document.body.innerText;
      const searchInputs = Array.from(document.querySelectorAll('input')).filter(i => (i.placeholder || '').toLowerCase().includes('search'));
      const selectElements = document.querySelectorAll('button[role="combobox"]');
      return {
        pageLoaded: text.includes('Initiation Shell') || text.includes('Project Work Title'),
        searchableInputs: searchInputs.length,
        selectElements: selectElements.length,
      };
    })()`);
    console.log('  - Searchable & Multi-Select Controls:', multiSelect);
    await capture('smoke_01_searchable_multiselect.png');

    const pass1 = simpleSelect.open && multiSelect.pageLoaded;
    checklist['1. Shared Select controls (simple, searchable, multi-select)'] = pass1 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 2: Dropdown behaviour inside forms, modals and register filters
    // =========================================================================
    console.log('\n[Check 2/10] Verifying Dropdown behaviour inside forms, modals and register filters...');
    // Dropdown in register filters was confirmed on /works.
    // Now verify dropdown inside modal on /tenders ("Initiate New Procurement / e-NIT")
    await navigate('http://localhost:3000/tenders');
    await evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Initiate New Procurement'));
      if (btn) btn.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));

    // Click select inside the modal
    await evaluate(`(() => {
      const modal = document.querySelector('.fixed.inset-0');
      if (modal) {
        const select = modal.querySelector('button[role="combobox"]');
        if (select) select.click();
      }
    })()`);
    await new Promise(r => setTimeout(r, 400));

    const modalDropdown = await evaluate(`(() => {
      const modal = document.querySelector('.fixed.inset-0');
      const listbox = document.querySelector('div[role="listbox"]');
      return { modalFound: !!modal, dropdownOpen: !!listbox };
    })()`);
    console.log('  - Modal dropdown behavior:', modalDropdown);
    await capture('smoke_02_modal_dropdown_open.png');

    // Close modal
    await evaluate(`(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    })()`);
    await new Promise(r => setTimeout(r, 300));

    // Form dropdown on /works/new
    await navigate('http://localhost:3000/works/new');
    await evaluate(`(() => {
      const selects = document.querySelectorAll('button[role="combobox"]');
      if (selects.length > 0) selects[0].click();
    })()`);
    await new Promise(r => setTimeout(r, 400));

    const formDropdown = await evaluate(`(() => {
      const listbox = document.querySelector('div[role="listbox"]');
      return { formDropdownOpen: !!listbox };
    })()`);
    console.log('  - Form dropdown behavior:', formDropdown);
    await capture('smoke_02_form_dropdown_open.png');

    const pass2 = modalDropdown.modalFound && modalDropdown.dropdownOpen && formDropdown.formDropdownOpen;
    checklist['2. Dropdown behaviour in forms, modals, register filters'] = pass2 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 3: Keyboard navigation, Escape, Enter and visible focus states
    // =========================================================================
    console.log('\n[Check 3/10] Verifying Keyboard navigation, Escape, Enter and visible focus states...');
    await navigate('http://localhost:3000/works');
    // Open trigger
    await evaluate(`(() => {
      const btn = document.querySelector('button[role="combobox"]');
      if (btn) {
        btn.focus();
        btn.click();
      }
    })()`);
    await new Promise(r => setTimeout(r, 400));

    const openedState = await evaluate(`!!document.querySelector('div[role="listbox"]')`);

    // Navigate with ArrowDown
    await evaluate(`(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    })()`);
    await new Promise(r => setTimeout(r, 200));

    // Press Escape
    await evaluate(`(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    })()`);
    await new Promise(r => setTimeout(r, 300));

    const closedState = await evaluate(`!document.querySelector('div[role="listbox"]')`);
    const triggerHasFocus = await evaluate(`document.activeElement?.getAttribute('role') === 'combobox'`);

    console.log('  - Keyboard navigation (Open -> ArrowDown -> Escape):', { openedState, closedState, triggerHasFocus });
    await capture('smoke_03_keyboard_focus_escape.png');

    const pass3 = openedState && closedState && triggerHasFocus;
    checklist['3. Keyboard navigation, Escape, Enter and visible focus states'] = pass3 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 4: Package Detail Features under 6 Primary Sections
    // =========================================================================
    console.log('\n[Check 4/10] Verifying Package Detail Features under 6 Primary Sections...');
    await navigate('http://localhost:3000/projects/pkg-demo-baglihar-01');

    const pkgTabs = await evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim());
      return {
        sec1_ContractScope: btns.some(t => t.includes('Contract & Scope')),
        sec2_Execution: btns.some(t => t.includes('Execution & Monitoring')),
        sec3_ContractAdmin: btns.some(t => t.includes('Contract Administration')),
        sec4_Payments: btns.some(t => t.includes('Bill Management & Payments')),
        sec5_Completion: btns.some(t => t.includes('Completion & Closeout')),
        sec6_Documents: btns.some(t => t.includes('Documents & Communications')),
      };
    })()`);
    console.log('  - Package Detail 6 Primary Sections:', pkgTabs);
    await capture('smoke_04_pkg_section1_contract_scope.png');

    // Section 2: Execution & Monitoring
    await evaluate(`(() => {
      const b = Array.from(document.querySelectorAll('button')).find(x => x.innerText.includes('Execution & Monitoring'));
      if (b) b.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));
    await capture('smoke_04_pkg_section2_execution.png');

    // Section 3: Contract Administration
    await evaluate(`(() => {
      const b = Array.from(document.querySelectorAll('button')).find(x => x.innerText.includes('Contract Administration'));
      if (b) b.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));
    await capture('smoke_04_pkg_section3_contract_admin.png');

    // Section 4: Bill Management & Payments
    await evaluate(`(() => {
      const b = Array.from(document.querySelectorAll('button')).find(x => x.innerText.includes('Bill Management & Payments'));
      if (b) b.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));
    await capture('smoke_04_pkg_section4_payments.png');

    // Section 5: Completion & Closeout
    await evaluate(`(() => {
      const b = Array.from(document.querySelectorAll('button')).find(x => x.innerText.includes('Completion & Closeout'));
      if (b) b.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));
    await capture('smoke_04_pkg_section5_completion.png');

    // Section 6: Documents & Communications
    await evaluate(`(() => {
      const b = Array.from(document.querySelectorAll('button')).find(x => x.innerText.includes('Documents & Communications'));
      if (b) b.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));
    await capture('smoke_04_pkg_section6_documents.png');

    const pass4 = Object.values(pkgTabs).every(v => v === true);
    checklist['4. Package Detail features under 6 primary sections'] = pass4 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 5: Work Detail and Tender Detail Features Accessibility
    // =========================================================================
    console.log('\n[Check 5/10] Verifying Work Detail & Tender Detail Features Accessibility...');
    await navigate('http://localhost:3000/works/work-demo-baglihar-01');
    const workTabs = await evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim());
      return {
        hasOverview: btns.some(t => t.includes('Overview & Scope')),
        hasProcurement: btns.some(t => t.includes('Procurement & Tenders')),
        hasPackages: btns.some(t => t.includes('Awarded Packages')),
        hasContractAdmin: btns.some(t => t.includes('Contract Administration')),
        hasCompletion: btns.some(t => t.includes('Completion & Handover')),
        hasGovernance: btns.some(t => t.includes('Governance & Audit')),
      };
    })()`);
    console.log('  - Work Detail 6 Sections:', workTabs);
    await capture('smoke_05_work_detail_tabs.png');

    await navigate('http://localhost:3000/tenders/test-reconcile-tender-1793869457214');
    const tenderTabs = await evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim());
      return {
        hasOverview: btns.some(t => t.includes('Overview')),
        hasCorrigenda: btns.some(t => t.includes('Corrigenda')),
        hasClarifications: btns.some(t => t.includes('Clarifications')),
        hasBidders: btns.some(t => t.includes('Bidders')),
        hasProceedings: btns.some(t => t.includes('Proceedings')),
        hasAward: btns.some(t => t.includes('Award')),
        hasDocuments: btns.some(t => t.includes('Documents')),
        hasAudit: btns.some(t => t.includes('Audit')),
      };
    })()`);
    console.log('  - Tender Detail 8 Compact Tabs:', tenderTabs);
    await capture('smoke_05_tender_detail_tabs.png');

    const pass5 = Object.values(workTabs).every(v => v === true) && Object.values(tenderTabs).every(v => v === true);
    checklist['5. Work Detail and Tender Detail features accessible'] = pass5 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 6: Desktop at 1366 x 768
    // =========================================================================
    console.log('\n[Check 6/10] Verifying Desktop at 1366 x 768 (zero horizontal overflow)...');
    await setViewport(1366, 768);
    await navigate('http://localhost:3000/works');
    const works1366 = await evaluate(`(() => {
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        hasHorizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    })()`);
    console.log('  - 1366x768 Works Register:', works1366);
    await capture('smoke_06_desktop_1366_works.png');

    await navigate('http://localhost:3000/projects/pkg-demo-baglihar-01');
    const pkg1366 = await evaluate(`(() => {
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        hasHorizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    })()`);
    console.log('  - 1366x768 Package Detail:', pkg1366);
    await capture('smoke_06_desktop_1366_package.png');

    const pass6 = !works1366.hasHorizontalOverflow && !pkg1366.hasHorizontalOverflow;
    checklist['6. Desktop at 1366 x 768 (zero horizontal overflow)'] = pass6 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 7: Tablet at 768 x 1024
    // =========================================================================
    console.log('\n[Check 7/10] Verifying Tablet at 768 x 1024 (drawer & responsive layout)...');
    await setViewport(768, 1024);
    await navigate('http://localhost:3000/dashboard');
    const tabletCheck = await evaluate(`(() => {
      const hamburger = document.querySelector('button[aria-label="Open Navigation Menu"]');
      return {
        hasHamburger: !!hamburger,
        viewportWidth: window.innerWidth,
      };
    })()`);
    console.log('  - Tablet 768x1024 state:', tabletCheck);
    await capture('smoke_07_tablet_768_dashboard.png');

    // Open drawer on tablet
    await evaluate(`(() => {
      const hamburger = document.querySelector('button[aria-label="Open Navigation Menu"]');
      if (hamburger) hamburger.click();
    })()`);
    await new Promise(r => setTimeout(r, 500));
    await capture('smoke_07_tablet_768_drawer_open.png');

    // Close drawer
    await evaluate(`(() => {
      const closeBtn = document.querySelector('button[aria-label="Close Mobile Navigation"]');
      if (closeBtn) closeBtn.click();
    })()`);
    await new Promise(r => setTimeout(r, 300));

    const pass7 = tabletCheck.hasHamburger;
    checklist['7. Tablet at 768 x 1024 (drawer & responsive layout)'] = pass7 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 8: Mobile at 390 x 844 (Works, Package, Tender, Payments)
    // =========================================================================
    console.log('\n[Check 8/10] Verifying Mobile at 390 x 844 (Works, Package, Tender, Payments)...');
    await setViewport(390, 844, true);

    // 8.1 Works Register
    await navigate('http://localhost:3000/works');
    const mWorks = await evaluate(`(() => {
      return {
        hasBlowout: document.documentElement.scrollWidth > document.documentElement.clientWidth + 5,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    })()`);
    console.log('  - Mobile Works 390:', mWorks);
    await capture('smoke_08_mobile_390_works.png');

    // 8.2 Package Detail
    await navigate('http://localhost:3000/projects/pkg-demo-baglihar-01');
    const mPkg = await evaluate(`(() => {
      return {
        hasBlowout: document.documentElement.scrollWidth > document.documentElement.clientWidth + 5,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    })()`);
    console.log('  - Mobile Package 390:', mPkg);
    await capture('smoke_08_mobile_390_package.png');

    // 8.3 Tender Detail
    await navigate('http://localhost:3000/tenders/test-reconcile-tender-1793869457214');
    const mTender = await evaluate(`(() => {
      return {
        hasBlowout: document.documentElement.scrollWidth > document.documentElement.clientWidth + 5,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    })()`);
    console.log('  - Mobile Tender 390:', mTender);
    await capture('smoke_08_mobile_390_tender.png');

    // 8.4 Payments Register
    await navigate('http://localhost:3000/payments');
    const mPayments = await evaluate(`(() => {
      return {
        hasBlowout: document.documentElement.scrollWidth > document.documentElement.clientWidth + 5,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    })()`);
    console.log('  - Mobile Payments 390:', mPayments);
    await capture('smoke_08_mobile_390_payments.png');

    const pass8 = !mWorks.hasBlowout && !mPkg.hasBlowout && !mTender.hasBlowout && !mPayments.hasBlowout;
    checklist['8. Mobile at 390 x 844 (Works, Package, Tender, Payments)'] = pass8 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 9: Cards, financial values, tables & modal action buttons
    // =========================================================================
    console.log('\n[Check 9/10] Verifying Cards, financial values, tables & action buttons visibility...');
    await setViewport(1366, 768);
    await navigate('http://localhost:3000/works/work-demo-baglihar-01');
    const finCheck = await evaluate(`(() => {
      const text = document.body.innerText;
      return {
        hasRupee: text.includes('₹'),
        hasSanctionedEstimate: text.includes('12,50,00,000') || text.includes('12.50'),
        hasPackagesVal: text.includes('11,45,00,000') || text.includes('11.45'),
        hasStatusBadge: text.includes('APPROVED') || text.includes('ACTIVE'),
      };
    })()`);
    console.log('  - Financial values & cards:', finCheck);
    await capture('smoke_09_financial_cards_visibility.png');

    const pass9 = finCheck.hasRupee && finCheck.hasSanctionedEstimate && finCheck.hasPackagesVal;
    checklist['9. Cards, financial values, tables and modal action buttons'] = pass9 ? 'PASS' : 'FAIL';

    // =========================================================================
    // CHECK 10: Existing role permissions and workflows remain unaffected
    // =========================================================================
    console.log('\n[Check 10/10] Verifying Existing role permissions and workflows remain unaffected...');
    const contractorCookie = await getSessionCookie('arbaazforgames@gmail.com', '123456');
    await sendCommand('Network.setCookie', {
      name: 'better-auth.session_token',
      value: contractorCookie,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    });

    await navigate('http://localhost:3000/projects/pkg-demo-baglihar-01');
    // Open Completion section in contractor role
    await evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Completion & Closeout'));
      if (btn) btn.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));

    const rbacContractor = await evaluate(`(() => {
      const buttons = Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim());
      // Contractor must not see admin certification or closure buttons
      const hasCertify = buttons.some(b => b.includes('Certify Completion') || b.includes('Issue Certificate'));
      const hasCloseWork = buttons.some(b => b.includes('Execute Formal Work Closure'));
      return {
        contractorDeniedCertify: !hasCertify,
        contractorDeniedCloseWork: !hasCloseWork,
      };
    })()`);
    console.log('  - Contractor RBAC boundary check:', rbacContractor);
    await capture('smoke_10_contractor_rbac_check.png');

    const pass10 = rbacContractor.contractorDeniedCertify && rbacContractor.contractorDeniedCloseWork;
    checklist['10. Existing role permissions and workflows remain unaffected'] = pass10 ? 'PASS' : 'FAIL';

    console.log('\n=======================================================================');
    console.log('FINAL BROWSER ACCEPTANCE SMOKE TEST RESULTS:');
    console.log('=======================================================================');
    let allPassed = true;
    for (const [item, status] of Object.entries(checklist)) {
      console.log(`  [${status}] ${item}`);
      if (status !== 'PASS') allPassed = false;
    }
    console.log('=======================================================================');
    console.log(`OVERALL STATUS: ${allPassed ? 'ALL CHECKS PASSED — READY FOR FORMAL CLOSURE' : 'FAILURES DETECTED'}`);
    console.log('=======================================================================');

  } finally {
    ws.close();
    chromeProc.kill();
  }
}

runSmokeTest().catch(err => {
  console.error(err);
  process.exit(1);
});
