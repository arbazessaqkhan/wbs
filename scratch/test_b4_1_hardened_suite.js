const http = require('http');
const Database = require('better-sqlite3');
const { evaluateStatutoryDeductions, resolveContractorClassification, isValidPan } = require('../lib/statutory-deductions');
const { calculateLineItemGross, calculateBillFinancials, toBigIntPaise, bigIntPaiseToRupees } = require('../lib/financial-precision');

function request(options, body = null) {
  return new Promise((resolve, reject) => {
    const headers = { ...(options.headers || {}) };
    let bodyStr = null;
    if (body) {
      if (typeof body === 'object') {
        headers['Content-Type'] = 'application/json';
        bodyStr = JSON.stringify(body);
      } else {
        bodyStr = body;
      }
      headers['Content-Length'] = Buffer.byteLength(bodyStr);
    }

    const req = http.request({ ...options, headers }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let parsed = null;
        try {
          parsed = JSON.parse(data);
        } catch (_) {
          parsed = data;
        }
        resolve({ status: res.statusCode, headers: res.headers, body: parsed });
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
  const res = await request(
    {
      hostname: 'localhost',
      port: 3000,
      path: '/api/auth/sign-in/email',
      method: 'POST',
    },
    { email, password }
  );

  const cookies = res.headers['set-cookie'];
  const cookie = cookies ? cookies.map((c) => c.split(';')[0]).join('; ') : '';
  return { status: res.status, cookie, user: res.body?.user };
}

async function main() {
  console.log('================================================================');
  console.log('JKSPDC DELIVERY B4.1: FINANCIAL HARDENING & ACCEPTANCE AUDIT');
  console.log('================================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (condition) {
      console.log(`  ✓ PASS [T${totalTests}]: ${message}`);
      passedTests++;
    } else {
      console.error(`  ✗ FAIL [T${totalTests}]: ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  // --------------------------------------------------------------------------
  // TEST SECTION 1: STATUTORY DEDUCTION ENGINE & INCOME-TAX ACT, 2025
  // --------------------------------------------------------------------------
  console.log('--- TEST SECTION 1: Configurable Statutory Deduction Engine ---');

  // T1: Classification deduction - Individual vs Company PAN
  assert(resolveContractorClassification(undefined, 'AAAPL1234F') === 'INDIVIDUAL_HUF', 'PAN with 4th char "P" resolves to INDIVIDUAL_HUF');
  assert(resolveContractorClassification(undefined, 'AAACL1234F') === 'COMPANY', 'PAN with 4th char "C" resolves to COMPANY');
  assert(resolveContractorClassification(undefined, 'AAAFL1234F') === 'PARTNERSHIP_LLP', 'PAN with 4th char "F" resolves to PARTNERSHIP_LLP');

  // T2: Date-aware Income-tax Act citations: Pre-April 2026 vs Post-April 2026
  const preApril2026Res = evaluateStatutoryDeductions(
    1000000, // ₹10,00,000
    '2026-03-15',
    { panNumber: 'AAACL1234F', classification: 'COMPANY' },
    { projectId: 'test-p1', totalContractValue: 50000000 }
  );
  assert(preApril2026Res.isPost2026TaxAct === false, 'Date 2026-03-15 correctly flagged as pre-2026 Act');
  assert(preApril2026Res.incomeTaxSectionCitation.includes('Section 194C of the Income-tax Act, 1961'), 'Pre-April 2026 cites Section 194C of Income-tax Act, 1961');

  const postApril2026Res = evaluateStatutoryDeductions(
    1000000, // ₹10,00,000
    '2026-04-15',
    { panNumber: 'AAACL1234F', classification: 'COMPANY' },
    { projectId: 'test-p1', totalContractValue: 50000000 }
  );
  assert(postApril2026Res.isPost2026TaxAct === true, 'Date 2026-04-15 correctly flagged as post-2026 Act');
  assert(postApril2026Res.incomeTaxSectionCitation.includes('Section 393 of the Income-tax Act, 2025'), 'Post-April 2026 cites Section 393 of Income-tax Act, 2025');

  // T3: Contractor classification tax rates: Individual @ 1% vs Company @ 2%
  const individualTax = evaluateStatutoryDeductions(
    1000000,
    '2026-04-15',
    { panNumber: 'AAAPL1234F', classification: 'INDIVIDUAL_HUF' },
    { projectId: 'test-p1', totalContractValue: 50000000 }
  );
  assert(individualTax.deductions.incomeTaxTds.ratePercent === 1.0, 'Individual contractor receives 1.0% TDS under Section 393');
  assert(individualTax.deductions.incomeTaxTds.deductionAmountRupees === 10000, 'Individual contractor TDS on ₹10L is ₹10,000');

  const companyTax = evaluateStatutoryDeductions(
    1000000,
    '2026-04-15',
    { panNumber: 'AAACL1234F', classification: 'COMPANY' },
    { projectId: 'test-p1', totalContractValue: 50000000 }
  );
  assert(companyTax.deductions.incomeTaxTds.ratePercent === 2.0, 'Company contractor receives 2.0% TDS under Section 393');
  assert(companyTax.deductions.incomeTaxTds.deductionAmountRupees === 20000, 'Company contractor TDS on ₹10L is ₹20,000');

  // T4: Non-PAN / Invalid PAN penalty rate @ 20%
  const invalidPanTax = evaluateStatutoryDeductions(
    1000000,
    '2026-04-15',
    { panNumber: 'INVALID_PAN', classification: 'COMPANY' },
    { projectId: 'test-p1', totalContractValue: 50000000 }
  );
  assert(invalidPanTax.deductions.incomeTaxTds.ratePercent === 20.0, 'Invalid PAN triggers 20.0% higher deduction');
  assert(invalidPanTax.deductions.incomeTaxTds.deductionAmountRupees === 200000, '20% penalty TDS on ₹10L is ₹2,00,000');

  // T5: Statutory threshold exemption (< ₹30,000 single bill and < ₹1,00,000 aggregate)
  const thresholdExemptTax = evaluateStatutoryDeductions(
    25000, // ₹25,000 < ₹30,000
    '2026-04-15',
    { panNumber: 'AAACL1234F', classification: 'COMPANY' },
    { projectId: 'test-p1', totalContractValue: 80000, cumulativeBilledGrossRupees: 20000 }
  );
  assert(thresholdExemptTax.deductions.incomeTaxTds.applicable === false, 'TDS is exempt when bill and aggregate are below thresholds');
  assert(thresholdExemptTax.deductions.incomeTaxTds.deductionAmountRupees === 0, 'Zero TDS deducted on below-threshold bill');

  // T6: Lower Tax Deduction Certificate exemption
  const lowerTdsTax = evaluateStatutoryDeductions(
    1000000,
    '2026-05-01',
    {
      panNumber: 'AAACL1234F',
      classification: 'COMPANY',
      lowerTdsCertificate: {
        certificateNumber: 'LDC-JKSPDC-2026/01',
        lowerRatePercent: 0.5,
        validFrom: '2026-04-01',
        validTo: '2027-03-31',
      },
    },
    { projectId: 'test-p1', totalContractValue: 50000000 }
  );
  assert(lowerTdsTax.deductions.incomeTaxTds.ratePercent === 0.5, 'Lower deduction certificate applies certified 0.5% rate');
  assert(lowerTdsTax.deductions.incomeTaxTds.deductionAmountRupees === 5000, '0.5% TDS on ₹10L is ₹5,000');

  // T7: GST Exemption Certificate
  const gstExemptTax = evaluateStatutoryDeductions(
    1000000,
    '2026-05-01',
    {
      panNumber: 'AAACL1234F',
      gstExemptionCertificate: {
        certificateNumber: 'GST-EXEMPT-2026/04',
        exemptionType: 'GOVERNMENT_GRANT',
        validUntil: '2027-03-31',
      },
    },
    { projectId: 'test-p1', totalContractValue: 50000000 }
  );
  assert(gstExemptTax.gstRatePercent === 0.0, 'GST Exemption Certificate sets GST rate to 0.0%');
  assert(gstExemptTax.gstAmountRupees === 0, 'Zero GST charged on tax-exempt supply');

  // T8: BOCW Cess non-civil exemption
  const bocwExemptTax = evaluateStatutoryDeductions(
    1000000,
    '2026-05-01',
    {
      panNumber: 'AAACL1234F',
      isBocwCessExempt: true,
      bocwExemptionReason: 'Pure turbine supply package (non-construction)',
    },
    { projectId: 'test-p1', totalContractValue: 50000000, isCivilWork: false }
  );
  assert(bocwExemptTax.deductions.bocwCess.applicable === false, 'BOCW Cess exempt on pure equipment supply / non-civil work');
  assert(bocwExemptTax.deductions.bocwCess.deductionAmountRupees === 0, 'Zero BOCW cess deducted on exempt package');

  // --------------------------------------------------------------------------
  // TEST SECTION 2: MONETARY PRECISION, BIGINT & LARGE INFRASTRUCTURE AMOUNTS
  // --------------------------------------------------------------------------
  console.log('\n--- TEST SECTION 2: Monetary Precision & Large Infrastructure Amounts ---');

  // T9: Large infrastructure contract bill: ₹500 Crore (exceeds 32-bit signed Int by 232x)
  const hugeAmountRupees = 5000000000; // ₹500 Crore
  const hugePaise = toBigIntPaise(hugeAmountRupees);
  assert(hugePaise === 500000000000n, '₹500 Crore evaluates to 500,000,000,000 paise (BigInt)');
  assert(bigIntPaiseToRupees(hugePaise) === 5000000000, 'BigInt paise cleanly converts back to ₹500 Crore');

  const hugeLineItem = calculateLineItemGross('scope-huge', '1.01', 'Dam Spillway Concrete', 500000, 10000);
  assert(hugeLineItem.grossAmountRupees === 5000000000, '500,000 cum @ ₹10,000 = ₹500 Crore');
  assert(hugeLineItem.grossAmountPaise === 500000000000n, 'BigInt line item gross evaluates without overflow');

  const hugeBreakdown = calculateBillFinancials([hugeLineItem]);
  assert(hugeBreakdown.grossPaise === 500000000000n, 'Gross BigInt sum matches ₹500 Cr');
  assert(hugeBreakdown.gstPaise === 90000000000n, '18% GST on ₹500 Cr evaluates to ₹90 Cr (90,000,000,000 paise)');
  assert(hugeBreakdown.netDisbursablePaise === 540000000000n, 'Net disbursable with statutory deductions evaluates with BigInt precision without overflow');

  // T10: Decimal quantities with 3 decimal places and exact half-up rounding
  const decimalLineItem = calculateLineItemGross('scope-dec', '2.01', 'Abrasive grit blasting', 123.456, 1200);
  // 123.456 * 1200 = 148147.20 -> 14814720 paise
  assert(decimalLineItem.grossAmountPaise === 14814720n, 'Decimal quantity 123.456 @ ₹1,200 yields exactly 14,814,720 paise');
  assert(decimalLineItem.grossAmountRupees === 148147.2, 'Decimal rupees evaluates to ₹1,48,147.20');

  // --------------------------------------------------------------------------
  // TEST SECTION 3: HTTP API, 100% MB TRACEABILITY, AUDIT & NON-DELETION
  // --------------------------------------------------------------------------
  console.log('\n--- TEST SECTION 3: Live API, 100% MB Traceability & Audit ---');

  const adminAuth = await login('admin@jkspdc.in', '123456');
  assert(adminAuth.status === 200, 'Admin authenticated via Better-Auth');

  const contractorAuth = await login('arbaazforgames@gmail.com', '123456');
  assert(contractorAuth.status === 200, 'Contractor authenticated via Better-Auth');

  const projectId = 'pkg-demo-baglihar-02';

  // T11: Measurement-to-Bill Reconciliation API check
  const reconRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/projects/${projectId}/payments/reconciliation`,
    method: 'GET',
    headers: { Cookie: adminAuth.cookie },
  });
  assert(reconRes.status === 200, 'Reconciliation endpoint returns HTTP 200');
  const recon = reconRes.body.reconciliation;
  assert(recon && recon.items && recon.items.length >= 3, 'Reconciliation returns all contract scope items');

  const item1 = recon.items.find((i) => i.scopeItemId === 'scope-bgl2-01');
  const initialRemaining = item1.remainingBillableQty;
  assert(initialRemaining > 0, `Scope Item 1 has verified remaining billable quantity (${initialRemaining} sqm)`);

  // T12: Submit RA Bill and verify 100% MB Traceability via BillAllocationMeasurementEntry
  const billNo = `RA-HARDENED-${Date.now().toString().slice(-4)}`;
  const claimQty = Math.min(200, initialRemaining);
  const submitRes = await request(
    {
      hostname: 'localhost',
      port: 3000,
      path: `/api/projects/${projectId}/payments`,
      method: 'POST',
      headers: { Cookie: contractorAuth.cookie },
    },
    {
      raBillNumber: billNo,
      invoiceNumber: `INV-${billNo}`,
      invoiceDate: '2026-05-10', // Post April 2026
      allocations: [
        {
          scopeItemId: item1.scopeItemId,
          requestedQuantity: claimQty,
        },
      ],
    }
  );

  if (submitRes.status !== 201) {
    console.error('Submission failed with status:', submitRes.status, 'Body:', submitRes.body);
  }
  assert(submitRes.status === 201, `RA Bill ${billNo} submitted successfully (HTTP 201)`);
  const createdPayment = submitRes.body;
  assert(createdPayment.id != null, 'Payment ID generated');
  assert(createdPayment.billAllocations.length === 1, 'Allocation record created for line item');

  // Verify MB traceability records created in database
  const db = new Database('dev.db');
  const allocId = createdPayment.billAllocations[0].id;
  const mbTraceabilityRecords = db.prepare('SELECT * FROM BillAllocationMeasurementEntry WHERE allocationId = ?').all(allocId);
  assert(mbTraceabilityRecords.length >= 1, `100% MB Traceability: ${mbTraceabilityRecords.length} verified MB entries linked to allocation`);
  const firstMbTrace = mbTraceabilityRecords[0];
  assert(firstMbTrace.mbNumber != null && firstMbTrace.mbNumber.startsWith('MB-'), `Traceability snapshot captures MB Number: ${firstMbTrace.mbNumber}`);
  assert(firstMbTrace.pageNumber != null, `Traceability snapshot captures Page Number: ${firstMbTrace.pageNumber}`);
  assert(firstMbTrace.allocatedQuantity > 0, `Allocated quantity tracked against specific MB entry: ${firstMbTrace.allocatedQuantity}`);

  // T13: Date-aware statutory snapshot stored in Payment record
  assert(createdPayment.statutoryDeductionsSnapshot != null, 'Payment preserves statutoryDeductionsSnapshot JSON');
  const snap = JSON.parse(createdPayment.statutoryDeductionsSnapshot);
  assert(snap.isPost2026TaxAct === true, 'Snapshot confirms assessment under post-2026 Income-tax Act');
  assert(snap.incomeTaxSectionCitation.includes('Section 393'), 'Snapshot preserves Section 393 citation');

  // T14: Non-cascading deletion protection (Task 4)
  // Attempt HTTP DELETE on payment
  const deleteRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/projects/${projectId}/payments/${createdPayment.id}`,
    method: 'DELETE',
    headers: { Cookie: adminAuth.cookie },
  });
  assert(deleteRes.status === 405, 'HTTP DELETE on financial payment record strictly rejected with HTTP 405 Method Not Allowed');

  // Attempt database physical delete: FOREIGN KEY restriction must block deletion
  let dbDeleteBlocked = false;
  try {
    db.prepare('DELETE FROM Payment WHERE id = ?').run(createdPayment.id);
  } catch (err) {
    dbDeleteBlocked = true;
    assert(err.message.includes('FOREIGN KEY constraint failed') || err.message.includes('RESTRICT'), 'Database FOREIGN KEY RESTRICT prevents deletion of payment with allocations');
  }
  assert(dbDeleteBlocked, 'Physical cascading deletion strictly blocked at database engine level');

  // T15: ContractScopeRevision validation hardening (Task 6)
  // Insert a DRAFT variation order for item 2
  const draftRevId = `rev-draft-${Date.now()}`;
  db.prepare(`
    INSERT INTO ContractScopeRevision (
      id, scopeItemId, projectId, revisionNumber, changeType, previousQuantity, newQuantity,
      authorizedBy, amendmentRef, reason, approvalStatus, createdAt
    ) VALUES (
      ?, 'scope-bgl2-02', ?, 2, 'QUANTITY_REVISED', 12500.0, 15000.0,
      'Er. Unapproved, JE', 'DRAFT-ORDER-01', 'Draft proposal not yet approved', 'DRAFT', datetime('now')
    )
  `).run(draftRevId, projectId);

  // Check reconciliation: DRAFT variation must NOT unlock the ceiling
  const reconDraft = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/projects/${projectId}/payments/reconciliation`,
    method: 'GET',
    headers: { Cookie: adminAuth.cookie },
  });
  const item2Recon = reconDraft.body.reconciliation.items.find((i) => i.scopeItemId === 'scope-bgl2-02');
  assert(item2Recon.hasAuthorizedVariation === false, 'DRAFT ContractScopeRevision is ignored and does NOT authorize variation');
  assert(item2Recon.effectiveAuthorizedQty === 12500, 'Effective authorized quantity remains contractual ceiling (12,500 sqm)');

  // Clean up draft revision
  db.prepare('DELETE FROM ContractScopeRevision WHERE id = ?').run(draftRevId);

  // T16: Concurrency Protection under live WAL database (Task 8)
  const reconMid = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/projects/${projectId}/payments/reconciliation`,
    method: 'GET',
    headers: { Cookie: adminAuth.cookie },
  });
  const updatedItem1 = reconMid.body.reconciliation.items.find((i) => i.scopeItemId === item1.scopeItemId);
  const remainingQty = updatedItem1.remainingBillableQty;

  console.log(`  Simulating concurrent race for remaining ${remainingQty} sqm...`);
  const race1 = request(
    {
      hostname: 'localhost',
      port: 3000,
      path: `/api/projects/${projectId}/payments`,
      method: 'POST',
      headers: { Cookie: contractorAuth.cookie },
    },
    {
      raBillNumber: `RA-RACE-1-${Date.now().toString().slice(-4)}`,
      invoiceNumber: 'INV-RACE-1',
      invoiceDate: '2026-05-15',
      allocations: [{ scopeItemId: item1.scopeItemId, requestedQuantity: remainingQty }],
    }
  );

  const race2 = request(
    {
      hostname: 'localhost',
      port: 3000,
      path: `/api/projects/${projectId}/payments`,
      method: 'POST',
      headers: { Cookie: contractorAuth.cookie },
    },
    {
      raBillNumber: `RA-RACE-2-${Date.now().toString().slice(-4)}`,
      invoiceNumber: 'INV-RACE-2',
      invoiceDate: '2026-05-15',
      allocations: [{ scopeItemId: item1.scopeItemId, requestedQuantity: remainingQty }],
    }
  );

  const [raceRes1, raceRes2] = await Promise.all([race1, race2]);
  const racePass = (raceRes1.status === 201 && raceRes2.status === 409) || (raceRes2.status === 201 && raceRes1.status === 409);
  assert(racePass, 'Atomic concurrency test: Exactly one succeeded (201) and duplicate claim rejected with HTTP 409 Conflict');

  // Clean up race bill via rejection
  const winningRacePayment = raceRes1.status === 201 ? raceRes1.body : raceRes2.body;
  if (winningRacePayment?.id) {
    const rejectRes = await request(
      {
        hostname: 'localhost',
        port: 3000,
        path: `/api/projects/${projectId}/payments/${winningRacePayment.id}`,
        method: 'PATCH',
        headers: { Cookie: adminAuth.cookie },
      },
      {
        status: 'REJECTED',
        pendingReason: 'Audit rejection for test cleanup: restores remaining balance cleanly.',
      }
    );
    assert(rejectRes.status === 200, 'Rejection of race bill processed cleanly');
  }

  // T17: Backward compatibility check (Task 10)
  console.log('\n--- TEST SECTION 4: Backward Compatibility Verification ---');
  const legacyProject = db.prepare("SELECT * FROM Project WHERE code = 'PDC-38'").get();
  assert(legacyProject != null, 'Legacy project PDC-38 preserved intact');

  const bgs = db.prepare('SELECT COUNT(*) as count FROM BankGuarantee').get();
  assert(bgs.count > 0, `Bank guarantee records preserved (${bgs.count} BGs)`);

  const docs = db.prepare('SELECT COUNT(*) as count FROM Document').get();
  assert(docs.count > 0, `Document records preserved (${docs.count} docs)`);

  const integrityCheck = db.prepare('PRAGMA integrity_check').all();
  assert(integrityCheck[0]?.integrity_check === 'ok', 'SQLite PRAGMA integrity_check = ok');

  const fkCheck = db.prepare('PRAGMA foreign_key_check').all();
  assert(fkCheck.length === 0, 'Zero SQLite foreign key violations across entire database');

  console.log('\n================================================================');
  console.log(`B4.1 AUDIT RESULT: ALL ${passedTests}/${totalTests} TESTS FULLY PASSED`);
  console.log('================================================================\n');
}

main().catch((err) => {
  console.error('\nTest Suite Failed:', err);
  process.exit(1);
});
