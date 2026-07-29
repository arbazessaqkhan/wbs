import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const milestones = await db.milestone.findMany({
      where: { phase: { projectId } },
      include: {
        phase: true,
        payments: true,
      },
      orderBy: { plannedDate: "asc" },
    });

    return NextResponse.json(milestones);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch milestones" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "createMilestone");
    if (forbidden) return forbidden;
    const body = await req.json();
    const { phaseId, title, description, plannedDate, isGateMilestone, isTriggerForPayment } = body;

    const milestone = await db.milestone.create({
      data: {
        phaseId,
        title,
        description,
        plannedDate: new Date(plannedDate),
        isGateMilestone: Boolean(isGateMilestone),
        isTriggerForPayment: Boolean(isTriggerForPayment),
      },
    });

    return NextResponse.json(milestone, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create milestone" }, { status: 500 });
  }
}
