import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; phaseId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "createMilestone");
    if (forbidden) return forbidden;

    const { projectId, phaseId } = await params;
    const body = await req.json();
    const { title, description, plannedDate, isGateMilestone, isTriggerForPayment } = body;

    if (!title) {
      return NextResponse.json({ error: "Sub-stage title is required" }, { status: 400 });
    }

    const milestone = await db.milestone.create({
      data: {
        phaseId,
        title: title.trim(),
        description: description?.trim() || null,
        plannedDate: plannedDate ? new Date(plannedDate) : new Date(),
        isGateMilestone: Boolean(isGateMilestone),
        isTriggerForPayment: Boolean(isTriggerForPayment),
      },
    });

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    return NextResponse.json(milestone, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create sub-stage step" }, { status: 500 });
  }
}
