import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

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
        milestones: {
          orderBy: { plannedDate: "asc" },
        },
        documents: {
          include: {
            uploadedBy: { select: { id: true, name: true, role: true } },
          },
        },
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
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    // REQUIREMENT 3: Creating a phase can ONLY be done by Contractor, Nodal Officer, or Admin!
    const allowedRoles = ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"];
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: "Access denied. Only Contractor, Nodal Officer, or Admin can create phases." },
        { status: 403 }
      );
    }

    const { projectId } = await params;

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { baselineLocked: true, status: true },
    });

    if (project?.baselineLocked || project?.status !== "AWARD") {
      return NextResponse.json(
        { error: "Cannot add new phases after Project Baseline is approved & locked." },
        { status: 400 }
      );
    }

    const body = await req.json();

    if (!body.title) {
      return NextResponse.json({ error: "Phase title is required" }, { status: 400 });
    }

    // Determine sequence order
    const existingPhases = await db.phase.findMany({
      where: { projectId },
      orderBy: { sequenceOrder: "desc" },
      take: 1,
    });

    const nextSeq = body.sequenceOrder || (existingPhases.length > 0 ? existingPhases[0].sequenceOrder + 1 : 1);

    const plannedStart = body.plannedStart ? new Date(body.plannedStart) : new Date();
    const plannedEnd = body.plannedEnd
      ? new Date(body.plannedEnd)
      : new Date(plannedStart.getTime() + 30 * 24 * 60 * 60 * 1000);

    const phase = await db.phase.create({
      data: {
        projectId,
        title: body.title,
        type: body.type || "CUSTOM",
        sequenceOrder: nextSeq,
        plannedStart,
        plannedEnd,
        isGatePhase: Boolean(body.isGatePhase),
        pathOverride: body.pathOverride || "AUTO",
        designBy: body.designBy || "CONTRACTOR",
        nextResponsibleRole: "CONTRACTOR",
      },
    });

    // Recalculate CPM PERT network
    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) { }

    return NextResponse.json(phase, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create phase" }, { status: 500 });
  }
}
