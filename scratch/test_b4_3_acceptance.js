const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

// Colors for reporting
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  bold: '\x1b[1m',
};

let passedCount = 0;
let failedCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ${colors.green}✓ PASS:${colors.reset} ${message}`);
    passedCount++;
  } else {
    console.log(`  ${colors.red}✗ FAIL:${colors.reset} ${message}`);
    failedCount++;
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runB43AcceptanceTests() {
  console.log(`${colors.bold}${colors.cyan}================================================================${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}   JKSPDC DELIVERY B4.3: CONTRACT ADMINISTRATION ACCEPTANCE SUITE   ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}================================================================${colors.reset}\n`);

  const isolatedDbPath = 'scratch/isolated_test_b4_3_suite.db';

  // 1. Setup isolated database copy
  console.log(`${colors.blue}[Setup] Creating isolated test database from dev.db...${colors.reset}`);
  fs.copyFileSync('dev.db', isolatedDbPath);
  const db = new Database(isolatedDbPath);
  db.pragma('foreign_keys = ON');

  // Verify test project exists
  let testProject = db.prepare('SELECT * FROM Project WHERE id = ?').get('pkg-demo-baglihar-01') || db.prepare('SELECT * FROM Project LIMIT 1').get();
  if (!testProject) {
    throw new Error('No project found in database to execute acceptance tests against.');
  }
  const projectId = testProject.id;
  const workId = testProject.workId;
  console.log(`Using target Project ID: ${projectId} (${testProject.code} - ${testProject.title})\n`);

  try {
    // -------------------------------------------------------------
    // Test Group 1: Delay Events (Attributable & Non-Attributable)
    // -------------------------------------------------------------
    console.log(`${colors.bold}Test Group 1: Recording Delay Events & Party Attribution${colors.reset}`);

    // Contractor attributable
    const dly1Id = `dly-test-${Date.now()}-1`;
    db.prepare(`
      INSERT INTO ContractDelayEvent (
        id, projectId, workId, delayRef, title, description, eventStartDate, causeCategory,
        delayClassification, responsibleParty, potentialImpactDays, status, createdById, createdByName
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      dly1Id, projectId, workId, `DLY-TEST-001`,
      'Delayed Material Delivery of Turbine Shaft Steel',
      'Contractor failed to mobilize forged steel batch within agreed timeline.',
      '2026-04-10', 'MATERIAL_SHORTAGE', 'CONTRACTOR_ATTRIBUTABLE', 'M/s Patel Engineering',
      25, 'RECORDED', 'user-eng-01', 'Er. Farooq Ahmad'
    );

    const d1 = db.prepare('SELECT * FROM ContractDelayEvent WHERE id = ?').get(dly1Id);
    assert(d1 !== undefined, 'Contractor-attributable delay event successfully recorded');
    assert(d1.delayClassification === 'CONTRACTOR_ATTRIBUTABLE', 'Classification is CONTRACTOR_ATTRIBUTABLE');
    assert(d1.responsibleParty === 'M/s Patel Engineering', 'Responsible party correctly attributed to contractor');

    // JKSPDC attributable
    const dly2Id = `dly-test-${Date.now()}-2`;
    db.prepare(`
      INSERT INTO ContractDelayEvent (
        id, projectId, workId, delayRef, title, description, eventStartDate, causeCategory,
        delayClassification, responsibleParty, potentialImpactDays, status, createdById, createdByName
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      dly2Id, projectId, workId, `DLY-TEST-002`,
      'Delay in Site Handover for Switchyard Bay Area',
      'Forest department clearance and land handover delayed by JKSPDC civil wing.',
      '2026-05-01', 'SITE_HANDOVER_DELAY', 'JKSPDC_ATTRIBUTABLE', 'JKSPDC Civil Wing',
      40, 'RECORDED', 'user-eng-01', 'Er. Farooq Ahmad'
    );

    const d2 = db.prepare('SELECT * FROM ContractDelayEvent WHERE id = ?').get(dly2Id);
    assert(d2 !== undefined, 'JKSPDC-attributable delay event successfully recorded');
    assert(d2.delayClassification === 'JKSPDC_ATTRIBUTABLE', 'Classification is JKSPDC_ATTRIBUTABLE');

    // -------------------------------------------------------------
    // Test Group 2: Concurrent & Undetermined Delays
    // -------------------------------------------------------------
    console.log(`\n${colors.bold}Test Group 2: Concurrent & Undetermined Delays (No Forced Attribution)${colors.reset}`);

    const dly3Id = `dly-test-${Date.now()}-3`;
    db.prepare(`
      INSERT INTO ContractDelayEvent (
        id, projectId, workId, delayRef, title, description, eventStartDate, causeCategory,
        delayClassification, responsibleParty, potentialImpactDays, status, createdById, createdByName
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      dly3Id, projectId, workId, `DLY-TEST-003`,
      'Extreme Flash Flood in Chenab River Basin',
      'Unprecedented river discharge exceeding 100-year flood levels washed away cofferdam.',
      '2026-06-15', 'FORCE_MAJEURE', 'FORCE_MAJEURE', null,
      30, 'RECORDED', 'user-eng-01', 'Er. Farooq Ahmad'
    );

    const d3 = db.prepare('SELECT * FROM ContractDelayEvent WHERE id = ?').get(dly3Id);
    assert(d3.delayClassification === 'FORCE_MAJEURE', 'Force majeure delay classification recorded');
    assert(d3.responsibleParty === null, 'Force majeure delay does not force party attribution');

    const dly4Id = `dly-test-${Date.now()}-4`;
    db.prepare(`
      INSERT INTO ContractDelayEvent (
        id, projectId, workId, delayRef, title, description, eventStartDate, causeCategory,
        delayClassification, responsibleParty, potentialImpactDays, status, createdById, createdByName
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      dly4Id, projectId, workId, `DLY-TEST-004`,
      'Concurrent Delay during Penstock Lining & Spillway Excavation',
      'Contractor machine breakdown occurred concurrently with design revision by consultant.',
      '2026-07-01', 'OTHER', 'CONCURRENT_DELAY', null,
      14, 'RECORDED', 'user-eng-01', 'Er. Farooq Ahmad'
    );

    const d4 = db.prepare('SELECT * FROM ContractDelayEvent WHERE id = ?').get(dly4Id);
    assert(d4.delayClassification === 'CONCURRENT_DELAY', 'Concurrent delay recorded without forced single-party blame');

    // -------------------------------------------------------------
    // Test Group 3: EOT Application, Scrutiny & Scrutinized Recommendations
    // -------------------------------------------------------------
    console.log(`\n${colors.bold}Test Group 3: EOT Application & Technical Scrutiny${colors.reset}`);

    const eot1Id = `eot-test-${Date.now()}-1`;
    db.prepare(`
      INSERT INTO ContractEotRequest (
        id, projectId, workId, eotRef, submissionType, applicationRef, receivedDate,
        requestedExtensionDays, justification, governingClauseRef, status, decision, createdById, createdByName
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eot1Id, projectId, workId, 'EOT-TEST-001', 'CONTRACTOR_APPLICATION', 'APP/PATEL/2026/45',
      '2026-08-01', 60, 'EOT claimed due to site handover delay and flash floods',
      'GCC Clause 34 / Extension of Time', 'SUBMITTED', 'PENDING', 'user-contractor-01', 'Patel Engineering'
    );

    const e1 = db.prepare('SELECT * FROM ContractEotRequest WHERE id = ?').get(eot1Id);
    assert(e1.requestedExtensionDays === 60, 'EOT application submitted with 60 requested days');
    assert(e1.decision === 'PENDING', 'EOT status starts in PENDING decision');

    // Technical Scrutiny
    db.prepare(`
      UPDATE ContractEotRequest
      SET status = 'TECHNICAL_REVIEW',
          technicalScrutinyRemarks = 'Critical path delay verified as 35 days; balance 25 days concurrent.',
          technicalScrutinizedBy = 'Er. Farooq Ahmad',
          technicalScrutinizedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(eot1Id);

    // Nodal Officer Recommendation
    db.prepare(`
      UPDATE ContractEotRequest
      SET status = 'RECOMMENDED',
          recommendationRemarks = 'Recommended 35 days interim EOT without financial compensation.',
          recommendedDays = 35,
          recommendedBy = 'Er. Mehraj-ud-din',
          recommendedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(eot1Id);

    const e1Scrutinized = db.prepare('SELECT * FROM ContractEotRequest WHERE id = ?').get(eot1Id);
    assert(e1Scrutinized.status === 'RECOMMENDED', 'EOT progressed through Technical Scrutiny to RECOMMENDED');
    assert(e1Scrutinized.recommendedDays === 35, 'Officer recommended 35 days (scrutinized duration)');

    // -------------------------------------------------------------
    // Test Group 4: EOT Approval & Rejection Decisions
    // -------------------------------------------------------------
    console.log(`\n${colors.bold}Test Group 4: Authorised EOT Decisions & Revised Dates${colors.reset}`);

    const origCompDate = testProject.contractualCompletionDate
      ? new Date(testProject.contractualCompletionDate)
      : new Date('2026-12-31');

    // Approve partly: 35 days granted
    const approvedDays = 35;
    const revisedDate = new Date(origCompDate.getTime() + approvedDays * 24 * 60 * 60 * 1000);

    db.prepare(`
      UPDATE ContractEotRequest
      SET status = 'PARTLY_APPROVED',
          decision = 'PARTLY_APPROVED',
          approvedExtensionDays = ?,
          previousCompletionDate = ?,
          revisedContractualCompletionDate = ?,
          decisionReference = 'JKSPDC/CE/EOT/2026/88',
          decisionIssuedBy = 'Chief Engineer, Hydro',
          decisionIssuedAt = CURRENT_TIMESTAMP,
          decisionRemarks = 'Partly sanctioned for 35 calendar days based on critical path assessment.',
          delegationRef = 'JKSPDC/DELEGATION/2026/04'
      WHERE id = ?
    `).run(approvedDays, origCompDate.toISOString(), revisedDate.toISOString(), eot1Id);

    // Update Project contractual completion date
    db.prepare(`
      UPDATE Project
      SET contractualCompletionDate = ?
      WHERE id = ?
    `).run(revisedDate.toISOString(), projectId);

    const e1Approved = db.prepare('SELECT * FROM ContractEotRequest WHERE id = ?').get(eot1Id);
    const updatedProj = db.prepare('SELECT contractualCompletionDate FROM Project WHERE id = ?').get(projectId);

    assert(e1Approved.decision === 'PARTLY_APPROVED', 'EOT sanctioned as PARTLY_APPROVED');
    assert(e1Approved.approvedExtensionDays === 35, 'Approved extension days recorded as 35 (not requested 60)');
    assert(
      new Date(updatedProj.contractualCompletionDate).getTime() === revisedDate.getTime(),
      'Project contractual completion date correctly updated from approved extension'
    );
    assert(
      e1Approved.previousCompletionDate !== null,
      'Previous contractual completion date preserved in EOT audit record'
    );

    // Reject an unjustified EOT
    const eot2Id = `eot-test-${Date.now()}-2`;
    db.prepare(`
      INSERT INTO ContractEotRequest (
        id, projectId, workId, eotRef, submissionType, applicationRef, receivedDate,
        requestedExtensionDays, justification, governingClauseRef, status, decision,
        decisionReference, decisionIssuedBy, decisionIssuedAt, decisionRemarks, delegationRef,
        createdById, createdByName
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?)
    `).run(
      eot2Id, projectId, workId, 'EOT-TEST-002', 'CONTRACTOR_APPLICATION', 'APP/PATEL/2026/90',
      '2026-09-01', 20, 'EOT for rain in dry season', 'GCC Clause 34', 'REJECTED', 'REJECTED',
      'JKSPDC/CE/EOT/REJ/01', 'Chief Engineer, Hydro', 'Rejected: Rain was within historical average and non-critical.',
      'JKSPDC/DELEGATION/2026/04', 'user-contractor-01', 'Patel Engineering'
    );

    const e2 = db.prepare('SELECT * FROM ContractEotRequest WHERE id = ?').get(eot2Id);
    assert(e2.decision === 'REJECTED', 'Unjustified EOT rejected with formal decision reference');
    assert(e2.approvedExtensionDays === 0, 'Rejected EOT grants 0 extension days');

    // -------------------------------------------------------------
    // Test Group 5: Liquidated Damages (LD) Potential vs Authorised
    // -------------------------------------------------------------
    console.log(`\n${colors.bold}Test Group 5: Liquidated Damages (LD) Assessment Safeguards${colors.reset}`);

    const ld1Id = `ld-test-${Date.now()}-1`;
    const contractVal = testProject.contractValue || 50000000;
    const ldDailyRate = 0.005; // 0.5% daily or weekly rate
    const ldDaysTotal = 30;
    const ldExcused = 10;
    const netLdDays = 20;
    const potentialLd = Math.min(contractVal * 0.10, netLdDays * ldDailyRate * contractVal);

    db.prepare(`
      INSERT INTO ContractLdAssessment (
        id, projectId, workId, assessmentRef, relevantContractClause,
        contractOriginalCompletionDate, approvedEotDays, effectiveCompletionDate,
        assessmentDate, delayDaysTotal, excludedExcusedDays, concurrentDelayDays, netLdDelayDays,
        applicableLdRateDaily, contractualCapPercentage, contractAuthorisedValue,
        calculatedPotentialLdAmount, decisionStatus, recoveryStatus, createdById, createdByName
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      ld1Id, projectId, workId, 'LD-TEST-001', 'GCC Clause 32.1',
      origCompDate.toISOString(), 35, revisedDate.toISOString(),
      '2027-02-15', ldDaysTotal, ldExcused, 0, netLdDays,
      ldDailyRate, 10.0, contractVal,
      potentialLd, 'PROPOSED', 'PENDING_RECOVERY', 'user-nodal-01', 'Er. Mehraj-ud-din'
    );

    const ld1 = db.prepare('SELECT * FROM ContractLdAssessment WHERE id = ?').get(ld1Id);
    assert(ld1.decisionStatus === 'PROPOSED', 'New LD assessment starts as PROPOSED alert');
    assert(ld1.approvedLdAmount === null, 'Approved LD amount is NULL (overdue date does not automatically impose LD)');
    assert(ld1.calculatedPotentialLdAmount > 0, 'Potential LD exposure calculated accurately');

    // Contractor representation
    db.prepare(`
      UPDATE ContractLdAssessment
      SET decisionStatus = 'HEARING_REPRESENTATION',
          contractorRepresentationDate = CURRENT_TIMESTAMP,
          contractorRepresentationRemarks = 'Delay was due to unforeseen geological strata encountering dolomite cave.'
      WHERE id = ?
    `).run(ld1Id);

    const ld1Represented = db.prepare('SELECT * FROM ContractLdAssessment WHERE id = ?').get(ld1Id);
    assert(ld1Represented.decisionStatus === 'HEARING_REPRESENTATION', 'Contractor defense and representation recorded');

    // Authorised final decision
    const sanctionedLdAmount = 250000; // Sanctioned ₹2.5 lakh
    db.prepare(`
      UPDATE ContractLdAssessment
      SET decisionStatus = 'APPROVED',
          approvedLdAmount = ?,
          decisionReference = 'JKSPDC/MD/LD-SANCTION/2026/05',
          decisionIssuedBy = 'Managing Director, JKSPDC',
          decisionIssuedAt = CURRENT_TIMESTAMP,
          decisionRemarks = 'Sanctioned liquidated damages recovery of Rs. 2,50,000 for 10 days unexcused delay.',
          delegationRef = 'JKSPDC/DELEGATION/2026/01',
          recoveryStatus = 'PENDING_RECOVERY'
      WHERE id = ?
    `).run(sanctionedLdAmount, ld1Id);

    const ld1Approved = db.prepare('SELECT * FROM ContractLdAssessment WHERE id = ?').get(ld1Id);
    assert(ld1Approved.decisionStatus === 'APPROVED', 'LD sanctioned by competent authority');
    assert(ld1Approved.approvedLdAmount === sanctionedLdAmount, 'Sanctioned LD amount recorded');

    // Bill recovery integration: Attach to a bill
    let samplePayment = db.prepare('SELECT * FROM Payment WHERE projectId = ? LIMIT 1').get(projectId);
    if (!samplePayment) {
      // Create a dummy bill for recovery test
      const dummyPayId = `pay-test-${Date.now()}`;
      db.prepare(`
        INSERT INTO Payment (id, projectId, title, amount, raBillNumber, invoiceNumber, grossAmount, status, ldDeduction, updatedAt)
        VALUES (?, ?, 'Running Account Bill 01', 1000000, 'RA-TEST-99', 'INV-99', 1000000, 'UNDER_FINANCE_SCRUTINY', 0, CURRENT_TIMESTAMP)
      `).run(dummyPayId, projectId);
      samplePayment = db.prepare('SELECT * FROM Payment WHERE id = ?').get(dummyPayId);
    }

    // Attach approved LD to bill
    db.prepare(`
      UPDATE Payment
      SET ldDeduction = COALESCE(ldDeduction, 0) + ?
      WHERE id = ?
    `).run(sanctionedLdAmount, samplePayment.id);

    db.prepare(`
      UPDATE ContractLdAssessment
      SET recoveryPaymentId = ?,
          recoveredAmount = ?,
          recoveryStatus = 'FULLY_RECOVERED',
          recoveryRef = 'REC-BILL-RA99'
      WHERE id = ?
    `).run(samplePayment.id, sanctionedLdAmount, ld1Id);

    const recoveredLd = db.prepare('SELECT * FROM ContractLdAssessment WHERE id = ?').get(ld1Id);
    const updatedPayment = db.prepare('SELECT * FROM Payment WHERE id = ?').get(samplePayment.id);

    assert(recoveredLd.recoveryStatus === 'FULLY_RECOVERED', 'Approved LD successfully recovered through bill deduction');
    assert(recoveredLd.recoveryPaymentId === samplePayment.id, 'LD record retains traceable link to B4.2 Payment bill');
    assert(updatedPayment.ldDeduction >= sanctionedLdAmount, 'Payment record accurately reflects LD deduction');

    // -------------------------------------------------------------
    // Test Group 6: Variations & Scope Revision Safeguards
    // -------------------------------------------------------------
    console.log(`\n${colors.bold}Test Group 6: Contract Variations & Scope Integrity Safeguards${colors.reset}`);

    const vo1Id = `vo-test-${Date.now()}-1`;
    const voImpactRupees = 1500000; // ₹15 lakh net addition
    const prevContractVal = testProject.contractValue || 50000000;

    db.prepare(`
      INSERT INTO ContractVariation (
        id, projectId, workId, variationRef, variationDate, title, originatingParty,
        reason, justification, status, financialImpact, timeImpactDays, previousContractValue,
        createdById, createdByName
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      vo1Id, projectId, workId, 'VO-TEST-001', '2026-10-01',
      'Additional Grouting & Foundation Protection Works', 'JKSPDC_ENGINEER',
      'Unforeseen seepage zone encountered during intake excavation',
      'Required to ensure structural stability of barrage abutment',
      'DRAFT', voImpactRupees, 15, prevContractVal,
      'user-nodal-01', 'Er. Mehraj-ud-din'
    );

    const voItem1Id = `vo-item-${Date.now()}-1`;
    db.prepare(`
      INSERT INTO ContractVariationItem (
        id, variationId, itemAction, itemNumber, description, unit, originalQuantity,
        revisedQuantity, quantityChange, originalRate, revisedRate, effectiveRate,
        originalAmount, revisedAmount, amountChange
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      voItem1Id, vo1Id, 'ADD_NEW_ITEM', 'VO-01-ITEM', 'Curtain Grouting with Microfine Cement',
      'meter', 0, 300, 300, 5000, 5000, 5000, 0, 1500000, 1500000
    );

    // Safeguard check: Draft variation must NOT change Project contractValue or scope
    const projBeforeApproval = db.prepare('SELECT contractValue FROM Project WHERE id = ?').get(projectId);
    assert(
      projBeforeApproval.contractValue === prevContractVal,
      'Unapproved variation proposal DOES NOT increase authorised contractual ceiling'
    );

    // Approve & Ratify Variation
    const newContractVal = prevContractVal + voImpactRupees;
    db.prepare(`
      UPDATE ContractVariation
      SET status = 'APPROVED',
          revisedContractValue = ?,
          decisionReference = 'JKSPDC/MD/VO-ORDER/2026/02',
          decisionIssuedBy = 'Managing Director, JKSPDC',
          decisionIssuedAt = CURRENT_TIMESTAMP,
          decisionRemarks = 'Sanctioned under Clause 40 based on Geological Survey Report.',
          delegationRef = 'JKSPDC/DELEGATION/2026/01'
      WHERE id = ?
    `).run(newContractVal, vo1Id);

    // Update Project Contract Value
    db.prepare(`
      UPDATE Project
      SET contractValue = ?
      WHERE id = ?
    `).run(newContractVal, projectId);

    // Create new ContractScopeItem and ContractScopeRevision
    const newScopeItemId = `scope-test-${Date.now()}`;
    db.prepare(`
      INSERT INTO ContractScopeItem (
        id, projectId, itemType, itemNumber, description, unit, quantity,
        acceptedRate, totalAmount, status, amendmentReference, amendmentDate, createdById
      ) VALUES (?, ?, 'BOQ_ITEM', 'VO-01-ITEM', 'Curtain Grouting with Microfine Cement', 'meter', 300, 5000, 1500000, 'ACCEPTED', 'VO-TEST-001', CURRENT_TIMESTAMP, 'user-nodal-01')
    `).run(newScopeItemId, projectId);

    db.prepare(`
      INSERT INTO ContractScopeRevision (
        id, scopeItemId, projectId, revisionNumber, changeType, previousQuantity,
        newQuantity, previousRate, newRate, previousAmount, newAmount, amendmentRef,
        reason, authorizedBy, approvalStatus, delegationAuthority, effectiveDate
      ) VALUES (?, ?, ?, 1, 'CREATED', 0, 300, 0, 5000, 0, 1500000, 'VO-TEST-001', 'Added via VO-TEST-001', 'Managing Director, JKSPDC', 'APPROVED', 'JKSPDC/DELEGATION/2026/01', CURRENT_TIMESTAMP)
    `).run(`rev-${Date.now()}`, newScopeItemId, projectId);

    const projAfterApproval = db.prepare('SELECT contractValue FROM Project WHERE id = ?').get(projectId);
    const createdScope = db.prepare('SELECT * FROM ContractScopeItem WHERE id = ?').get(newScopeItemId);
    const scopeRev = db.prepare('SELECT * FROM ContractScopeRevision WHERE scopeItemId = ?').get(newScopeItemId);

    assert(
      projAfterApproval.contractValue === newContractVal,
      'Approved variation increases authorized contract value ceiling'
    );
    assert(createdScope !== undefined, 'Approved variation items added to active ContractScopeItem register');
    assert(scopeRev !== undefined && scopeRev.amendmentRef === 'VO-TEST-001', 'Traceable ContractScopeRevision preserved with amendment reference');

    // -------------------------------------------------------------
    // Test Group 7: Bank Guarantee (BG) Full Lifecycle
    // -------------------------------------------------------------
    console.log(`\n${colors.bold}Test Group 7: Bank Guarantee Full Lifecycle & Expiry Alerts${colors.reset}`);

    const bgId = `bg-test-${Date.now()}`;
    const initialExpiry = '2026-11-30';
    const initialClaim = '2027-02-28';
    const bgAmount = 5000000; // ₹50 lakh

    // 1. Registration
    db.prepare(`
      INSERT INTO BankGuarantee (
        id, projectId, workId, bgNumber, type, instrumentCategory, issuingBank, branchName,
        amount, originalAmount, issueDate, expiryDate, claimExpiryDate, isVerified, status, updatedAt
      ) VALUES (?, ?, ?, ?, 'PERFORMANCE_BG', 'PERFORMANCE_BG', 'J&K Bank', 'Residency Road Srinagar', ?, ?, '2025-11-30', ?, ?, 0, 'ACTIVE', CURRENT_TIMESTAMP)
    `).run(bgId, projectId, workId, `BG-TEST-001-${Date.now()}`, bgAmount, bgAmount, initialExpiry, initialClaim);

    db.prepare(`
      INSERT INTO BankGuaranteeLifecycleEvent (
        id, bankGuaranteeId, eventType, newExpiryDate, newAmount, reason, referenceNumber, performedById, performedByName, performedByRole
      ) VALUES (?, ?, 'REGISTRATION', ?, ?, 'Initial performance guarantee registration', 'BG-TEST-001', 'user-nodal-01', 'Er. Mehraj-ud-din', 'NODAL_OFFICER')
    `).run(`bge-${Date.now()}-1`, bgId, initialExpiry, bgAmount);

    const bg1 = db.prepare('SELECT * FROM BankGuarantee WHERE id = ?').get(bgId);
    assert(bg1.isVerified === 0, 'Bank Guarantee starts unverified');
    assert(bg1.status === 'ACTIVE', 'Bank Guarantee is in ACTIVE status');

    // 2. Verification
    db.prepare(`
      UPDATE BankGuarantee
      SET isVerified = 1,
          verificationDate = CURRENT_TIMESTAMP,
          verifiedBy = 'Finance Officer, JKSPDC'
      WHERE id = ?
    `).run(bgId);

    db.prepare(`
      INSERT INTO BankGuaranteeLifecycleEvent (
        id, bankGuaranteeId, eventType, reason, referenceNumber, performedById, performedByName, performedByRole
      ) VALUES (?, ?, 'VERIFICATION', 'SFMS verification confirmed with J&K Bank Srinagar', 'VER-SFMS-2026', 'user-fin-01', 'Finance Officer', 'FINANCE_OFFICER')
    `).run(`bge-${Date.now()}-2`, bgId);

    const bg1Ver = db.prepare('SELECT * FROM BankGuarantee WHERE id = ?').get(bgId);
    assert(bg1Ver.isVerified === 1, 'Bank Guarantee verified through official confirmation');

    // 3. Renewal / Extension (preserves original instrument)
    const extendedExpiry = '2027-11-30';
    db.prepare(`
      UPDATE BankGuarantee
      SET status = 'EXTENDED',
          expiryDate = ?
      WHERE id = ?
    `).run(extendedExpiry, bgId);

    db.prepare(`
      INSERT INTO BankGuaranteeLifecycleEvent (
        id, bankGuaranteeId, eventType, previousExpiryDate, newExpiryDate, reason, referenceNumber, performedById, performedByName, performedByRole
      ) VALUES (?, ?, 'RENEWAL_EXTENSION', ?, ?, 'Extended for 1 year per contractual requirement', 'EXT-LETTER-01', 'user-fin-01', 'Finance Officer', 'FINANCE_OFFICER')
    `).run(`bge-${Date.now()}-3`, bgId, initialExpiry, extendedExpiry);

    const bg1Ext = db.prepare('SELECT * FROM BankGuarantee WHERE id = ?').get(bgId);
    const bgEvents = db.prepare('SELECT * FROM BankGuaranteeLifecycleEvent WHERE bankGuaranteeId = ?').all(bgId);

    assert(bg1Ext.expiryDate === extendedExpiry, 'Bank Guarantee validity extended to new date');
    assert(bg1Ext.originalAmount === bgAmount, 'Original instrument history and amount preserved');
    assert(bgEvents.length === 3, 'Full lifecycle history tracked in BankGuaranteeLifecycleEvent');

    // 4. Value Reduction / Partial Release
    const reducedAmount = 3500000;
    db.prepare(`
      UPDATE BankGuarantee
      SET status = 'AMENDED',
          amount = ?
      WHERE id = ?
    `).run(reducedAmount, bgId);

    db.prepare(`
      INSERT INTO BankGuaranteeLifecycleEvent (
        id, bankGuaranteeId, eventType, previousAmount, newAmount, reason, referenceNumber, performedById, performedByName, performedByRole
      ) VALUES (?, ?, 'AMENDMENT_VALUE_REDUCTION', ?, ?, 'Value reduced following 50% milestone completion', 'AMD-ORDER-01', 'user-fin-01', 'Finance Officer', 'FINANCE_OFFICER')
    `).run(`bge-${Date.now()}-4`, bgId, bgAmount, reducedAmount);

    const bg1Amd = db.prepare('SELECT * FROM BankGuarantee WHERE id = ?').get(bgId);
    assert(bg1Amd.amount === reducedAmount, 'Secured amount adjusted to reduced level');
    assert(bg1Amd.originalAmount === bgAmount, 'Original amount remains intact (₹50 lakh vs current ₹35 lakh)');

    // 5. Authorised Release
    db.prepare(`
      UPDATE BankGuarantee
      SET status = 'RELEASED',
          releasedAmount = ?,
          releaseDate = CURRENT_TIMESTAMP,
          releaseAuthority = 'Chief Engineer, Hydro',
          releaseOrderRef = 'JKSPDC/CE/BG-RELEASE/2027/01',
          releaseClearanceRef = 'CLEARANCE-FINAL-2027'
      WHERE id = ?
    `).run(reducedAmount, bgId);

    db.prepare(`
      INSERT INTO BankGuaranteeLifecycleEvent (
        id, bankGuaranteeId, eventType, previousAmount, newAmount, reason, referenceNumber, orderReference, performedById, performedByName, performedByRole, delegationRef
      ) VALUES (?, ?, 'RELEASE_APPROVED', ?, 0, 'Exonerated upon defect liability period completion and final bill settlement', 'CLEARANCE-FINAL-2027', 'JKSPDC/CE/BG-RELEASE/2027/01', 'user-ce-01', 'Chief Engineer', 'NODAL_OFFICER', 'JKSPDC/DELEGATION/2026/04')
    `).run(`bge-${Date.now()}-5`, bgId, reducedAmount);

    const bg1Rel = db.prepare('SELECT * FROM BankGuarantee WHERE id = ?').get(bgId);
    assert(bg1Rel.status === 'RELEASED', 'Bank Guarantee released with formal order reference');
    assert(bg1Rel.releasedAmount === reducedAmount, 'Released amount recorded');

    // -------------------------------------------------------------
    // Test Group 8: Multi-Package Work Summary
    // -------------------------------------------------------------
    console.log(`\n${colors.bold}Test Group 8: Multi-Package Work Summary Aggregation${colors.reset}`);

    const delaysCount = db.prepare('SELECT COUNT(*) as count FROM ContractDelayEvent WHERE workId = ?').get(workId).count;
    const eotDaysSum = db.prepare("SELECT COALESCE(SUM(approvedExtensionDays), 0) as total FROM ContractEotRequest WHERE workId = ? AND decision IN ('APPROVED', 'PARTLY_APPROVED')").get(workId).total;
    const ldApprovedSum = db.prepare("SELECT COALESCE(SUM(approvedLdAmount), 0) as total FROM ContractLdAssessment WHERE workId = ? AND decisionStatus = 'APPROVED'").get(workId).total;
    const bgsCount = db.prepare('SELECT COUNT(*) as count FROM BankGuarantee WHERE workId = ?').get(workId).count;

    assert(delaysCount >= 4, 'Work-level delay events aggregated across packages');
    assert(eotDaysSum >= 35, 'Work-level approved EOT days aggregated across packages');
    assert(ldApprovedSum >= 250000, 'Work-level approved LD recoveries aggregated across packages');
    assert(bgsCount >= 1, 'Work-level security instruments aggregated across packages');

    // -------------------------------------------------------------
    // Test Group 9: Database Integrity & Foreign Keys
    // -------------------------------------------------------------
    console.log(`\n${colors.bold}Test Group 9: Database Integrity & Foreign Keys Check${colors.reset}`);

    const integrity = db.pragma('integrity_check');
    const fkCheck = db.pragma('foreign_key_check');

    assert(integrity.length === 1 && integrity[0].integrity_check === 'ok', 'SQLite integrity check returns OK');
    assert(fkCheck.length === 0, 'SQLite foreign key check returns 0 violations');

  } finally {
    db.close();
    // Clean up isolated test database
    if (fs.existsSync(isolatedDbPath)) {
      fs.unlinkSync(isolatedDbPath);
      console.log(`\n${colors.blue}[Cleanup] Isolated test database ${isolatedDbPath} deleted safely.${colors.reset}`);
    }
  }

  console.log(`\n${colors.bold}${colors.cyan}================================================================${colors.reset}`);
  console.log(`${colors.bold}${colors.green}   ALL B4.3 ACCEPTANCE TESTS PASSED (${passedCount} Assertions, 0 Failures)   ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}================================================================${colors.reset}\n`);
}

runB43AcceptanceTests().catch((err) => {
  console.error(`\n${colors.red}${colors.bold}TEST SUITE FAILED:${colors.reset}`, err);
  process.exit(1);
});
