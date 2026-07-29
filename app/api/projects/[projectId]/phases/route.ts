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
    const phases = await db.phase.findMany({
      where: { projectId },
      orderBy: { sequenceOrder: "asc" },
      include: {
        milestones: true,
        documents: true,
        delayAnalytics: true,
      },
    });

    return NextResponse.json(phases);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch phases" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "createPhase");
    if (forbidden) return forbidden;
    const { projectId } = await params;
    const body = await req.json();

    const phase = await db.phase.create({
      data: {
        projectId,
        title: body.title,
        type: body.type,
        sequenceOrder: body.sequenceOrder || 1,
        plannedStart: new Date(body.plannedStart),
        plannedEnd: new Date(body.plannedEnd),
        isGatePhase: Boolean(body.isGatePhase),
        designBy: body.designBy || "CONTRACTOR",
      },
    });

    return NextResponse.json(phase, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create phase" }, { status: 500 });
  }
}
