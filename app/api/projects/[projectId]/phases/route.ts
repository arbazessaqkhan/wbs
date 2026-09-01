import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";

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

    // Determine sequence order & shift existing phases if inserting at specific position
    const existingPhases = await db.phase.findMany({
      where: { projectId },
      orderBy: { sequenceOrder: "asc" },
    });

    const maxSeq = existingPhases.reduce((max, p) => Math.max(max, p.sequenceOrder), 0);

    let targetSeq: number;
    if (!body.sequenceOrder || isNaN(Number(body.sequenceOrder)) || Number(body.sequenceOrder) > maxSeq) {
      targetSeq = maxSeq + 1;
    } else {
      targetSeq = Number(body.sequenceOrder);
      const toShift = existingPhases.filter((p) => p.sequenceOrder >= targetSeq);
      for (const p of toShift) {
        await db.phase.update({
          where: { id: p.id },
          data: { sequenceOrder: p.sequenceOrder + 1 },
        });
      }
    }

    const plannedStart = body.plannedStart ? new Date(body.plannedStart) : null;
    const plannedEnd = body.plannedEnd ? new Date(body.plannedEnd) : null;

    const phaseData: any = {
      projectId,
      title: body.title,
      type: body.type || "CUSTOM",
      sequenceOrder: targetSeq,
      plannedStart,
      plannedEnd,
      isGatePhase: Boolean(body.isGatePhase),
      phaseValue: body.phaseValue !== undefined && body.phaseValue !== null && body.phaseValue !== "" ? parseFloat(body.phaseValue) : null,
      remarks: body.remarks || null,
      nextResponsibleRole: body.nextResponsibleRole || "CONTRACTOR",
      customLdPercentage: body.customLdPercentage !== undefined && body.customLdPercentage !== null && body.customLdPercentage !== "" ? parseFloat(body.customLdPercentage) : null,
      ldCalculationBasis: body.ldCalculationBasis || "TOTAL_CONTRACT_VALUE",
    };

    if (body.pathOverride && body.pathOverride !== "AUTO") {
      phaseData.pathOverride = body.pathOverride;
    }

    const phase = await db.phase.create({
      data: phaseData,
    });

    // Recalculate CPM PERT network
    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) { }

    // Notifications: phase created
    try {
      const projTitle = (await db.project.findUnique({ where: { id: projectId }, select: { title: true } }))?.title || projectId;
      if (user.role === "CONTRACTOR") {
        await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
          title: "\ud83d� New Phase Added — Review Required",
          message: `Contractor added Phase #${phase.sequenceOrder}: '${phase.title}' to project '${projTitle}'. Please review the WBS schedule.`,
          projectId,
        }, user.id);
      } else {
        await notifyByRoles(["CONTRACTOR"], {
          title: "\ud83d� Phase Added to Your Project",
          message: `JKSPDC has added Phase #${phase.sequenceOrder}: '${phase.title}' to project '${projTitle}'. Please review.`,
          projectId,
        }, user.id);
        await notifyByRoles(["ADMIN"], {
          title: "\ud83d� Phase Created",
          message: `Phase #${phase.sequenceOrder}: '${phase.title}' added to '${projTitle}' by ${user.name || user.role}.`,
          projectId,
        }, user.id);
      }
    } catch (_) {}

    return NextResponse.json(phase, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create phase" }, { status: 500 });
  }
}
