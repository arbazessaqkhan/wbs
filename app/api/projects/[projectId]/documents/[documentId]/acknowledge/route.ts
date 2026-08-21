import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; documentId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "CONTRACTOR") {
      return NextResponse.json(
        { error: "Only Contractors can acknowledge receipt of documents." },
        { status: 403 }
      );
    }

    const { documentId } = await params;

    // Ensure SQLite columns exist
    try {
      await db.$executeRawUnsafe(
        `ALTER TABLE "Document" ADD COLUMN "contractorAcknowledged" INTEGER NOT NULL DEFAULT 0`
      );
    } catch (_) {}
    try {
      await db.$executeRawUnsafe(
        `ALTER TABLE "Document" ADD COLUMN "contractorAcknowledgedAt" DATETIME`
      );
    } catch (_) {}

    await db.$executeRawUnsafe(
      `UPDATE "Document" SET "contractorAcknowledged" = 1, "contractorAcknowledgedAt" = ? WHERE "id" = ?`,
      new Date().toISOString(),
      documentId
    );

    return NextResponse.json({
      success: true,
      message: "Document receipt acknowledged successfully.",
    });
  } catch (error: any) {
    console.error("Document acknowledge error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to acknowledge document" },
      { status: 500 }
    );
  }
}
