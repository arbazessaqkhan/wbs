import {
  JKSPDC_DELEGATION_OF_FINANCIAL_POWERS,
  JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS,
  registerFinancialDelegation,
  revokeFinancialDelegation,
  clearFinancialDelegations,
  assertCanApproveBill,
} from '../lib/bill-workflow';

function runDoFPSafeguardSuite() {
  console.log('========================================================================');
  console.log('JKSPDC B4.2: FOCUSED TEST SUITE - DELEGATION CONFIGURATION SAFEGUARDS');
  console.log('Validating: 1. Nodal Officer (No auto limit, explicit delegation required)');
  console.log('            2. Management (No auto unlimited, explicit delegation required)');
  console.log('            3. Finance Officer (Strictly blocked from sanctioning)');
  console.log('            4. ADMIN (Technical admin only, not financial authority)');
  console.log('            5. Validity, Scopes, Ceilings, and Universal Segregation of Duties');
  console.log('========================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`  ✓ PASS [T${total}]: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL [T${total}]: ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  // --------------------------------------------------------------------------
  // TEST GROUP 1: SAFE DEFAULT CONFIGURATION INSPECTION
  // --------------------------------------------------------------------------
  console.log('--- TEST GROUP 1: Safe Default Configuration (Zero Default Grants) ---');

  // Verify all roles have maxSanctionLimitRupees = 0 and requiresExplicitDelegation = true
  const roles = ['CONTRACTOR', 'SITE_ENGINEER', 'ADMIN', 'FINANCE_OFFICER', 'NODAL_OFFICER', 'MANAGEMENT'];
  for (const r of roles) {
    const cfg = JKSPDC_DELEGATION_OF_FINANCIAL_POWERS[r];
    assert(cfg.maxSanctionLimitRupees === 0, `${r} default sanction limit is strictly 0 (no unconfirmed grants)`);
    assert(cfg.requiresExplicitDelegation === true, `${r} requiresExplicitDelegation is true`);
  }

  assert(JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.length === 0, 'Active delegation registry is empty by default (safe default)');

  const sampleBill = {
    id: 'bill-test-001',
    projectId: 'pkg-demo-baglihar-01',
    enteredById: 'user-contractor-99',
    grossAmount: 2000000,
    netDisbursableAmount: 2000000, // ₹20 Lakhs
  };

  // --------------------------------------------------------------------------
  // TEST GROUP 2: NODAL OFFICER SANCTION VALIDATION
  // --------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 2: Nodal Officer Account Tests ---');
  const nodalUser = {
    id: 'cms5vkkn400008svrm3fdjkn0',
    name: 'Er. Ramesh Kumar',
    email: 'nodal.officer@jkspdc.in',
    role: 'NODAL_OFFICER',
  };

  // Case 2.1: Without delegation -> Strictly blocked
  let nodalNoDelegationBlocked = false;
  let nodalNoDelegationErr = '';
  try {
    assertCanApproveBill(nodalUser, sampleBill);
  } catch (err) {
    nodalNoDelegationBlocked = true;
    nodalNoDelegationErr = err.message;
  }
  assert(nodalNoDelegationBlocked, `Nodal Officer without delegation rejected: "${nodalNoDelegationErr}"`);

  // Case 2.2: With valid delegation within ceiling -> Accepted
  const validNodalDelegation = {
    id: 'del-nodal-01',
    delegationOrderRef: 'JKSPDC/MD/DOFP/2026/042',
    authorizedUserId: nodalUser.id,
    authorizedUserEmail: nodalUser.email,
    permittedActions: ['APPROVE_BILL'],
    maxSanctionLimitRupees: 2500000, // ₹25 Lakhs
    scope: 'pkg-demo-baglihar-01',
    validFrom: '2026-01-01',
    validUntil: '2026-12-31',
    designation: 'Executive Engineer',
  };

  let nodalValidAccepted = false;
  try {
    const res = assertCanApproveBill(
      { ...nodalUser, financialDelegation: validNodalDelegation },
      sampleBill,
      new Date('2026-06-15')
    );
    nodalValidAccepted = res.delegationOrderRef === validNodalDelegation.delegationOrderRef;
  } catch (_) {}
  assert(nodalValidAccepted, 'Nodal Officer with valid delegation within ceiling (₹20L <= ₹25L) accepted');

  // Case 2.3: Exceeding delegated ceiling -> Rejected
  const largeBill = { ...sampleBill, netDisbursableAmount: 3000000 }; // ₹30 Lakhs > ₹25 Lakhs
  let nodalExceededBlocked = false;
  let nodalExceededErr = '';
  try {
    assertCanApproveBill(
      { ...nodalUser, financialDelegation: validNodalDelegation },
      largeBill,
      new Date('2026-06-15')
    );
  } catch (err) {
    nodalExceededBlocked = true;
    nodalExceededErr = err.message;
  }
  assert(nodalExceededBlocked, `Nodal Officer exceeding ceiling rejected: "${nodalExceededErr}"`);

  // Case 2.4: Expired delegation -> Rejected
  let nodalExpiredBlocked = false;
  let nodalExpiredErr = '';
  try {
    assertCanApproveBill(
      { ...nodalUser, financialDelegation: validNodalDelegation },
      sampleBill,
      new Date('2027-01-15') // After 2026-12-31
    );
  } catch (err) {
    nodalExpiredBlocked = true;
    nodalExpiredErr = err.message;
  }
  assert(nodalExpiredBlocked, `Nodal Officer with expired delegation rejected: "${nodalExpiredErr}"`);

  // Case 2.5: Not yet effective -> Rejected
  let nodalFutureBlocked = false;
  try {
    assertCanApproveBill(
      { ...nodalUser, financialDelegation: validNodalDelegation },
      sampleBill,
      new Date('2025-11-01') // Before 2026-01-01
    );
  } catch (err) {
    nodalFutureBlocked = true;
  }
  assert(nodalFutureBlocked, 'Nodal Officer with not-yet-effective delegation rejected');

  // Case 2.6: Out of scope (delegation scoped to another project) -> Rejected
  const wrongScopeBill = { ...sampleBill, projectId: 'pkg-other-project' };
  let nodalWrongScopeBlocked = false;
  try {
    assertCanApproveBill(
      { ...nodalUser, financialDelegation: validNodalDelegation },
      wrongScopeBill,
      new Date('2026-06-15')
    );
  } catch (err) {
    nodalWrongScopeBlocked = true;
  }
  assert(nodalWrongScopeBlocked, 'Nodal Officer attempting approval out of assigned project scope rejected');

  // --------------------------------------------------------------------------
  // TEST GROUP 3: MANAGEMENT ACCOUNT TESTS (No Auto Unlimited Authority)
  // --------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 3: Management Account Tests (No Auto Unlimited) ---');
  const mgmtUser = {
    id: 'cms75zjfz0005p0vr28tx6z0x',
    name: 'Managing Director',
    email: 'md@jkspdc.in',
    role: 'MANAGEMENT',
  };

  // Case 3.1: Management without explicit delegation -> Strictly blocked
  let mgmtNoDelegationBlocked = false;
  let mgmtNoDelegationErr = '';
  try {
    assertCanApproveBill(mgmtUser, sampleBill);
  } catch (err) {
    mgmtNoDelegationBlocked = true;
    mgmtNoDelegationErr = err.message;
  }
  assert(mgmtNoDelegationBlocked, `Management without delegation rejected (no auto unlimited power): "${mgmtNoDelegationErr}"`);

  // Case 3.2: Management with official board delegation order -> Accepted
  const mgmtDelegation = {
    id: 'del-mgmt-01',
    delegationOrderRef: 'JKSPDC/BOARD/POWERS/2026/001',
    authorizedUserId: mgmtUser.id,
    authorizedUserEmail: mgmtUser.email,
    permittedActions: ['APPROVE_BILL', 'BILL_SANCTION'],
    maxSanctionLimitRupees: 50000000, // ₹5 Crore
    scope: 'ALL',
    validFrom: '2026-01-01',
    validUntil: '2027-12-31',
    designation: 'Managing Director',
  };

  let mgmtValidAccepted = false;
  try {
    const res = assertCanApproveBill(
      { ...mgmtUser, financialDelegation: mgmtDelegation },
      largeBill, // ₹30 Lakhs <= ₹5 Crore
      new Date('2026-06-15')
    );
    mgmtValidAccepted = res.delegationOrderRef === mgmtDelegation.delegationOrderRef;
  } catch (_) {}
  assert(mgmtValidAccepted, 'Management with formal board delegation accepted');

  // Case 3.3: Mega claim exceeding even Management board delegation -> Rejected
  const megaBill = { ...sampleBill, netDisbursableAmount: 60000000 }; // ₹6 Crore > ₹5 Crore
  let mgmtExceededBlocked = false;
  try {
    assertCanApproveBill(
      { ...mgmtUser, financialDelegation: mgmtDelegation },
      megaBill,
      new Date('2026-06-15')
    );
  } catch (err) {
    mgmtExceededBlocked = true;
  }
  assert(mgmtExceededBlocked, 'Management exceeding configured board delegation limit rejected');

  // --------------------------------------------------------------------------
  // TEST GROUP 4: FINANCE OFFICER ACCOUNT TESTS (Scrutiny Only)
  // --------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 4: Finance Officer Account Tests ---');
  const finUser = {
    id: 'cms620v3900000ovrk4wpan2y',
    name: 'Sunil Sharma',
    email: 'finance@jkspdc.in',
    role: 'FINANCE_OFFICER',
  };

  let finOfficerBlocked = false;
  let finOfficerErr = '';
  try {
    assertCanApproveBill(finUser, sampleBill);
  } catch (err) {
    finOfficerBlocked = true;
    finOfficerErr = err.message;
  }
  assert(finOfficerBlocked, `Finance Officer strictly blocked from sanctioning bills (scrutiny role only): "${finOfficerErr}"`);

  // --------------------------------------------------------------------------
  // TEST GROUP 5: ADMIN ACCOUNT TESTS (Technical Administrator Only)
  // --------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 5: ADMIN Account Tests ---');
  const adminUser = {
    id: 'cms5vqukj0000j4vr54e83rw4',
    name: 'System Administrator',
    email: 'admin@jkspdc.in',
    role: 'ADMIN',
  };

  // Case 5.1: ADMIN without delegation -> Strictly blocked
  let adminBlocked = false;
  let adminErr = '';
  try {
    assertCanApproveBill(adminUser, sampleBill);
  } catch (err) {
    adminBlocked = true;
    adminErr = err.message;
  }
  assert(adminBlocked, `ADMIN without statutory delegation rejected: "${adminErr}"`);

  // Case 5.2: ADMIN with explicit statutory delegation -> Permitted
  const adminDelegation = {
    id: 'del-admin-statutory',
    delegationOrderRef: 'JKSPDC/SECY/SPL/2026/01',
    authorizedUserId: adminUser.id,
    permittedActions: ['APPROVE_BILL'],
    maxSanctionLimitRupees: 1000000,
    scope: 'ALL',
    validFrom: '2026-01-01',
    validUntil: '2026-12-31',
  };
  let adminWithDelegationAllowed = false;
  try {
    assertCanApproveBill(
      { ...adminUser, financialDelegation: adminDelegation },
      { ...sampleBill, netDisbursableAmount: 500000 },
      new Date('2026-06-15')
    );
    adminWithDelegationAllowed = true;
  } catch (_) {}
  assert(adminWithDelegationAllowed, 'ADMIN with explicit statutory delegation permitted within authorized scope');

  // --------------------------------------------------------------------------
  // TEST GROUP 6: UNIVERSAL SEGREGATION OF DUTIES
  // --------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 6: Universal Segregation of Duties ---');

  // Submitter attempting to approve their own bill, even if holding valid delegation
  const selfSubmittedBill = {
    ...sampleBill,
    enteredById: mgmtUser.id, // Entered by MD
    netDisbursableAmount: 500000,
  };

  let selfApprovalBlocked = false;
  let selfApprovalErr = '';
  try {
    assertCanApproveBill(
      { ...mgmtUser, financialDelegation: mgmtDelegation },
      selfSubmittedBill,
      new Date('2026-06-15')
    );
  } catch (err) {
    selfApprovalBlocked = true;
    selfApprovalErr = err.message;
  }
  assert(selfApprovalBlocked, `Universal SoD: Submitter blocked from approving own bill despite valid delegation: "${selfApprovalErr}"`);

  // --------------------------------------------------------------------------
  // TEST GROUP 7: REGISTRY REGISTRATION, LOOKUP, AND REVOCATION
  // --------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 7: Registry Registration, Lookup, and Revocation ---');

  clearFinancialDelegations();
  assert(JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.length === 0, 'Registry cleared cleanly');

  // Register active delegation for Nodal Officer
  registerFinancialDelegation(validNodalDelegation);
  assert(JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.length === 1, 'Delegation registered successfully in active registry');

  // Lookup-based approval (actor does not carry direct financialDelegation property)
  let registryLookupAllowed = false;
  try {
    const res = assertCanApproveBill(nodalUser, sampleBill, new Date('2026-06-15'));
    registryLookupAllowed = res.delegationOrderRef === validNodalDelegation.delegationOrderRef;
  } catch (_) {}
  assert(registryLookupAllowed, 'Automatic registry lookup succeeds when delegation is registered in active registry');

  // Revoke delegation
  revokeFinancialDelegation(validNodalDelegation.delegationOrderRef);
  assert(JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS.length === 0, 'Delegation revoked successfully from active registry');

  // Re-attempt after revocation -> must fail
  let postRevocationBlocked = false;
  try {
    assertCanApproveBill(nodalUser, sampleBill, new Date('2026-06-15'));
  } catch (_) {
    postRevocationBlocked = true;
  }
  assert(postRevocationBlocked, 'After revocation, approval attempt is immediately blocked');

  // Summary
  console.log('\n========================================================================');
  console.log(`FOCUSED SAFEGUARD SUITE: ${passed}/${total} TESTS PASSED (100%)`);
  console.log('ALL DELEGATION CONFIGURATION SAFEGUARDS FULLY VALIDATED');
  console.log('========================================================================\n');
}

runDoFPSafeguardSuite();
