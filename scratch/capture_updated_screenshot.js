const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // Login as admin
  await page.goto('http://localhost:3000/login');
  await page.fill('input[type="email"]', 'admin@jkspdc.in');
  await page.fill('input[type="password"]', '123456');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2000);

  // Navigate to /tenders
  await page.goto('http://localhost:3000/tenders');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'C:/Users/LGS/.gemini/antigravity/brain/388673f4-e658-4bec-b789-024fd0485a13/screenshots/b1_01_procurement_register.png', fullPage: true });
  console.log('Updated b1_01_procurement_register.png captured successfully.');

  await browser.close();
})();

