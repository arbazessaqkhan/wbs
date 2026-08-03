import { NextRequest } from "next/server";
import { PATCH } from "../app/api/documents/[documentId]/route";

async function testLock() {
  // Let's create a simulated request
  // We'll pass cookies in the header
  const req = new NextRequest("http://localhost:3000/api/documents/cmsct0q3g000zgovrmn77oks2", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "Cookie": "demo_role=NODAL_OFFICER; demo_name=Er. Ramesh Kumar (Nodal Officer)"
    },
    body: JSON.stringify({ action: "lock" }),
  });

  const params = Promise.resolve({ documentId: "cmsct0q3g000zgovrmn77oks2" });
  
  console.log("Simulating lock request...");
  const res = await PATCH(req, { params });
  const status = res.status;
  const body = await res.json();
  console.log("Response:", { status, body });
}

testLock().catch(console.error);
