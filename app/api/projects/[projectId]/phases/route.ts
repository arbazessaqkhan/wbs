import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireProjectAccess } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const { user, forbidden } = await requireProjectAccess(req, projectId);
    if (forbidden) return forbidden;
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
    const { projectId } = await params;
    const { user, forbidden } = await requireProjectAccess(req, projectId, "canAdd");
    if (forbidden) return forbidden;

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: {
        baselineLocked: true,
        status: true,
        contractValue: true,
        assignedUsers: {
          select: { userId: true, role: true },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN" || user.role === "MANAGEMENT";
    const hasAssignedUsers = (project.assignedUsers?.length || 0) > 0;
    const isAssignedNodal = user.role === "NODAL_OFFICER" && project.assignedUsers?.some(
      (au) => au.userId === user.id && (au.role === "NODAL_OFFICER" || au.role.includes("NODAL"))
    );

    // Only Admin or the assigned Nodal Officer of this project can create phases
    if (!isAdmin && !(isAssignedNodal || (!hasAssignedUsers && user.role === "NODAL_OFFICER"))) {
      return NextResponse.json(
        { error: "Access denied. Only the assigned Nodal Officer for this project or System Admin can create phases." },
        { status: 403 }
      );
    }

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

    // Budget Cap Enforcement: Sum of all phase valuations cannot exceed project contract value
    const inputPhaseValue = body.phaseValue !== undefined && body.phaseValue !== null && body.phaseValue !== "" ? parseFloat(body.phaseValue) : null;
    if (inputPhaseValue !== null && !isNaN(inputPhaseValue)) {
      if (inputPhaseValue < 0) {
        return NextResponse.json({ error: "Phase valuation cannot be negative." }, { status: 400 });
      }

      const contractVal = project?.contractValue ?? 0;
      if (contractVal > 0 && inputPhaseValue > 0) {
        const currentPhases = await db.phase.findMany({
          where: { projectId },
          select: { phaseValue: true },
        });
        const currentAllocated = currentPhases.reduce((sum, p) => sum + (p.phaseValue || 0), 0);
        const remainingBudget = Math.max(0, contractVal - currentAllocated);

        if (currentAllocated + inputPhaseValue > contractVal) {
          return NextResponse.json(
            {
              error: `Phase valuation of ₹${inputPhaseValue.toLocaleString("en-IN")} exceeds the total project contract value of ₹${contractVal.toLocaleString("en-IN")}. Available unallocated budget is ₹${remainingBudget.toLocaleString("en-IN")}.`,
            },
            { status: 400 }
          );
        }
      }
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

    const creatorName = user.name || user.email || user.role;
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
      designBy: creatorName,
      nextResponsibleRole: body.nextResponsibleRole || user.role || "CONTRACTOR",
      customLdPercentage: body.customLdPercentage !== undefined && body.customLdPercentage !== null && body.customLdPercentage !== "" ? parseFloat(body.customLdPercentage) : null,
      ldCalculationBasis: body.ldCalculationBasis || "TOTAL_CONTRACT_VALUE",
      createdById: user.id,
      createdByName: creatorName,
      createdByRole: user.role,
      updatedById: user.id,
      updatedByName: creatorName,
      updatedByRole: user.role,
    };

    if (body.pathOverride && body.pathOverride !== "AUTO") {
      phaseData.pathOverride = body.pathOverride;
    } else {
      phaseData.pathOverride = body.isGatePhase ? "CRITICAL" : "NON_CRITICAL";
    }

    const phase = await db.phase.create({
      data: phaseData,
    });

    // Log action to project Communication / Audit trail
    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: "ALL",
          subject: `WBS Phase Created: ${phase.title}`,
          message: `${creatorName} (${user.role.replace(/_/g, " ")}) created WBS Phase #${phase.sequenceOrder}: '${phase.title}'.`,
        },
      });
    } catch (_) {}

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
