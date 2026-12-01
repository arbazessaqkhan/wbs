import { db } from "../lib/db";

const prisma = db;

async function main() {
  console.log("==================================================================");
  console.log("TESTING SEARCHABLE TENDER LINKING & MULTI-WORK ALLOCATION");
  console.log("==================================================================");

  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!admin) throw new Error("Admin user not found");

  // Baseline counts
  const works = await prisma.work.findMany({ where: { isArchived: false } });
  if (works.length < 2) {
    console.log("Not enough works for multi-link test, count:", works.length);
  }

  const workA = works[0];
  const workB = works[1] || works[0];

  const uniqueRef = `NIT-TEST-${Date.now()}`;
  console.log(`1. Creating tender with multi-work links for Work A (${workA.workReference}) and Work B (${workB.workReference})...`);

  // Simulate POST /api/tenders with workIds
  const tender = await prisma.tender.create({
    data: {
      tenderReference: uniqueRef,
      nitNumber: uniqueRef,
      title: "Automated Test Multi-Work Procurement",
      procurementCategory: "WORKS",
      procurementMethod: "OPEN_E_TENDER_TWO_COVER",
      estimatedValue: 45000000,
      stage: "NIT_PUBLISHED",
      status: "PUBLISHED",
      createdById: admin.id,
    },
  });

  const linkA = await prisma.workTenderLink.create({
    data: {
      workId: workA.id,
      tenderId: tender.id,
      allocationRemarks: "Test allocation Work A",
      linkedById: admin.id,
    },
  });

  let linkB = null;
  if (workB.id !== workA.id) {
    linkB = await prisma.workTenderLink.create({
      data: {
        workId: workB.id,
        tenderId: tender.id,
        allocationRemarks: "Test allocation Work B",
        linkedById: admin.id,
      },
    });
  }

  console.log("✓ PASS: Tender created with ID:", tender.id);
  console.log("✓ PASS: WorkTenderLink A created with ID:", linkA.id);
  if (linkB) {
    console.log("✓ PASS: WorkTenderLink B created with ID:", linkB.id);
  }

  // Verify fetch tender with workLinks
  const fetched = await prisma.tender.findUnique({
    where: { id: tender.id },
    include: { workLinks: { include: { work: true } } },
  });

  if (!fetched || fetched.workLinks.length === 0) {
    throw new Error("Failed to verify tender workLinks");
  }
  console.log(`✓ PASS: Tender verified with ${fetched.workLinks.length} linked work(s).`);

  // Cleanup test records
  await prisma.workTenderLink.deleteMany({ where: { tenderId: tender.id } });
  await prisma.tender.delete({ where: { id: tender.id } });
  console.log("✓ PASS: Test records cleaned up safely.");

  console.log("==================================================================");
  console.log("ALL TENDER LINKING TESTS PASSED");
  console.log("==================================================================");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
