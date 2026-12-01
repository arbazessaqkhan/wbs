const http = require('http');
const Database = require('better-sqlite3');
const { determineMeasurementMethod, evaluateMeasurementBillingEligibility } = require('../lib/measurement-units');
const { calculateWorkExecutionProgress } = require('../lib/progress-aggregation');

async function main() {
  console.log('===============================================================');
  console.log('   JKSPDC B4 MANDATORY CONTROLS - PRE-BILLING VERIFICATION');
  console.log('===============================================================\n');

  // Helper for HTTP requests
  async function api(path, options = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(path, 'http://localhost:3000');
      const bodyStr = options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : null;
      const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      };
      if (bodyStr) {
        headers['Content-Length'] = Buffer.byteLength(bodyStr);
      }
      const req = http.request(url, {
        method: options.method || 'GET',
        headers
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(data);
          } catch {
            parsed = data;
          }
          resolve({ status: res.statusCode, headers: res.headers, data: parsed });
        });
      });
      req.on('error', reject);
      if (bodyStr) {
        req.write(bodyStr);
      }
      req.end();
    });
  }

  async function login(email, password = 'password123') {
    const res = await api('/api/auth/sign-in/email', {
      method: 'POST',
      body: { email, password }
    });
    const cookies = res.headers['set-cookie'];
    return cookies ? cookies.map(c => c.split(';')[0]).join('; ') : '';
  }

  const adminCookie = await login('admin@jkspdc.in', '123456');
  console.log('Admin Auth:', !!adminCookie ? 'OK' : 'FAILED');

  // -------------------------------------------------------------
  // CONTROL 1: Unit-aware Measurement Book Calculations
  // -------------------------------------------------------------
  console.log('\n--- CONTROL 1: UNIT-AWARE MEASUREMENT BOOK CALCULATIONS ---');
  const unitsToTest = [
    { unit: 'cum', expectedMethod: 'VOLUME', expectedFormula: 'L × B × D' },
    { unit: 'sqm', expectedMethod: 'AREA', expectedFormula: 'L × B' },
    { unit: 'rmt', expectedMethod: 'LINEAR', expectedFormula: 'L (Length)' },
    { unit: 'm', expectedMethod: 'LINEAR', expectedFormula: 'L (Length)' },
    { unit: 'MT', expectedMethod: 'WEIGHT', expectedFormula: 'Weight (Weighment / Standard Weight)' },
    { unit: 'Sets', expectedMethod: 'COUNT', expectedFormula: 'Count (Nos / Sets / Units)' },
    { unit: 'Nos', expectedMethod: 'COUNT', expectedFormula: 'Count (Nos / Sets / Units)' },
  ];

  let c1Pass = true;
  unitsToTest.forEach(t => {
    const res = determineMeasurementMethod(t.unit);
    const matches = res.method === t.expectedMethod && res.formulaLabel === t.expectedFormula;
    console.log(`  Unit '${t.unit}': Method = ${res.method}, Formula = '${res.formulaLabel}' -> ${matches ? 'PASS' : 'FAIL'}`);
    if (!matches) c1Pass = false;
  });

  // Verify that an area item (e.g. 50m x 15m) does NOT use L x B x D
  const areaDef = determineMeasurementMethod('sqm');
  const areaQty = areaDef.calculateQuantity({ length: 50, breadth: 15 });
  console.log(`  Area calculation (50m × 15m without depth): ${areaQty} sqm (Expected: 750) -> ${areaQty === 750 ? 'PASS' : 'FAIL'}`);

  // Verify volume calculation
  const volDef = determineMeasurementMethod('cum');
  const volQty = volDef.calculateQuantity({ length: 50, breadth: 15, depth: 2 });
  console.log(`  Volume calculation (50m × 15m × 2m): ${volQty} cum (Expected: 1500) -> ${volQty === 1500 ? 'PASS' : 'FAIL'}`);

  // -------------------------------------------------------------
  // CONTROL 2: Accepted Measurement Eligibility for Billing
  // -------------------------------------------------------------
  console.log('\n--- CONTROL 2: ACCEPTED MEASUREMENT BILLING ELIGIBILITY ---');
  
  // Case A: Verified & checked by officer, no unauthorized excess
  const eligibleEntry = evaluateMeasurementBillingEligibility({
    measuredQuantity: 1200,
    status: 'CHECKED',
    checkedByName: 'Er. R. K. Sharma (AEE)',
    isExcessAuthorized: false,
    excessQuantity: 0,
  });
  console.log('  Case A (Checked Officer, No Excess):', eligibleEntry.statusCategory, 'Eligible Qty:', eligibleEntry.eligibleQuantity, eligibleEntry.isEligibleForBilling ? 'PASS' : 'FAIL');

  // Case B: Unverified / pending engineering check
  const unverifiedEntry = evaluateMeasurementBillingEligibility({
    measuredQuantity: 1200,
    status: 'RECORDED',
    checkedByName: null,
    isExcessAuthorized: false,
    excessQuantity: 0,
  });
  console.log('  Case B (Recorded Pending Check):', unverifiedEntry.statusCategory, 'Eligible Qty:', unverifiedEntry.eligibleQuantity, !unverifiedEntry.isEligibleForBilling ? 'PASS' : 'FAIL');

  // Case C: Unauthorized excess
  const excessEntry = evaluateMeasurementBillingEligibility({
    measuredQuantity: 2500,
    status: 'CHECKED',
    checkedByName: 'Er. R. K. Sharma (AEE)',
    isExcessAuthorized: false,
    excessQuantity: 500,
  });
  console.log('  Case C (Unauthorized Excess):', excessEntry.statusCategory, 'Eligible Qty:', excessEntry.eligibleQuantity, 'Ineligible Excess:', excessEntry.ineligibleQuantity, excessEntry.ineligibleQuantity === 500 ? 'PASS' : 'FAIL');

  // Case D: Superseded revision
  const supersededEntry = evaluateMeasurementBillingEligibility({
    measuredQuantity: 1200,
    status: 'SUPERSEDED',
    checkedByName: 'Er. R. K. Sharma',
  });
  console.log('  Case D (Superseded Historical Entry):', supersededEntry.statusCategory, 'Eligible Qty:', supersededEntry.eligibleQuantity, supersededEntry.eligibleQuantity === 0 ? 'PASS' : 'FAIL');

  const c2Pass = eligibleEntry.isEligibleForBilling &&
    !unverifiedEntry.isEligibleForBilling &&
    excessEntry.ineligibleQuantity === 500 &&
    supersededEntry.eligibleQuantity === 0;

  // -------------------------------------------------------------
  // CONTROL 3: Authoritative Progress Aggregation & Weighting Disclosure
  // -------------------------------------------------------------
  console.log('\n--- CONTROL 3: AUTHORITATIVE PROGRESS AGGREGATION & WEIGHTING DISCLOSURE ---');
  const workRes = await api('/api/works/work-demo-baglihar-01', {
    headers: { Cookie: adminCookie }
  });

  const summary = workRes.data?.workExecutionSummary;
  console.log('  Work ID:', workRes.data?.id);
  console.log('  Authoritative Progress:', summary?.authoritativeProgressPercent + '%');
  console.log('  Weighting Basis Disclosed:', summary?.weightingBasis);
  console.log('  Approved Calculation Method:', summary?.calculationMethod);
  console.log('  Arithmetic Mean Reference:', summary?.arithmeticMeanReference + '%');
  console.log('  Total Work Packages Value: ₹' + (summary?.totalWorkPackagesValue?.toLocaleString('en-IN') || 0));
  console.log('  Package Breakdown Count:', summary?.packageBreakdown?.length);
  if (summary?.packageBreakdown) {
    summary.packageBreakdown.forEach(p => {
      console.log(`    - ${p.code} (${p.contractorName}): Progress = ${p.averageProgressPercent}%, Award Value = ₹${p.contractValue?.toLocaleString('en-IN')}, Weight = ${p.relativeWeightPercent}%, Contribution = +${p.weightedContributionPercent}%`);
    });
  }

  const c3Pass = summary &&
    summary.weightingBasis === 'APPROVED_CONTRACT_VALUE_WEIGHTED' &&
    typeof summary.authoritativeProgressPercent === 'number' &&
    summary.packageBreakdown &&
    summary.packageBreakdown.length > 0 &&
    summary.calculationMethod?.includes('Contract-Value Weighted');

  console.log('\n===============================================================');
  console.log(`Control 1 (Unit-aware MB): ${c1Pass && areaQty === 750 && volQty === 1500 ? 'PASSED ✓' : 'FAILED ✗'}`);
  console.log(`Control 2 (Accepted Measurement Eligibility): ${c2Pass ? 'PASSED ✓' : 'FAILED ✗'}`);
  console.log(`Control 3 (Disclosed Progress Aggregation): ${c3Pass ? 'PASSED ✓' : 'FAILED ✗'}`);
  console.log('===============================================================\n');

  const allPassed = c1Pass && areaQty === 750 && volQty === 1500 && c2Pass && c3Pass;
  if (allPassed) {
    console.log('>>> ALL B4 MANDATORY CONTROLS SUCCESSFULLY VERIFIED! <<<');
    process.exit(0);
  } else {
    console.log('>>> SOME CONTROLS FAILED <<<');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
