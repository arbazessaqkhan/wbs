import { db } from "../lib/db";

async function main() {
  const users = await db.user.findMany();
  console.log("Users in DB:");
  users.forEach((u) => {
    console.log(`- ID: ${u.id}, Name: ${u.name}, Email: ${u.email}, Role: ${u.role}`);
  });

  const docs = await db.document.findMany({
    take: 10,
  });
  console.log("\nRecent Documents:");
  docs.forEach((d) => {
    console.log(`- ID: ${d.id}, Title: ${d.title}, Category: ${d.category}, UploadedBy: ${d.uploadedById}, Locked: ${d.isLocked}, LockedBy: ${d.lockedById}`);
  });
}

main()
  .catch((e) => console.error(e));
