import { db } from "../lib/db";

async function main() {
  const res = await db.document.updateMany({
    where: { hiddenForContractor: true },
    data: { hiddenForContractor: false },
  });
  console.log("Updated documents count:", res.count);
}

main().catch(console.error).finally(() => process.exit(0));
