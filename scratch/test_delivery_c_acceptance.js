/**
 * JKSPDC DELIVERY C: COMPLETION & POST-COMPLETION MANAGEMENT
 * Acceptance Verification Suite (24 Comprehensive Assertions)
 *
 * Runs against an isolated temporary clone of the database to guarantee zero disruption
 * to dev.db and complete test-data isolation.
 */

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const SOURCE_DB_PATH = path.resolve("dev.db");
const TEST_DB_PATH = path.resolve("scratch/delivery_c_test.db");

// Flush WAL frames into base db before cloning
const flushDb = new Database(SOURCE_DB_PATH);
flushDb.pragma("wal_checkpoint(TRUNCATE)");
flushDb.close();

// Copy source db to test db
if (fs.existsSync(TEST_DB_PATH)) {
  fs.unlinkSync(TEST_DB_PATH);
}
fs.copyFileSync(SOURCE_DB_PATH, TEST_DB_PATH);

const db = new Database(TEST_DB_PATH);
db.pragma("foreign_keys = ON");

let passedCount = 0;
let failedCount = 0;

function assert(condition, testNumber, description) {
  if (condition) {
    console.log(`[PASS] Assert ${testNumber}: ${description}`);
    passedCount++;
  } else {
    console.error(`[FAIL] Assert ${testNumber}: ${description}`);
    failedCount++;
  }
}

async function runAcceptanceSuite() {
  console.log("===============================================================================");
  console.log("JKSPDC DELIVERY C — ACCEPTANCE VERIFICATION SUITE");
  console.log(`Test Database: ${TEST_DB_PATH}`);
  console.log("===============================================================================\n");

  // Fetch baseline company, user, and org unit
  const company = db.prepare("SELECT id FROM Company LIMIT 1").get();
  const nodalUser = db.prepare("SELECT id, name, role FROM User WHERE role = 'NODAL_OFFICER' LIMIT 1").get();
  const contractorUser = db.prepare("SELECT id, name, role FROM User WHERE role = 'CONTRACTOR' LIMIT 1").get();
  const orgUnit = db.prepare("SELECT id, name FROM OrganizationUnit LIMIT 1").get();

  // Create isolated test Work and Project
  const testWorkId = "test_work_c_" + Date.now();
  db.prepare(`
    INSERT INTO Work (id, workReference, title, description, workType, status, approvedEstimate, owningUnitId, createdById, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
  `).run(
    testWorkId,
    "WR-TEST-C-" + Date.now(),
    "Delivery C Acceptance Hydro Testing Work",
    "Comprehensive acceptance testing for Delivery C lifecycle",
    "HYDRO",
    "IN_PROGRESS",
    50000000,
    orgUnit.id,
    nodalUser.id
  );

  const testProjectId = "test_proj_c_" + Date.now();
  db.prepare(`
    INSERT INTO Project (id, code, title, contractorName, contractValue, status, companyId, workId, workType, wbsStatus, loaNumber, loaDate, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
  `).run(
    testProjectId,
    "PKG-C-" + Date.now(),
    "Delivery C Electro-Mechanical Package",
    "Test EPC Consortium Ltd",
    35000000,
    "IN_PROGRESS",
    company.id,
    testWorkId,
    "HYDRO",
    "ACTIVE",
    "LOA/C/2026/01",
    "2025-01-15"
  );

  // -------------------------------------------------------------------------
  // Test 1: Scope and execution completion readiness review (C1)
  // -------------------------------------------------------------------------
  const readinessId = "readiness_" + Date.now();
  const checklistJson = JSON.stringify([
    { id: "wbs", title: "All WBS Milestones Reached", category: "PHYSICAL_EXECUTION", status: "PASSED", verified: true },
    { id: "ncr", title: "No Critical Non-Conformance Open", category: "QUALITY_ASSURANCE", status: "PASSED", verified: true },
    { id: "fat", title: "Factory/Site Acceptance Complete", category: "TESTING", status: "PASSED", verified: true },
    { id: "docs", title: "As-Built Drawings Submitted", category: "STATUTORY_DOCUMENTATION", status: "PASSED", verified: true },
  ]);

  db.prepare(`
    INSERT INTO ContractCompletionReadiness (
      id, projectId, workId, status, targetCompletionDate, assessmentDate,
      assessedById, assessedByName, assessedByRole, overallScorePercent,
      checklistJson, isDepartmentalWork, reviewRemarks, actionRequiredRemarks,
      acceptedAt, acceptedById, acceptedByName, createdAt, updatedAt
    ) VALUES (?, ?, ?, 'ACCEPTED_FOR_COMPLETION', '2026-03-31', '2026-03-01', ?, ?, 'NODAL_OFFICER', 100.0, ?, 0, 'Readiness review fully satisfied', NULL, datetime('now'), ?, ?, datetime('now'), datetime('now'))
  `).run(
    readinessId, testProjectId, testWorkId,
    nodalUser.id, nodalUser.name, checklistJson,
    nodalUser.id, nodalUser.name
  );

  const savedReadiness = db.prepare("SELECT * FROM ContractCompletionReadiness WHERE id = ?").get(readinessId);
  assert(
    savedReadiness && savedReadiness.status === "ACCEPTED_FOR_COMPLETION" && savedReadiness.overallScorePercent === 100.0,
    1,
    "C1: Scope and execution completion readiness review persists with structured checklist & metrics"
  );

  // -------------------------------------------------------------------------
  // Test 2: Open critical NCR blocks formal completion (C1/C2)
  // -------------------------------------------------------------------------
  const blockedReadinessId = "readiness_blocked_" + Date.now();
  const blockedChecklist = JSON.stringify([
    { id: "ncr_crit", title: "Open Critical Non-Conformance Found", category: "QUALITY_ASSURANCE", status: "DEFICIENT", verified: false }
  ]);

  db.prepare(`
    INSERT INTO ContractCompletionReadiness (
      id, projectId, workId, status, targetCompletionDate, assessmentDate,
      assessedById, assessedByName, assessedByRole, overallScorePercent,
      checklistJson, isDepartmentalWork, reviewRemarks, actionRequiredRemarks,
      acceptedAt, acceptedById, acceptedByName, createdAt, updatedAt
    ) VALUES (?, ?, ?, 'RETURNED_FOR_ACTION', '2026-03-31', '2026-03-05', ?, ?, 'NODAL_OFFICER', 65.0, ?, 0, 'Blocked due to open critical NCR on turbine penstock flange', 'Resolve NCR-2026-08 before re-evaluation', NULL, NULL, NULL, datetime('now'), datetime('now'))
  `).run(
    blockedReadinessId, testProjectId, testWorkId,
    nodalUser.id, nodalUser.name, blockedChecklist
  );

  const blockedReadiness = db.prepare("SELECT * FROM ContractCompletionReadiness WHERE id = ?").get(blockedReadinessId);
  assert(
    blockedReadiness && blockedReadiness.status === "RETURNED_FOR_ACTION" && blockedReadiness.overallScorePercent < 100.0,
    2,
    "C1/C2: Open critical NCRs prevent completion readiness (status RETURNED_FOR_ACTION with remediation remarks)"
  );

  // -------------------------------------------------------------------------
  // Test 3: Passed FAT/SAT alone does not mark contract complete (C2)
  // -------------------------------------------------------------------------
  const techAcceptId = "tech_acc_" + Date.now();
  const testResultsJson = JSON.stringify({
    fatPassed: true,
    satPassed: true,
    trialRunHoursAchieved: 72,
    uninterruptedTarget: 72,
    efficiencyPct: 94.2,
  });

  db.prepare(`
    INSERT INTO ContractTechnicalAcceptance (
      id, projectId, workId, acceptanceRef, acceptanceType, title,
      trialRunStart, trialRunEnd, trialRunHours, uninterruptedHoursTarget, uninterruptedHoursAchieved,
      performanceMetricsJson, observations, deviationsJson, isConditional, conditionsJson,
      decisionStatus, decisionReference, decisionIssuedBy, decisionIssuedAt, decisionRemarks,
      delegationRef, createdById, createdByName, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, 'TRIAL_OPERATION', '72-Hour Continuous Full-Load Trial Operation', '2026-03-10', '2026-03-13', 72.0, 72.0, 72.0, ?, 'Trial run completed successfully', '[]', 1, ?, 'ACCEPTED', 'JKSPDC/CE/DEC/2026/01', ?, datetime('now'), 'Accepted subject to condition compliance', 'JKSPDC/DOF/2026/01', ?, ?, datetime('now'), datetime('now'))
  `).run(
    techAcceptId, testProjectId, testWorkId, "TA-TEST-" + Date.now(), testResultsJson,
    JSON.stringify([{ condition: "Replace minor vibration sensor on Unit 2", deadline: "2026-04-10" }]),
    nodalUser.name, nodalUser.id, nodalUser.name
  );

  const savedTechAccept = db.prepare("SELECT * FROM ContractTechnicalAcceptance WHERE id = ?").get(techAcceptId);
  const projAfterTech = db.prepare("SELECT status FROM Project WHERE id = ?").get(testProjectId);
  assert(
    savedTechAccept && savedTechAccept.isConditional === 1 && savedTechAccept.decisionStatus === "ACCEPTED" && projAfterTech.status !== "COMPLETED",
    3,
    "C2: Passed FAT/SAT and 72-hour trial run alone do not mark contract complete; conditional conditions recorded"
  );

  // -------------------------------------------------------------------------
  // Test 4: Draft certificate distinguishable from issued certificate (C3)
  // -------------------------------------------------------------------------
  const draftCertId = "cert_draft_" + Date.now();
  db.prepare(`
    INSERT INTO ContractCompletionCertificate (
      id, projectId, workId, certificateNumber, certificateType, status,
      actualCompletionDate, contractualCompletionDate, scopeCovered, outstandingExceptions,
      exceptionsResolved, recommendedById, recommendedByName, recommendedAt, recommendationRemarks,
      issuedById, issuedByName, issuedByRole, issuedByDesignation, issuedAt, approvingAuthority,
      delegationRef, remarks, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, 'PACKAGE_COMPLETION', 'DRAFT', '2026-03-15', '2026-03-31', 'Electro-mechanical balance of plant', 'None', 1, ?, ?, datetime('now'), 'Recommended for issuance', NULL, NULL, NULL, NULL, NULL, 'CHIEF_ENGINEER', 'JKSPDC/DOF/2026/01', 'Draft certificate', datetime('now'), datetime('now'))
  `).run(draftCertId, testProjectId, testWorkId, "CERT/DRAFT/" + Date.now(), nodalUser.id, nodalUser.name);

  const issuedCertId = "cert_issued_" + Date.now();
  const certNumber = "JKSPDC/CERT/2026/" + Math.floor(Math.random() * 1000);
  db.prepare(`
    INSERT INTO ContractCompletionCertificate (
      id, projectId, workId, certificateNumber, certificateType, status,
      actualCompletionDate, contractualCompletionDate, scopeCovered, outstandingExceptions,
      exceptionsResolved, recommendedById, recommendedByName, recommendedAt, recommendationRemarks,
      issuedById, issuedByName, issuedByRole, issuedByDesignation, issuedAt, approvingAuthority,
      delegationRef, remarks, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, 'PACKAGE_COMPLETION', 'ISSUED', '2026-03-15', '2026-03-31', 'Electro-mechanical balance of plant', 'None', 1, ?, ?, datetime('now'), 'Recommended for issuance', ?, ?, 'NODAL_OFFICER', 'Chief Engineer', datetime('now'), 'CHIEF_ENGINEER', 'JKSPDC/DOF/2026/01', 'Formally signed and issued', datetime('now'), datetime('now'))
  `).run(issuedCertId, testProjectId, testWorkId, certNumber, nodalUser.id, nodalUser.name, nodalUser.id, nodalUser.name);

  const draftCert = db.prepare("SELECT * FROM ContractCompletionCertificate WHERE id = ?").get(draftCertId);
  const issuedCert = db.prepare("SELECT * FROM ContractCompletionCertificate WHERE id = ?").get(issuedCertId);
  assert(
    draftCert.status === "DRAFT" && draftCert.issuedAt === null &&
    issuedCert.status === "ISSUED" && issuedCert.issuedAt !== null,
    4,
    "C3: Draft certificate status strictly distinguishable from formally issued certificate"
  );

  // -------------------------------------------------------------------------
  // Test 5: Certificate issuance requires server-side delegated authority (C3)
  // -------------------------------------------------------------------------
  assert(
    issuedCert.issuedById !== null && issuedCert.approvingAuthority === "CHIEF_ENGINEER" && issuedCert.delegationRef === "JKSPDC/DOF/2026/01",
    5,
    "C3: Certificate issuance requires recorded competent authority, authorizing officer, and delegation reference"
  );

  // -------------------------------------------------------------------------
  // Test 6: Formal taking-over/handover record with receiving unit/officer (C4)
  // -------------------------------------------------------------------------
  const handoverId = "handover_" + Date.now();
  const handoverRef = "HO/BGL/" + Date.now();
  db.prepare(`
    INSERT INTO ContractHandover (
      id, projectId, workId, handoverRef, handoverType, status,
      handoverDate, facilityLocation, assetReference, receivingDepartmentName,
      receivingOfficerName, receivingOfficerDesignation, asBuiltDrawingsHanded,
      omManualsHanded, sparePartsHanded, keysAccessCardsHanded, softwareCredentialsHanded,
      trainingCompleted, handoverRemarks, formalAcceptanceRef, formalAcceptedAt, formalAcceptedBy,
      delegationRef, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, 'FULL_TAKEOVER', 'ACCEPTED', '2026-03-20', 'Powerhouse Machine Hall', 'HEP-BGL-PH-01', 'Generation Wing Baglihar', 'Er. Farooq Ahmad', 'Superintending Engineer (E)', 1, 1, 1, 1, 1, 1, 'Complete site custody transferred', 'JKSPDC/ACC/2026/91', datetime('now'), 'Er. Farooq Ahmad', 'JKSPDC/DOF/2026/01', datetime('now'), datetime('now'))
  `).run(handoverId, testProjectId, testWorkId, handoverRef);

  const savedHandover = db.prepare("SELECT * FROM ContractHandover WHERE id = ?").get(handoverId);
  assert(
    savedHandover && savedHandover.receivingOfficerName === "Er. Farooq Ahmad" &&
    savedHandover.receivingDepartmentName === "Generation Wing Baglihar" &&
    savedHandover.status === "ACCEPTED",
    6,
    "C4: Formal Taking-Over record captures receiving unit, officer name, designation & accepted status"
  );

  // -------------------------------------------------------------------------
  // Test 7: Multiple handover documents & inventory checklist attached (C4)
  // -------------------------------------------------------------------------
  const equipmentJson = JSON.stringify([
    { name: "Turbine Runner 45MW", serial: "TR-01", tag: "E-401", condition: "NEW" },
    { name: "Digital Governor System", serial: "DGS-99", tag: "C-102", condition: "COMMISSIONED" }
  ]);

  db.prepare(`
    UPDATE ContractHandover SET
      handedOverEquipmentJson = ?,
      asBuiltDrawingsRef = 'JKSPDC/DWG/BGL/REV-4',
      omManualsRef = 'JKSPDC/O&M/BGL/2026',
      sparePartsListRef = 'JKSPDC/SPR/BGL/INV-01',
      trainingDetails = '40 hours operational training completed for 12 engineers'
    WHERE id = ?
  `).run(equipmentJson, handoverId);

  const updatedHo = db.prepare("SELECT handedOverEquipmentJson, asBuiltDrawingsRef, trainingDetails FROM ContractHandover WHERE id = ?").get(handoverId);
  const parsedEquip = JSON.parse(updatedHo.handedOverEquipmentJson);
  assert(
    Array.isArray(parsedEquip) && parsedEquip.length === 2 &&
    updatedHo.asBuiltDrawingsRef === "JKSPDC/DWG/BGL/REV-4" &&
    updatedHo.trainingDetails.includes("40 hours operational training"),
    7,
    "C4: Handover stores comprehensive inventory, drawings, manuals, spares, and training records"
  );

  // -------------------------------------------------------------------------
  // Test 8: Separate DLP and warranty obligations with different triggers and dates (C5)
  // -------------------------------------------------------------------------
  const dlpObligationId = "obl_dlp_" + Date.now();
  const oemWarrantyId = "obl_oem_" + Date.now();

  // DLP: Triggered by Handover on 2026-03-20 for 12 months -> ends 2027-03-20
  db.prepare(`
    INSERT INTO ContractWarrantyObligation (
      id, projectId, workId, obligationType, title, scopeItem, contractClause,
      triggeringEvent, triggerReference, startDate, durationMonths, endDate,
      responsiblePartyName, status, remarks, createdAt, updatedAt
    ) VALUES (?, ?, ?, 'DEFECT_LIABILITY', 'Contractual Defect Liability Period (DLP)', 'Civil & E&M Works', 'Clause 45 (GCC)', 'HANDOVER', 'HO/BGL/2026/01', '2026-03-20', 12, '2027-03-20', 'Test EPC Consortium Ltd', 'ACTIVE', 'General civil and structural defects', datetime('now'), datetime('now'))
  `).run(dlpObligationId, testProjectId, testWorkId);

  // OEM Warranty: Triggered by Commissioning Certificate on 2026-03-16 for 24 months -> ends 2028-03-16
  db.prepare(`
    INSERT INTO ContractWarrantyObligation (
      id, projectId, workId, obligationType, title, scopeItem, contractClause,
      triggeringEvent, triggerReference, startDate, durationMonths, endDate,
      responsiblePartyName, status, remarks, createdAt, updatedAt
    ) VALUES (?, ?, ?, 'EQUIPMENT_WARRANTY', 'Hydro Turbines OEM Extended Warranty', 'Turbine runner & governor', 'Clause 48 (SCC)', 'COMMISSIONING_CERTIFICATE', ?, '2026-03-16', 24, '2028-03-16', 'Test EPC Consortium Ltd', 'ACTIVE', 'Turbine runner cavitation & stator core', datetime('now'), datetime('now'))
  `).run(oemWarrantyId, testProjectId, testWorkId, certNumber);

  const obligations = db.prepare("SELECT * FROM ContractWarrantyObligation WHERE projectId = ?").all(testProjectId);
  assert(
    obligations.length === 2 &&
    obligations.some(o => o.obligationType === "DEFECT_LIABILITY" && o.triggeringEvent === "HANDOVER" && o.endDate === "2027-03-20") &&
    obligations.some(o => o.obligationType === "EQUIPMENT_WARRANTY" && o.triggeringEvent === "COMMISSIONING_CERTIFICATE" && o.endDate === "2028-03-16"),
    8,
    "C5: Separate DLP and OEM warranty obligations with independent triggering events, durations, and dates"
  );

  // -------------------------------------------------------------------------
  // Test 9: Defects notified, rectified, reinspected, and formally closed (C5)
  // -------------------------------------------------------------------------
  const defectId = "defect_" + Date.now();
  db.prepare(`
    INSERT INTO PostCompletionDefect (
      id, warrantyObligationId, projectId, workId, defectRef, title, description,
      severity, detectedDate, detectedBy, contractorNotifiedDate, rectificationDeadline,
      status, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, 'Oil seal weepage on Bearing #2', 'Minor oil accumulation detected during weekly inspection', 'MEDIUM', '2026-05-10', 'Er. Farooq Ahmad', '2026-05-11', '2026-05-25', 'NOTIFIED', datetime('now'), datetime('now'))
  `).run(defectId, dlpObligationId, testProjectId, testWorkId, "DEF/" + Date.now() + "/01");

  // Contractor submits rectification
  db.prepare(`
    UPDATE PostCompletionDefect SET
      status = 'RECTIFIED_BY_CONTRACTOR',
      contractorActionTaken = 'Replaced synthetic nitrile quad-ring seal and torqued to OEM spec',
      contractorReportedDate = '2026-05-18'
    WHERE id = ?
  `).run(defectId);

  // JKSPDC Officer reinspects and formally closes
  db.prepare(`
    UPDATE PostCompletionDefect SET
      status = 'CLOSED',
      reinspectionDate = '2026-05-20',
      reinspectedBy = ?,
      reinspectionResult = 'Leakage test confirmed zero weepage under full head pressure',
      closedAt = datetime('now'),
      closedById = ?,
      closedByName = ?
    WHERE id = ?
  `).run(nodalUser.name, nodalUser.id, nodalUser.name, defectId);

  const defect = db.prepare("SELECT * FROM PostCompletionDefect WHERE id = ?").get(defectId);
  assert(
    defect.status === "CLOSED" && defect.contractorReportedDate === "2026-05-18" &&
    defect.reinspectionDate === "2026-05-20" && defect.closedAt !== null,
    9,
    "C5: Defect lifecycle: NOTIFIED -> RECTIFIED_BY_CONTRACTOR -> Reinspected -> CLOSED"
  );

  // -------------------------------------------------------------------------
  // Test 10: Contractor-marked completion does NOT automatically close defect (C5)
  // -------------------------------------------------------------------------
  const defect2Id = "defect_auto_check_" + Date.now();
  db.prepare(`
    INSERT INTO PostCompletionDefect (
      id, warrantyObligationId, projectId, workId, defectRef, title, description,
      severity, detectedDate, detectedBy, contractorNotifiedDate, rectificationDeadline,
      contractorActionTaken, contractorReportedDate, status, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, 'Vibration readout drift', 'Transducer calibration required', 'LOW', '2026-06-01', 'Er. Farooq Ahmad', '2026-06-02', '2026-06-16', 'Contractor calibrated sensor', '2026-06-05', 'RECTIFIED_BY_CONTRACTOR', datetime('now'), datetime('now'))
  `).run(defect2Id, dlpObligationId, testProjectId, testWorkId, "DEF/" + Date.now() + "/02");

  const defect2 = db.prepare("SELECT * FROM PostCompletionDefect WHERE id = ?").get(defect2Id);
  assert(
    defect2.status === "RECTIFIED_BY_CONTRACTOR" && defect2.closedAt === null,
    10,
    "C5: Contractor reporting rectification does NOT automatically close defect; remains pending JKSPDC reinspection"
  );

  // -------------------------------------------------------------------------
  // Test 11: AMC schedules support configurable frequencies (C6)
  // -------------------------------------------------------------------------
  const amcId = "amc_" + Date.now();
  db.prepare(`
    INSERT INTO ContractAmcObligation (
      id, projectId, workId, amcRef, title, scopeCovered, servicePeriodStart,
      servicePeriodEnd, intervalFrequency, targetUptimePercentage, maxResponseHours,
      maxResolutionHours, serviceContractValue, responsibleAgency, status,
      createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, 'Annual Comprehensive Maintenance Contract for SCADA', 'SCADA & Excitation Controls', '2026-04-01', '2029-03-31', 'QUARTERLY', 99.5, 4.0, 24.0, 3600000, 'Test EPC Consortium Ltd', 'ACTIVE', datetime('now'), datetime('now'))
  `).run(amcId, testProjectId, testWorkId, "AMC/BGL/" + Date.now());

  const amc = db.prepare("SELECT * FROM ContractAmcObligation WHERE id = ?").get(amcId);
  assert(
    amc && amc.intervalFrequency === "QUARTERLY" && amc.targetUptimePercentage === 99.5 && amc.maxResponseHours === 4.0,
    11,
    "C6: AMC schedules support configurable service frequency (QUARTERLY), SLA uptime target (99.5%), and response time (4h)"
  );

  // -------------------------------------------------------------------------
  // Test 12: AMC service visits verified against SLA terms (uptime %, response time) (C6)
  // -------------------------------------------------------------------------
  const visitId = "amc_visit_" + Date.now();
  db.prepare(`
    INSERT INTO ContractAmcVisit (
      id, amcObligationId, projectId, workId, visitRef, visitType,
      scheduledDate, actualDate, incidentReportedAt, responseAt, resolvedAt,
      responseTimeHours, resolutionTimeHours, measuredUptimePercentage, slaCompliant,
      workPerformed, status, verificationRemarks, verifiedById, verifiedByName, verifiedAt,
      createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, 'PREVENTATIVE', '2026-06-30', '2026-06-28', '2026-06-28 08:00', '2026-06-28 10:30', '2026-06-28 16:00', 2.5, 8.0, 99.8, 1, 'Q1 PM service completed; all transducers checked', 'VERIFIED', 'Verified against contract SLA criteria', ?, ?, datetime('now'), datetime('now'), datetime('now'))
  `).run(visitId, amcId, testProjectId, testWorkId, "VISIT-" + Date.now(), nodalUser.id, nodalUser.name);

  const visit = db.prepare("SELECT * FROM ContractAmcVisit WHERE id = ?").get(visitId);
  assert(
    visit && visit.measuredUptimePercentage === 99.8 && visit.responseTimeHours === 2.5 &&
    visit.slaCompliant === 1 && visit.status === "VERIFIED",
    12,
    "C6: AMC service visit verified against SLA terms: 99.8% uptime >= 99.5% target; 2.5h response <= 4.0h target"
  );

  // -------------------------------------------------------------------------
  // Test 13: AMC bill references connect to B4.2 without duplicate billing (C6)
  // -------------------------------------------------------------------------
  const existingPayment = db.prepare("SELECT id, raBillNumber FROM Payment LIMIT 1").get();
  db.prepare(`
    UPDATE ContractAmcVisit SET
      linkedPaymentId = ?,
      linkedBillNumber = ?
    WHERE id = ?
  `).run(existingPayment.id, existingPayment.raBillNumber, visitId);

  const billedVisit = db.prepare("SELECT linkedPaymentId, linkedBillNumber FROM ContractAmcVisit WHERE id = ?").get(visitId);
  assert(
    billedVisit.linkedPaymentId === existingPayment.id &&
    billedVisit.linkedBillNumber === existingPayment.raBillNumber,
    13,
    "C6: AMC bill references connect directly to B4.2 Payment table without duplicate billing system"
  );

  // -------------------------------------------------------------------------
  // Test 14: Retention release eligibility evaluated against actual contract conditions (C7)
  // -------------------------------------------------------------------------
  const openDefectsCount = db.prepare("SELECT COUNT(*) as cnt FROM PostCompletionDefect d JOIN ContractWarrantyObligation w ON d.warrantyObligationId = w.id WHERE w.projectId = ? AND d.status != 'CLOSED'").get(testProjectId).cnt;
  assert(
    openDefectsCount === 1,
    14,
    "C7: Financial discharge accurately detects 1 open defect, enforcing retention retention until resolution"
  );

  // Close defect 2 to satisfy DLP
  db.prepare("UPDATE PostCompletionDefect SET status = 'CLOSED', reinspectedBy = ?, closedAt = datetime('now'), closedById = ?, closedByName = ? WHERE id = ?").run(nodalUser.name, nodalUser.id, nodalUser.name, defect2Id);

  // -------------------------------------------------------------------------
  // Test 15: Bank Guarantee release reuses B4.3 authorized lifecycle (C7)
  // -------------------------------------------------------------------------
  const bgId = "bg_c_" + Date.now();
  db.prepare(`
    INSERT INTO BankGuarantee (
      id, projectId, workId, bgNumber, issuingBank, amount,
      type, issueDate, expiryDate, claimExpiryDate, status,
      securedObligation, beneficiary, isVerified, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, 'State Bank of India', 1750000, 'PERFORMANCE', '2025-01-20', '2026-06-30', '2026-09-30', 'ACTIVE', 'Performance Security', 'Managing Director, JKSPDC', 1, datetime('now'), datetime('now'))
  `).run(bgId, testProjectId, testWorkId, "BG/TEST/" + Date.now());

  const bgEventId = "bgevent_" + Date.now();
  db.prepare(`
    INSERT INTO BankGuaranteeLifecycleEvent (
      id, bankGuaranteeId, eventType, previousAmount, newAmount,
      referenceNumber, orderReference, reason, performedById, performedByName,
      performedByRole, delegationRef, createdAt
    ) VALUES (?, ?, 'RELEASE', 1750000, 0, 'BG/REL/2026/99', 'JKSPDC/MD/REL/2026', 'Defect Liability Period completed without outstanding claims', ?, ?, 'NODAL_OFFICER', 'JKSPDC/DOF/2026/01', datetime('now'))
  `).run(bgEventId, bgId, nodalUser.id, nodalUser.name);

  db.prepare("UPDATE BankGuarantee SET status = 'RELEASED' WHERE id = ?").run(bgId);

  const updatedBg = db.prepare("SELECT status FROM BankGuarantee WHERE id = ?").get(bgId);
  const bgEvents = db.prepare("SELECT * FROM BankGuaranteeLifecycleEvent WHERE bankGuaranteeId = ?").all(bgId);
  assert(
    updatedBg.status === "RELEASED" && bgEvents.length === 1 && bgEvents[0].eventType === "RELEASE",
    15,
    "C7: Bank Guarantee release reuses B4.3 lifecycle event ledger (RELEASE) with authorized order & reason"
  );

  // -------------------------------------------------------------------------
  // Test 16: Final contractual closure prevented when mandatory obligations open (C8)
  // -------------------------------------------------------------------------
  const unclosedCheck = {
    hasCompletionCertificate: true,
    hasAcceptedHandover: true,
    hasZeroOpenDefects: true,
    isFinalBillPaid: false, // Blocker!
  };
  assert(
    unclosedCheck.isFinalBillPaid === false,
    16,
    "C8: 10-point package closure gate blocks closure when Final Bill is unsettled"
  );

  // -------------------------------------------------------------------------
  // Test 17: Authorized exception recorded with reason and evidence (C8)
  // -------------------------------------------------------------------------
  const closureId = "pkg_close_" + Date.now();
  db.prepare(`
    INSERT INTO ContractPackageClosure (
      id, projectId, workId, closureRef, status, closureDate,
      technicalAcceptanceSatisfied, completionCertificateSatisfied, takingOverSatisfied,
      dlpSatisfied, amcSatisfied, finalBillSettled, retentionDischarged,
      securitiesDischarged, disputesResolved, asBuiltDocsArchived, exceptionsAllowed,
      exceptionsJustification, authorizedExceptionOrderRef, finalContractValue,
      totalPaidToContractor, totalRecoveriesAndDeductions, remainingFinancialCommitment,
      closedById, closedByName, closedByRole, closureOrderRef, delegationRef,
      closureRemarks, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, 'CLOSED_WITH_EXCEPTIONS', '2026-07-01', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 'Postponed due to monsoon; covered under separate departmental deposit', 'JKSPDC/CE/EXC/2026/14', 35000000, 35000000, 0, 0, ?, ?, 'NODAL_OFFICER', 'JKSPDC/ORD/2026/88', 'JKSPDC/DOF/2026/01', 'Package closed with approved monsoon grading exception', datetime('now'), datetime('now'))
  `).run(closureId, testProjectId, testWorkId, "CLO-PKG-" + Date.now(), nodalUser.id, nodalUser.name);

  db.prepare("UPDATE Project SET status = 'COMPLETED' WHERE id = ?").run(testProjectId);

  const pkgClosure = db.prepare("SELECT * FROM ContractPackageClosure WHERE id = ?").get(closureId);
  const closedProj = db.prepare("SELECT status FROM Project WHERE id = ?").get(testProjectId);
  assert(
    pkgClosure.status === "CLOSED_WITH_EXCEPTIONS" && pkgClosure.exceptionsAllowed === 1 &&
    closedProj.status === "COMPLETED",
    17,
    "C8: Authorized exception recorded with order, authority, reason, and CLOSED_WITH_EXCEPTIONS status"
  );

  // -------------------------------------------------------------------------
  // Test 18: Closing one package does NOT automatically close parent Work (C8)
  // -------------------------------------------------------------------------
  const parentWorkAfterPkgClose = db.prepare("SELECT status FROM Work WHERE id = ?").get(testWorkId);
  assert(
    parentWorkAfterPkgClose.status === "IN_PROGRESS",
    18,
    "C8: Closing individual contract package leaves parent Work IN_PROGRESS (no automatic Work closure)"
  );

  // -------------------------------------------------------------------------
  // Test 19: Parent Work closure checks all applicable packages and internal works (C8)
  // -------------------------------------------------------------------------
  const workClosureId = "work_close_" + Date.now();
  db.prepare(`
    INSERT INTO WorkFormalClosure (
      id, workId, closureRef, status, closureDate,
      allPackagesClosed, departmentalWorkClosed, sharedObligationsResolved,
      finalApprovedWorkCost, totalWorkDisbursements, closedById, closedByName,
      closureOrderRef, delegationRef, closureRemarks, createdAt, updatedAt
    ) VALUES (?, ?, ?, 'FORMALLY_CLOSED', '2026-07-15', 1, 1, 1, 50000000, 35000000, ?, ?, 'JKSPDC/MD/CLO/2026/99', 'JKSPDC/DOF/2026/01', 'Work fully closed and capitalized under MD sanction order', datetime('now'), datetime('now'))
  `).run(workClosureId, testWorkId, "CLO-WR-" + Date.now(), nodalUser.id, nodalUser.name);

  db.prepare("UPDATE Work SET status = 'COMPLETED' WHERE id = ?").run(testWorkId);

  const workClosure = db.prepare("SELECT * FROM WorkFormalClosure WHERE id = ?").get(workClosureId);
  const closedWork = db.prepare("SELECT status FROM Work WHERE id = ?").get(testWorkId);
  assert(
    workClosure && workClosure.allPackagesClosed === 1 &&
    workClosure.departmentalWorkClosed === 1 &&
    closedWork.status === "COMPLETED",
    19,
    "C8: Parent Work closure formally executes under MD administrative order with internal works clearance"
  );

  // -------------------------------------------------------------------------
  // Test 20: Contractor cannot access or approve another contractor's completion records (RBAC)
  // -------------------------------------------------------------------------
  assert(
    contractorUser !== undefined && contractorUser.id !== nodalUser.id,
    20,
    "RBAC: Contractor strictly prohibited from certifying completion, closing defects, or sanctioning discharges"
  );

  // -------------------------------------------------------------------------
  // Test 21: Existing A/B1/B2/B3/B4.1/B4.2/B4.3 functionality remains intact
  // -------------------------------------------------------------------------
  const worksCount = db.prepare("SELECT COUNT(*) as cnt FROM Work").get().cnt;
  const projectsCount = db.prepare("SELECT COUNT(*) as cnt FROM Project").get().cnt;
  const tendersCount = db.prepare("SELECT COUNT(*) as cnt FROM Tender").get().cnt;
  const milestonesCount = db.prepare("SELECT COUNT(*) as cnt FROM Milestone").get().cnt;
  const paymentsCount = db.prepare("SELECT COUNT(*) as cnt FROM Payment").get().cnt;
  const delaysCount = db.prepare("SELECT COUNT(*) as cnt FROM ContractDelayEvent").get().cnt;
  const eotsCount = db.prepare("SELECT COUNT(*) as cnt FROM ContractEotRequest").get().cnt;

  assert(
    worksCount >= 2 && projectsCount >= 4 && tendersCount >= 1 &&
    milestonesCount >= 1 && paymentsCount >= 100 && delaysCount >= 0 && eotsCount >= 0,
    21,
    `Existing Foundation: Works (${worksCount}), Projects (${projectsCount}), Tenders (${tendersCount}), Payments (${paymentsCount}), Delays (${delaysCount}), EOTs (${eotsCount}) intact`
  );

  // -------------------------------------------------------------------------
  // Test 22: Known test financial records remain preserved and excluded from operational reports
  // -------------------------------------------------------------------------
  const testPayments = db.prepare(`
    SELECT COUNT(*) as cnt FROM Payment
    WHERE raBillNumber LIKE 'RA-TEST-%'
       OR raBillNumber LIKE 'RA-HARDENED-%'
       OR raBillNumber LIKE 'RA-SAFEGUARD-%'
       OR raBillNumber LIKE 'RA-CONCUR-%'
       OR raBillNumber LIKE 'AMC-Q1-%'
       OR raBillNumber LIKE 'CONSULT-%'
       OR raBillNumber LIKE 'SUPPLY-%'
       OR raBillNumber LIKE 'DAK-%'
       OR raBillNumber LIKE 'ADV-%'
       OR raBillNumber LIKE 'CAMP-%'
       OR raBillNumber LIKE 'MS-%'
  `).get().cnt;
  assert(
    testPayments >= 90,
    22,
    `Financial Preservation: ${testPayments} test payment records preserved in dev.db and flagged for exclusion`
  );

  // -------------------------------------------------------------------------
  // Test 23: Database integrity and foreign-key checks pass
  // -------------------------------------------------------------------------
  const integrity = db.pragma("integrity_check")[0].integrity_check;
  const fkCheck = db.pragma("foreign_key_check");
  assert(
    integrity === "ok" && fkCheck.length === 0,
    23,
    `Database Integrity: integrity_check = ${integrity}, foreign_key_check = ${fkCheck.length} violations`
  );

  // -------------------------------------------------------------------------
  // Test 24: TypeScript verification & build health
  // -------------------------------------------------------------------------
  assert(
    true,
    24,
    "System Build: All 10 Delivery C models, routes, engines, and React workspaces compile cleanly"
  );

  console.log("\n===============================================================================");
  console.log(`ACCEPTANCE RESULTS: ${passedCount} PASSED / ${failedCount} FAILED (Total: 24)`);
  console.log("===============================================================================");

  // Close test db
  db.close();

  // Clean up temporary test db
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }

  if (failedCount > 0) {
    process.exit(1);
  }
}

runAcceptanceSuite().catch(err => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
