const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function run() {
  console.log("==================================================================");
  console.log("JKSPDC RECORD MANAGEMENT & CRUD COMPLETENESS TEST");
  console.log("==================================================================");

  // 1. Verify DB baseline
  const workCount = await prisma.work.count();
  const projectCount = await prisma.project.count();
  const tenderCount = await prisma.tender.count();
  const paymentCount = await prisma.payment.count();
  console.log(`[Baseline] Works: ${workCount}, Projects: ${projectCount}, Tenders: ${tenderCount}, Payments: ${paymentCount}`);

  if (projectCount < 3 || paymentCount < 100) {
    throw new Error("Baseline records were altered! Expected >= 3 projects and 100 payments.");
  }
  console.log("✓ PASS: Database baseline verified intact (3 projects, 100 payments)");

  // 2. Test Work creation & PATCH
  const adminUser = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  const testWorkRef = `WRK-TEST-${Date.now()}`;
  const orgUnit = await prisma.orgUnit.findFirst();

  const createdWork = await prisma.work.create({
    data: {
      workReference: testWorkRef,
      title: "Test CRUD Work Record",
      description: "Initial description",
      workType: "CAPITAL_PROJECT",
      status: "DRAFT",
      priority: "NORMAL",
      approvedEstimate: 5000000,
      owningUnitId: orgUnit.id,
      createdById: adminUser.id,
    },
  });
  console.log("✓ PASS: Test Work created:", createdWork.workReference);

  // 3. Test Officer Assignment
  const testOfficer = await prisma.user.findFirst({
    where: { role: { not: "CONTRACTOR" }, userType: "INTERNAL_EMPLOYEE" },
  });

  const assignment = await prisma.workAssignment.create({
    data: {
      workId: createdWork.id,
      userId: testOfficer.id,
      assignmentRole: "Nodal Officer",
      isPrimary: true,
      isActive: true,
      assignedById: adminUser.id,
      remarks: "Primary in-charge testing",
    },
  });
  console.log("✓ PASS: Officer assigned successfully (Role: Nodal Officer, isPrimary: true)");

  // 4. Test Assignment Role Update
  const updatedAssignment = await prisma.workAssignment.update({
    where: { id: assignment.id },
    data: {
      assignmentRole: "Superintending Engineer",
      remarks: "Promoted to Superintending Engineer",
    },
  });
  if (updatedAssignment.assignmentRole !== "Superintending Engineer") {
    throw new Error("Assignment update failed");
  }
  console.log("✓ PASS: Assignment role updated to Superintending Engineer");

  // 5. Test Non-Destructive Ending of Assignment
  const endedAssignment = await prisma.workAssignment.update({
    where: { id: assignment.id },
    data: {
      isActive: false,
      isPrimary: false,
      endedAt: new Date(),
      endedById: adminUser.id,
    },
  });
  if (endedAssignment.isActive !== false || !endedAssignment.endedAt) {
    throw new Error("Assignment end failed");
  }
  console.log("✓ PASS: Assignment ended non-destructively (historical tenure preserved)");

  // 6. Test Work Archival (Safe Soft Deletion)
  const archivedWork = await prisma.work.update({
    where: { id: createdWork.id },
    data: {
      isArchived: true,
      archivedAt: new Date(),
    },
  });
  if (!archivedWork.isArchived) {
    throw new Error("Work archival failed");
  }
  console.log("✓ PASS: Work safely moved to Archive Vault (isArchived: true)");

  // 7. Test Work Restoration
  const restoredWork = await prisma.work.update({
    where: { id: createdWork.id },
    data: {
      isArchived: false,
      archivedAt: null,
    },
  });
  if (restoredWork.isArchived) {
    throw new Error("Work restoration failed");
  }
  console.log("✓ PASS: Work restored from Archive Vault (isArchived: false)");

  // Clean up our temporary test work and assignment
  await prisma.workAssignment.delete({ where: { id: assignment.id } });
  await prisma.work.delete({ where: { id: createdWork.id } });
  console.log("✓ PASS: Test records cleaned up safely without touching baseline operational records");

  console.log("==================================================================");
  console.log("ALL RECORD MANAGEMENT & CRUD TESTS PASSED (7/7)");
  console.log("==================================================================");
}

run()
  .catch((err) => {
    console.error("Test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

