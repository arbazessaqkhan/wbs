import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireProjectAccess } from "@/lib/session";
import { reconcileProjectMeasurementsToBills } from "@/lib/bill-reconciliation";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/payments/reconciliation - Retrieve real-time measurement-to-bill reconciliation
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const { user, forbidden } = await requireProjectAccess(req, projectId);
    if (forbidden) return forbidden;

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, code: true, title: true, contractValue: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const reconciliation = await reconcileProjectMeasurementsToBills(projectId);

    return NextResponse.json({
      project,
      reconciliation,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("GET payment reconciliation error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to calculate measurement reconciliation" },
      { status: 500 }
    );
  }
}

