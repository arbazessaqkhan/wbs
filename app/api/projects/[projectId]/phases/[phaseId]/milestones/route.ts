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

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: {
        baselineLocked: true,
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

    if (!isAdmin && !(isAssignedNodal || (!hasAssignedUsers && user.role === "NODAL_OFFICER"))) {
      return NextResponse.json(
        { error: "Access denied. Only the assigned Nodal Officer for this project or System Admin can create sub-stages." },
        { status: 403 }
      );
    }

    if (project?.baselineLocked) {
      return NextResponse.json(
        { error: "Project baseline is locked. New sub-stages cannot be created unless unlocked by Nodal Officer." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { title, description, plannedDate, isGateMilestone, isTriggerForPayment, amount, weightage } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Sub-stage title is required" }, { status: 400 });
    }

    // Validate against parent Phase valuation and weightage capacity
    const phase = await db.phase.findUnique({
      where: { id: phaseId },
      select: { phaseValue: true, title: true },
    });

    if (!phase) {
      return NextResponse.json({ error: "Parent phase not found" }, { status: 404 });
    }

    const createData: any = {
      phaseId,
      title: title.trim(),
      plannedDate: plannedDate ? new Date(plannedDate) : new Date(),
      isGateMilestone: Boolean(isGateMilestone),
      isTriggerForPayment: Boolean(isTriggerForPayment),
    };

    if (description && description.trim()) {
      createData.description = description.trim();
    }

    if (amount !== undefined && amount !== null && amount !== "") {
      const amtNum = parseFloat(amount);
      if (isNaN(amtNum) || amtNum < 0) {
        return NextResponse.json({ error: "Sub-stage cost must be a non-negative number." }, { status: 400 });
      }

      if (amtNum > 0) {
        const phaseBudget = phase.phaseValue ?? 0;
        if (phaseBudget <= 0) {
          return NextResponse.json(
            {
              error: `Cannot assign cost of ₹${amtNum.toLocaleString("en-IN")} because phase '${phase.title}' has a valuation of ₹0. Please configure the phase valuation budget first.`,
            },
            { status: 400 }
          );
        }

        const existingMilestones = await db.milestone.findMany({
          where: { phaseId },
          select: { amount: true },
        });
        const currentMilestonesTotal = existingMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);
        const remainingPhaseBudget = Math.max(0, phaseBudget - currentMilestonesTotal);

        if (currentMilestonesTotal + amtNum > phaseBudget) {
          return NextResponse.json(
            {
              error: `Sub-stage cost of ₹${amtNum.toLocaleString("en-IN")} exceeds the phase valuation of ₹${phaseBudget.toLocaleString("en-IN")}. Available unallocated budget for this phase is ₹${remainingPhaseBudget.toLocaleString("en-IN")}.`,
            },
            { status: 400 }
          );
        }
      }

      createData.amount = amtNum;
    }

    if (weightage !== undefined && weightage !== null && weightage !== "") {
      const wtNum = parseFloat(weightage);
      if (isNaN(wtNum) || wtNum < 0) {
        return NextResponse.json({ error: "Weightage must be a non-negative number." }, { status: 400 });
      }

      if (wtNum > 0) {
        const existingMilestones = await db.milestone.findMany({
          where: { phaseId },
          select: { weightage: true },
        });
        const currentWtTotal = existingMilestones.reduce((sum, m) => sum + (m.weightage || 0), 0);
        const remainingWeightage = Math.max(0, 100 - currentWtTotal);

        if (currentWtTotal + wtNum > 100) {
          return NextResponse.json(
            {
              error: `Sub-stage weightage of ${wtNum}% exceeds the 100% total limit for this phase. Available weightage: ${remainingWeightage}%.`,
            },
            { status: 400 }
          );
        }
      }

      createData.weightage = wtNum;
    }

    const creatorName = user.name || user.email || user.role;
    createData.createdById = user.id;
    createData.createdByName = creatorName;
    createData.createdByRole = user.role;
    createData.updatedById = user.id;
    createData.updatedByName = creatorName;
    createData.updatedByRole = user.role;

    const milestone = await db.milestone.create({
      data: createData,
    });

    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: "ALL",
          subject: `Sub-Stage Step Added: ${milestone.title}`,
          message: `${creatorName} (${user.role.replace(/_/g, " ")}) added sub-stage step '${milestone.title}' to phase.`,
        },
      });
    } catch (_) {}

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    return NextResponse.json(milestone, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create sub-stage step" }, { status: 500 });
  }
}
