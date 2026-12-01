const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const outDir = 'C:/Users/LGS/.gemini/antigravity/brain/388673f4-e658-4bec-b789-024fd0485a13/audit_evidence';
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

async function run() {
  const browser = await chromium.launch({ headless: true });

  // 1. Login screen
  const loginContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const loginPage = await loginContext.newPage();
  await loginPage.goto('http://localhost:3000/login');
  await loginPage.waitForLoadState('networkidle');
  await loginPage.screenshot({ path: path.join(outDir, 'v2_login_screen.png') });
  console.log('Captured: v2_login_screen.png');

  // Authenticate session
  await loginPage.fill('input[type="email"]', 'admin@jkspdc.in');
  await loginPage.fill('input[type="password"]', '123456');
  await loginPage.click('button[type="submit"]');
  await loginPage.waitForTimeout(1500);

  // 2. Desktop 1440 Works Register with styled Select dropdown open
  await loginPage.goto('http://localhost:3000/works');
  await loginPage.waitForLoadState('networkidle');
  // Click first custom Select trigger to open dropdown
  const selectTriggers = await loginPage.$$('button[role="combobox"]');
  if (selectTriggers.length > 0) {
    await selectTriggers[0].click();
    await loginPage.waitForTimeout(400);
  }
  await loginPage.screenshot({ path: path.join(outDir, 'v2_desktop_1440_works_select_open.png') });
  console.log('Captured: v2_desktop_1440_works_select_open.png');

  // Close dropdown
  await loginPage.keyboard.press('Escape');
  await loginPage.waitForTimeout(300);

  // 3. Desktop 1440 Work Detail (Reorganized 6-tab layout, no < > overflow)
  await loginPage.goto('http://localhost:3000/works/work-demo-baglihar-01');
  await loginPage.waitForLoadState('networkidle');
  await loginPage.screenshot({ path: path.join(outDir, 'v2_desktop_1440_work_detail_tabs.png') });
  console.log('Captured: v2_desktop_1440_work_detail_tabs.png');

  // Also click "Awarded Packages" tab to show clean packages list
  const tabButtons = await loginPage.$$('button');
  for (const b of tabButtons) {
    const text = await b.innerText();
    if (text.includes('Awarded Packages')) {
      await b.click();
      await loginPage.waitForTimeout(500);
      break;
    }
  }
  await loginPage.screenshot({ path: path.join(outDir, 'v2_desktop_1440_work_detail_packages.png') });
  console.log('Captured: v2_desktop_1440_work_detail_packages.png');

  // 4. Laptop 1366 Tender Detail (Compact tabs, no horizontal overflow, fixed query text)
  const laptopContext = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const laptopPage = await laptopContext.newPage();
  // Reuse storage state / cookies
  const cookies = await loginContext.cookies();
  await laptopContext.addCookies(cookies);

  await laptopPage.goto('http://localhost:3000/tenders/test-reconcile-tender-1793869457214');
  await laptopPage.waitForLoadState('networkidle');
  // Click "Pre-Bid & Clarifications" tab
  const laptopTabs = await laptopPage.$$('button');
  for (const b of laptopTabs) {
    const text = await b.innerText();
    if (text.includes('Clarifications')) {
      await b.click();
      await laptopPage.waitForTimeout(500);
      break;
    }
  }
  await laptopPage.screenshot({ path: path.join(outDir, 'v2_laptop_1366_tender_clarifications.png') });
  console.log('Captured: v2_laptop_1366_tender_clarifications.png');

  // 5. Laptop 1366 Project Detail (6 Lifecycle tabs, zero horizontal overflow)
  await laptopPage.goto('http://localhost:3000/projects/pkg-demo-baglihar-01');
  await laptopPage.waitForLoadState('networkidle');
  await laptopPage.screenshot({ path: path.join(outDir, 'v2_laptop_1366_project_detail_tabs.png') });
  console.log('Captured: v2_laptop_1366_project_detail_tabs.png');

  // 6. Mobile 390x844 iPhone Viewport
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1'
  });
  await mobileContext.addCookies(cookies);
  const mobilePage = await mobileContext.newPage();

  await mobilePage.goto('http://localhost:3000/dashboard');
  await mobilePage.waitForLoadState('networkidle');
  await mobilePage.screenshot({ path: path.join(outDir, 'v2_mobile_390_dashboard.png') });
  console.log('Captured: v2_mobile_390_dashboard.png');

  // 7. Mobile 390x844 Drawer Open
  const hamburger = await mobilePage.$('button[aria-label="Open Navigation Menu"]');
  if (hamburger) {
    await hamburger.click();
    await mobilePage.waitForTimeout(500);
    await mobilePage.screenshot({ path: path.join(outDir, 'v2_mobile_390_drawer_open.png') });
    console.log('Captured: v2_mobile_390_drawer_open.png');
  }

  await browser.close();
  console.log('All verification screenshots captured successfully!');
}

run().catch(err => {
  console.error('Error capturing screenshots:', err);
  process.exit(1);
});

