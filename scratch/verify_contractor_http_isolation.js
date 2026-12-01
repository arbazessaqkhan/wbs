const Database = require('better-sqlite3');
const http = require('http');

async function main() {
  console.log('=== STARTING CONTRACTOR HTTP ISOLATION TEST ===');
  const db = new Database('./dev.db');

  const contractor1Email = 'arbaazforgames@gmail.com';
  const contractor1CompanyId = 'cmvtcjokl0003ucvrbas92stu';

  const contractor2Email = 'arbaazforgames1@gmail.com';
  const contractor2CompanyId = 'cmvtcwzvj0006ucvrdq5lhn3g';

  const testWorkId = 'work-iso-http-test-01';
  const testPkgXId = 'proj-iso-pkg-x-01';
  const testPkgYId = 'proj-iso-pkg-y-01';

  try {
    // 1. Clean any previous test run residues
    db.prepare(`DELETE FROM ProjectCompany WHERE projectId IN (?, ?)`).run(testPkgXId, testPkgYId);
    db.prepare(`DELETE FROM Project WHERE id IN (?, ?)`).run(testPkgXId, testPkgYId);
    db.prepare(`DELETE FROM Work WHERE id = ?`).run(testWorkId);

    // 2. Insert test work
    db.prepare(`
      INSERT INTO Work (id, workReference, title, description, workType, status, owningUnitId, approvedEstimate, createdById, createdAt, updatedAt)
      VALUES (?, 'WR-ISO-001', 'Multi-Contractor Work', 'Work with two contractor packages', 'HYDRO', 'IN_PROGRESS', 'cmw0hppke0000a4vr5xwcvm5z', 5000000, 'cms5vqukj0000j4vr54e83rw4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(testWorkId);

    // 3. Insert Package X & Package Y
    db.prepare(`
      INSERT INTO Project (
        id, code, title, description, loaNumber, loaDate, contractorName,
        contractValue, ldRatePerDay, maxLdPercentage, status, baselineLocked,
        wbsStatus, wbsContractorAgreed, wbsNodalAgreed, isEwsProject, ewsWaterMarked,
        ewsHooterInstalled, ewsTriggerTested, isArchived, workType, workId, companyId,
        createdAt, updatedAt
      )
      VALUES (
        ?, 'PKG-X', 'Civil Package X', 'Civil works', 'LOA-X-01', '2026-11-01', 'Contractor Firm X',
        2500000, 0.05, 10, 'IN_PROGRESS', 0,
        'DRAFT', 0, 0, 0, 0,
        0, 0, 0, 'CIVIL', ?, ?,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(testPkgXId, testWorkId, contractor1CompanyId);

    db.prepare(`
      INSERT INTO Project (
        id, code, title, description, loaNumber, loaDate, contractorName,
        contractValue, ldRatePerDay, maxLdPercentage, status, baselineLocked,
        wbsStatus, wbsContractorAgreed, wbsNodalAgreed, isEwsProject, ewsWaterMarked,
        ewsHooterInstalled, ewsTriggerTested, isArchived, workType, workId, companyId,
        createdAt, updatedAt
      )
      VALUES (
        ?, 'PKG-Y', 'Electro-Mechanical Package Y', 'EM works', 'LOA-Y-01', '2026-11-01', 'Contractor Firm Y',
        2500000, 0.05, 10, 'IN_PROGRESS', 0,
        'DRAFT', 0, 0, 0, 0,
        0, 0, 0, 'ELECTRICAL', ?, ?,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `).run(testPkgYId, testWorkId, contractor2CompanyId);

    // 4. Link ProjectCompany for Package X -> Company 1, Package Y -> Company 2
    db.prepare(`
      INSERT INTO ProjectCompany (id, projectId, companyId, role, assignedAt)
      VALUES ('pc-iso-x-01', ?, ?, 'PRIMARY_CONTRACTOR', CURRENT_TIMESTAMP)
    `).run(testPkgXId, contractor1CompanyId);

    db.prepare(`
      INSERT INTO ProjectCompany (id, projectId, companyId, role, assignedAt)
      VALUES ('pc-iso-y-01', ?, ?, 'PRIMARY_CONTRACTOR', CURRENT_TIMESTAMP)
    `).run(testPkgYId, contractor2CompanyId);

    console.log('Database test fixtures seeded successfully.');

    // Helper for HTTP requests
    function makeRequest(method, path, body = null, headers = {}) {
      return new Promise((resolve, reject) => {
        const parsedUrl = new URL(path, 'http://localhost:3000');
        const reqHeaders = { ...headers };
        let payload = null;
        if (body) {
          payload = typeof body === 'string' ? body : JSON.stringify(body);
          reqHeaders['Content-Type'] = 'application/json';
          reqHeaders['Content-Length'] = Buffer.byteLength(payload);
        }

        const options = {
          hostname: parsedUrl.hostname,
          port: parsedUrl.port,
          path: parsedUrl.pathname + parsedUrl.search,
          method,
          headers: reqHeaders,
        };

        const req = http.request(options, (res) => {
          let resData = '';
          res.on('data', (chunk) => { resData += chunk; });
          res.on('end', () => {
            const setCookie = res.headers['set-cookie'];
            let json = null;
            try {
              json = JSON.parse(resData);
            } catch (e) {
              json = resData;
            }
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              setCookie,
              data: json,
            });
          });
        });

        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
      });
    }

    async function login(email, password) {
      const res = await makeRequest('POST', '/api/auth/sign-in/email', { email, password });
      if (res.statusCode !== 200) {
        throw new Error(`Login failed for ${email}: ${res.statusCode} ${JSON.stringify(res.data)}`);
      }
      const rawCookies = res.setCookie || [];
      const cookieHeader = rawCookies.map(c => c.split(';')[0]).join('; ');
      return cookieHeader;
    }

    // Step A: Login Contractor 1
    console.log(`Logging in Contractor 1 (${contractor1Email})...`);
    const cookie1 = await login(contractor1Email, '123456');
    console.log('Contractor 1 logged in successfully.');

    // Step B: Login Contractor 2
    console.log(`Logging in Contractor 2 (${contractor2Email})...`);
    const cookie2 = await login(contractor2Email, '123456');
    console.log('Contractor 2 logged in successfully.');

    // Step C: Contractor 1 GET /api/works/work-iso-http-test-01
    console.log('\n--- Test 1: Contractor 1 querying parent Work endpoint ---');
    const resWork1 = await makeRequest('GET', `/api/works/${testWorkId}`, null, { Cookie: cookie1 });
    console.log(`Status: ${resWork1.statusCode}`);
    if (resWork1.statusCode !== 200) {
      throw new Error(`Failed to fetch work: ${JSON.stringify(resWork1.data)}`);
    }
    const projectsSeenBy1 = resWork1.data.projects || [];
    console.log(`Projects visible to Contractor 1: ${projectsSeenBy1.map(p => p.id + ' (' + (p.title || p.name) + ')').join(', ')}`);
    const c1SeesPkgX = projectsSeenBy1.some(p => p.id === testPkgXId);
    const c1SeesPkgY = projectsSeenBy1.some(p => p.id === testPkgYId);
    console.log(`Contractor 1 sees Package X: ${c1SeesPkgX} (Expected: true)`);
    console.log(`Contractor 1 sees Package Y: ${c1SeesPkgY} (Expected: false)`);
    if (!c1SeesPkgX || c1SeesPkgY) {
      throw new Error('ISOLATION FAILURE: Contractor 1 visibility scoping failed!');
    }

    // Step D: Contractor 2 GET /api/works/work-iso-http-test-01
    console.log('\n--- Test 2: Contractor 2 querying parent Work endpoint ---');
    const resWork2 = await makeRequest('GET', `/api/works/${testWorkId}`, null, { Cookie: cookie2 });
    console.log(`Status: ${resWork2.statusCode}`);
    if (resWork2.statusCode !== 200) {
      throw new Error(`Failed to fetch work: ${JSON.stringify(resWork2.data)}`);
    }
    const projectsSeenBy2 = resWork2.data.projects || [];
    console.log(`Projects visible to Contractor 2: ${projectsSeenBy2.map(p => p.id + ' (' + (p.title || p.name) + ')').join(', ')}`);
    const c2SeesPkgX = projectsSeenBy2.some(p => p.id === testPkgXId);
    const c2SeesPkgY = projectsSeenBy2.some(p => p.id === testPkgYId);
    console.log(`Contractor 2 sees Package X: ${c2SeesPkgX} (Expected: false)`);
    console.log(`Contractor 2 sees Package Y: ${c2SeesPkgY} (Expected: true)`);
    if (c2SeesPkgX || !c2SeesPkgY) {
      throw new Error('ISOLATION FAILURE: Contractor 2 visibility scoping failed!');
    }

    // Step E: Contractor 1 querying Package Y directly via API
    console.log('\n--- Test 3: Direct Package Access Isolation ---');
    console.log(`Contractor 1 requesting Package X (own package)...`);
    const resPkgX = await makeRequest('GET', `/api/projects/${testPkgXId}`, null, { Cookie: cookie1 });
    console.log(`Status for own package (Package X): ${resPkgX.statusCode} (Expected: 200)`);

    console.log(`Contractor 1 requesting Package Y (other contractor's package)...`);
    const resPkgY = await makeRequest('GET', `/api/projects/${testPkgYId}`, null, { Cookie: cookie1 });
    console.log(`Status for unauthorized package (Package Y): ${resPkgY.statusCode} (Expected: 403 or 404)`);

    const directAccessIsolated = (resPkgY.statusCode === 403 || resPkgY.statusCode === 404);
    if (!directAccessIsolated) {
      throw new Error(`ISOLATION FAILURE: Contractor 1 could access Contractor 2's package directly! Status: ${resPkgY.statusCode}`);
    }

    console.log('\n=== ALL CONTRACTOR ISOLATION HTTP TESTS PASSED PERFECTLY ===');
    console.log('Summary:');
    console.log('- Contractor 1 queries parent Work: Only Package X returned. Package Y completely filtered out.');
    console.log('- Contractor 2 queries parent Work: Only Package Y returned. Package X completely filtered out.');
    console.log(`- Contractor 1 direct query to Package Y: Blocked with HTTP ${resPkgY.statusCode}.`);
    console.log('- Zero cross-tenant leakage between packages under the same Work.');

  } finally {
    // Clean up test records
    console.log('\nCleaning up test fixtures...');
    db.prepare(`DELETE FROM ProjectCompany WHERE projectId IN (?, ?)`).run(testPkgXId, testPkgYId);
    db.prepare(`DELETE FROM Project WHERE id IN (?, ?)`).run(testPkgXId, testPkgYId);
    db.prepare(`DELETE FROM Work WHERE id = ?`).run(testWorkId);
    db.close();
    console.log('Database cleanly restored to original state.');
  }
}

main().catch(err => {
  console.error('Error during test execution:', err);
  process.exit(1);
});
