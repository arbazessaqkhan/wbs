import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireProjectAccess } from "@/lib/session";
import { computeFinalBillReconciliation } from "@/lib/bill-workflow";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const { user, forbidden } = await requireProjectAccess(req, projectId);
    if (forbidden) return forbidden;

    const report = await computeFinalBillReconciliation(projectId, db);
    return NextResponse.json(report);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to compute final bill reconciliation" },
      { status: 500 }
    );
  }
}

