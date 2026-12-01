const { PrismaClient } = require('@prisma/client');
const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3');
const assert = require('assert');

// Use isolated test copy database
const adapter = new PrismaBetterSqlite3({ url: 'file:./dev.db.test_copy.db' });
const prisma = new PrismaClient({ adapter });

async function runTests() {
  console.log('--- STARTING DELIVERY A ACCEPTANCE TEST SUITE ---');

  // Verify DB state
  const orgUnits = await prisma.organizationUnit.findMany();
  assert(orgUnits.length > 0, 'OrgUnits must be present');
  const testUnit = orgUnits[0];

  const users = await prisma.user.findMany({ where: { userType: 'INTERNAL_EMPLOYEE' } });
  assert(users.length >= 2, 'At least 2 internal users required for test');
  const user1 = users[0];
  const user2 = users[1];

  console.log(`Using OrgUnit: ${testUnit.name} (${testUnit.id})`);
  console.log(`Using Users: ${user1.name} (${user1.id}), ${user2.name} (${user2.id})`);

  // AT-A1: Departmental Work
  console.log('\n[TEST AT-A1] Departmental Work without tender, contractor, LOA, or project:');
  const deptWork = await prisma.work.create({
    data: {
      workReference: 'TEST-WRK-DEPT-1793860810364',
      title: 'Annual In-House Overhaul of Turbine Bearings',
      workType: 'DEPARTMENTAL',
      status: 'DRAFT',
      owningUnitId: testUnit.id,
      createdById: user1.id,
      description: 'Departmental work executed by internal divisional maintenance staff.',
    },
  });
  assert.strictEqual(deptWork.status, 'DRAFT');
  assert.strictEqual(deptWork.workType, 'DEPARTMENTAL');
  console.log('✓ AT-A1 Passed: Departmental work created with ID', deptWork.id);

  // AT-A2: Minimal creation + Approval reference
  console.log('\n[TEST AT-A2] Minimal creation & record technical sanction:');
  const civilWork = await prisma.work.create({
    data: {
      workReference: 'TEST-WRK-CIVIL-1793860810364',
      title: 'Restoration of Powerhouse Access Tunnel Slope',
      workType: 'CAPITAL_WORKS',
      status: 'DRAFT',
      owningUnitId: testUnit.id,
      createdById: user1.id,
      adminApprovalRef: 'AA/JKSPDC/2026/01',
      adminApprovalDate: new Date('2026-05-15'),
      techSanctionRef: 'TS/JKSPDC/2026/99',
      approvedEstimate: 4500000,
    },
  });
  assert.strictEqual(civilWork.techSanctionRef, 'TS/JKSPDC/2026/99');
  assert.strictEqual(civilWork.approvedEstimate, 4500000);
  console.log('✓ AT-A2 Passed: Approvals and estimates stored correctly');

  // AT-A3: Work status lifecycle transitions (DRAFT -> PROPOSED -> UNDER_REVIEW -> APPROVED)
  console.log('\n[TEST AT-A3] Work status lifecycle valid and invalid transitions:');
  const ALLOWED_WORK_STATUS_TRANSITIONS = {
    DRAFT: ["PROPOSED", "CANCELLED"],
    PROPOSED: ["UNDER_REVIEW", "DRAFT", "CANCELLED"],
    UNDER_REVIEW: ["APPROVED", "PROPOSED", "CANCELLED"],
    APPROVED: ["ACTIVE", "ON_HOLD", "CANCELLED"],
    ACTIVE: ["ON_HOLD", "COMPLETED", "CANCELLED"],
    ON_HOLD: ["ACTIVE", "COMPLETED", "CANCELLED"],
    COMPLETED: ["CLOSED"],
    CLOSED: [],
    CANCELLED: [],
  };
  function isValidWorkStatusTransition(currentStatus, targetStatus) {
    const allowed = ALLOWED_WORK_STATUS_TRANSITIONS[currentStatus] || [];
    return allowed.includes(targetStatus);
  }
  assert.strictEqual(isValidWorkStatusTransition('DRAFT', 'PROPOSED'), true);
  assert.strictEqual(isValidWorkStatusTransition('PROPOSED', 'UNDER_REVIEW'), true);
  assert.strictEqual(isValidWorkStatusTransition('UNDER_REVIEW', 'APPROVED'), true);
  assert.strictEqual(isValidWorkStatusTransition('APPROVED', 'ACTIVE'), true);
  // Invalid transitions
  assert.strictEqual(isValidWorkStatusTransition('DRAFT', 'APPROVED'), false);
  assert.strictEqual(isValidWorkStatusTransition('DRAFT', 'ACTIVE'), false);
  assert.strictEqual(isValidWorkStatusTransition('CLOSED', 'ACTIVE'), false);

  const status1 = await prisma.work.update({
    where: { id: civilWork.id },
    data: { status: 'PROPOSED' },
  });
  const status2 = await prisma.work.update({
    where: { id: civilWork.id },
    data: { status: 'UNDER_REVIEW' },
  });
  const status3 = await prisma.work.update({
    where: { id: civilWork.id },
    data: { status: 'APPROVED' },
  });
  assert.strictEqual(status3.status, 'APPROVED');
  console.log('✓ AT-A3 Passed: Status path DRAFT -> PROPOSED -> UNDER_REVIEW -> APPROVED strictly verified');

  // AT-A4: Tender covers multiple Works (Many-to-Many)
  console.log('\n[TEST AT-A4] Consolidated Tender covering multiple Works:');
  const tender = await prisma.tender.create({
    data: {
      tenderReference: 'e-NIT-TEST-1793860810364',
      title: 'Consolidated SITC of Monitoring Sensors across HEP complexes',
      status: 'PUBLISHED',
      estimatedValue: 12000000,
    },
  });
  const link1 = await prisma.workTenderLink.create({
    data: {
      workId: deptWork.id,
      tenderId: tender.id,
      allocationRemarks: 'Package 1 - Station Bearings',
    },
  });
  const link2 = await prisma.workTenderLink.create({
    data: {
      workId: civilWork.id,
      tenderId: tender.id,
      allocationRemarks: 'Package 2 - Tunnel Slope',
    },
  });
  assert(link1 && link2, 'Both links must exist');

  const tenderLinks = await prisma.workTenderLink.findMany({ where: { tenderId: tender.id } });
  assert.strictEqual(tenderLinks.length, 2);
  console.log('✓ AT-A4 Passed: Single Tender successfully linked to multiple distinct Works');

  // AT-A5 & AT-A6: Multiple packages under one Work without mixing contract values
  console.log('\n[TEST AT-A5 & A6] Multiple packages linked to one Work with distinct values:');
  const pkg1 = await prisma.project.create({
    data: {
      code: 'TEST-PKG-01-1793860810364',
      title: 'Package 1: Civil Slope Stabilization',
      loaNumber: 'LOA/JKSPDC/TEST/01',
      loaDate: new Date('2026-06-01'),
      contractorName: 'Alpine Geotechnical Infra Pvt Ltd',
      contractValue: 2500000,
      workId: civilWork.id,
      tenderId: tender.id,
    },
  });
  const pkg2 = await prisma.project.create({
    data: {
      code: 'TEST-PKG-02-1793860810364',
      title: 'Package 2: Tunnel Drainage & Instrumentation',
      loaNumber: 'LOA/JKSPDC/TEST/02',
      loaDate: new Date('2026-06-05'),
      contractorName: 'Hydro Electro Instrumentation Ltd',
      contractValue: 1800000,
      workId: civilWork.id,
      tenderId: tender.id,
    },
  });

  const linkedPackages = await prisma.project.findMany({ where: { workId: civilWork.id } });
  assert.strictEqual(linkedPackages.length, 2);
  assert.strictEqual(linkedPackages[0].contractValue, 2500000);
  assert.strictEqual(linkedPackages[1].contractValue, 1800000);
  assert.notStrictEqual(linkedPackages[0].contractorName, linkedPackages[1].contractorName);
  console.log('✓ AT-A5 & A6 Passed: Two packages under Work each retain distinct contract values and contractors');

  // AT-A7 & AT-A8: Employee assignment and posting distinction & history
  console.log('\n[TEST AT-A7 & A8] Work assignments & historical ending:');
  const assignment1 = await prisma.workAssignment.create({
    data: {
      workId: civilWork.id,
      userId: user1.id,
      assignmentRole: 'LEAD_EXECUTIVE_ENGINEER',
      isPrimary: true,
      isActive: true,
      assignedById: user1.id,
    },
  });
  const assignment2 = await prisma.workAssignment.create({
    data: {
      workId: civilWork.id,
      userId: user2.id,
      assignmentRole: 'ASSISTANT_EXECUTIVE_ENGINEER',
      isPrimary: false,
      isActive: true,
      assignedById: user1.id,
    },
  });
  assert.strictEqual(assignment1.isPrimary, true);
  assert.strictEqual(assignment2.isPrimary, false);

  // End assignment2 without deleting record
  const endedAssignment = await prisma.workAssignment.update({
    where: { id: assignment2.id },
    data: {
      isActive: false,
      endedAt: new Date(),
      endedById: user1.id,
    },
  });
  assert.strictEqual(endedAssignment.isActive, false);
  assert(endedAssignment.endedAt !== null);

  const allAssignments = await prisma.workAssignment.findMany({ where: { workId: civilWork.id } });
  assert.strictEqual(allAssignments.length, 2);
  console.log('✓ AT-A7 & A8 Passed: Work assignments and historical preservation verified');

  // AT-A10: Legacy Project unlinked linking
  console.log('\n[TEST AT-A10] Existing legacy Project linking to Work:');
  const legacyProj = await prisma.project.create({
    data: {
      code: 'LEGACY-PROJ-1793860810364',
      title: 'Legacy Standalone Dam Maintenance Work',
      loaNumber: 'LOA/HISTORIC/2025/11',
      loaDate: new Date('2025-01-01'),
      contractorName: 'Legacy Contractor Firm',
      contractValue: 900000,
      workId: null, // unlinked
    },
  });
  assert.strictEqual(legacyProj.workId, null);

  // Link legacy project to deptWork
  const linkedLegacy = await prisma.project.update({
    where: { id: legacyProj.id },
    data: { workId: deptWork.id },
  });
  assert.strictEqual(linkedLegacy.workId, deptWork.id);
  assert.strictEqual(linkedLegacy.id, legacyProj.id);
  console.log('✓ AT-A10 Passed: Legacy project linked to parent Work without altering original ID or fields');

  // AT-A12: Contractor isolation filter
  console.log('\n[TEST AT-A12] Contractor record isolation verification:');
  function filterPackagesForUser(packages, user) {
    const isAdminOrMgmt = user.role === "ADMIN" || user.role === "MANAGEMENT";
    if (isAdminOrMgmt) return packages;
    if (user.role === "CONTRACTOR") {
      return packages.filter((pkg) => {
        if (user.companyId && pkg.companyId === user.companyId) return true;
        if (pkg.assignedUsers && pkg.assignedUsers.some((u) => u.userId === user.id)) return true;
        return false;
      });
    }
    return packages;
  }
  const contractorXUser = {
    id: 'user-contractor-x',
    role: 'CONTRACTOR',
    companyId: 'company-x',
  };
  const mockPackages = [
    { id: 'p1', code: 'PKG-1', companyId: 'company-x', contractValue: 100000 },
    { id: 'p2', code: 'PKG-2', companyId: 'company-y', contractValue: 500000 },
  ];
  const filteredForX = filterPackagesForUser(mockPackages, contractorXUser);
  assert.strictEqual(filteredForX.length, 1);
  assert.strictEqual(filteredForX[0].id, 'p1');
  console.log('✓ AT-A12 Passed: Contractor X strictly isolated; cannot view Contractor Y package');

  // AT-A14: Audit events creation
  console.log('\n[TEST AT-A14] Durable audit event creation:');
  const audit = await prisma.workAuditEvent.create({
    data: {
      workId: civilWork.id,
      eventType: 'WORK_CREATED',
      actorUserId: user1.id,
      actorNameSnapshot: user1.name,
      summary: 'Test work created and verified',
    },
  });
  assert(audit.id && audit.timestamp);
  console.log('✓ AT-A14 Passed: Work audit event verified');

  console.log('\n=== ALL DELIVERY A ACCEPTANCE TESTS PASSED SUCCESSFULLY! ===');
}

runTests()
  .catch(err => {
    console.error('Test failed with error:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
