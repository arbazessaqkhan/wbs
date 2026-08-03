import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { recalculateProjectCpm } from "@/lib/cpm";

export const dynamic = "force-dynamic";

// POST /api/projects/[projectId]/phases/reorder
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const allowedRoles = ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"];
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: "Access denied. Only Contractor, Nodal Officer, or Admin can reorder phases." },
        { status: 403 }
      );
    }

    const { projectId } = await params;

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { baselineLocked: true, status: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (project.baselineLocked || project.status !== "AWARD") {
      return NextResponse.json(
        { error: "Phase sequence cannot be reordered after Project Baseline is approved & locked." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { phaseOrders } = body; // Array of { phaseId: string, sequenceOrder: number }

    if (!Array.isArray(phaseOrders) || phaseOrders.length === 0) {
      return NextResponse.json({ error: "Invalid phase orders array" }, { status: 400 });
    }

    // Validate that all phaseIds actually exist for this project
    const existingPhases = await db.phase.findMany({
      where: { projectId },
      select: { id: true },
    });
    const existingIds = new Set(existingPhases.map((p) => p.id));

    const validOrders = phaseOrders.filter((item: any) => existingIds.has(item.phaseId));

    if (validOrders.length === 0) {
      return NextResponse.json({ error: "No valid phase IDs found for this project" }, { status: 400 });
    }

    // Update sequence orders in database transaction
    await db.$transaction(
      validOrders.map((item: any) =>
        db.phase.update({
          where: { id: item.phaseId },
          data: { sequenceOrder: item.sequenceOrder },
        })
      )
    );

    // Recalculate CPM network to reflect new sequence order
    try {
      await recalculateProjectCpm(projectId);
    } catch (cpmErr) {
      console.error("CPM recalculation error after reorder:", cpmErr);
      // Don't fail the reorder just because CPM failed
    }

    return NextResponse.json({ message: "Phases reordered successfully" });
  } catch (error: any) {
    console.error("Reorder API error:", error);
    return NextResponse.json({ error: error.message || "Failed to reorder phases" }, { status: 500 });
  }
}
