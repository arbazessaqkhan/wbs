import { db } from "../lib/db";

async function main() {
  const pCount = await db.project.count();
  const wCount = await db.work.count();
  const bgCount = await db.bankGuarantee.count();
  const payCount = await db.payment.count();
  const scopeCount = await db.contractScopeItem.count();
  const mbCount = await db.measurementBookEntry.count();
  console.log("Current DB Status:", { pCount, wCount, bgCount, payCount, scopeCount, mbCount });
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect?.());
