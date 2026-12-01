const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const pCount = await prisma.project.count();
  const wCount = await prisma.work.count();
  const bgCount = await prisma.bankGuarantee.count();
  const payCount = await prisma.payment.count();
  const scopeCount = await prisma.contractScopeItem.count();
  const mbCount = await prisma.measurementBookEntry.count();
  console.log("Current DB Status:", { pCount, wCount, bgCount, payCount, scopeCount, mbCount });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

