import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canStartPhaseExecution } from "@/lib/state-machine";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; phaseId: string }> }
) {
  try {
    const { phaseId } = await params;
    const phase = await db.phase.findUnique({
      where: { id: phaseId },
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

    if (!phase) {
      return NextResponse.json({ error: "Phase not found" }, { status: 404 });
    }

    return NextResponse.json(phase);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch phase" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; phaseId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { projectId, phaseId } = await params;
    const body = await req.json();

    const phase = await db.phase.findUnique({ where: { id: phaseId } });
    if (!phase) {
      return NextResponse.json({ error: "Phase not found" }, { status: 404 });
    }

    // Gate enforcement check if starting execution (IN_PROGRESS, COMPLETED, or setting actualStart)
    if (body.status === "IN_PROGRESS" || body.status === "COMPLETED" || body.actualStart) {
      const immediatePredecessor = await db.phase.findFirst({
        where: {
          projectId,
          sequenceOrder: phase.sequenceOrder - 1,
        },
      });

      const gateCheck = canStartPhaseExecution(
        phase.title,
        immediatePredecessor
          ? {
            title: immediatePredecessor.title,
            status: immediatePredecessor.status,
            isGatePhase: immediatePredecessor.isGatePhase,
            gateApproved: immediatePredecessor.gateApproved,
          }
          : null
      );

      if (!gateCheck.allowed) {
        return NextResponse.json({ error: gateCheck.reason }, { status: 403 });
      }
    }

    const updateData: any = {};
    if (body.title !== undefined) updateData.title = body.title;
    if (body.status !== undefined) updateData.status = body.status;
    if (body.nextResponsibleRole !== undefined) updateData.nextResponsibleRole = body.nextResponsibleRole;

    const parseDateOrNull = (val: any) => {
      if (!val) return null;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    };

    if (body.plannedStart !== undefined) updateData.plannedStart = parseDateOrNull(body.plannedStart);
    if (body.plannedEnd !== undefined) updateData.plannedEnd = parseDateOrNull(body.plannedEnd);

    if (body.actualStart !== undefined) updateData.actualStart = parseDateOrNull(body.actualStart);
    if (body.actualEnd !== undefined) updateData.actualEnd = parseDateOrNull(body.actualEnd);

    // REQUIREMENT 4: 3-Party Independent Proposed Timelines
    if (body.contractorStart !== undefined) updateData.contractorStart = parseDateOrNull(body.contractorStart);
    if (body.contractorEnd !== undefined) updateData.contractorEnd = parseDateOrNull(body.contractorEnd);

    if (body.nodalStart !== undefined) updateData.nodalStart = parseDateOrNull(body.nodalStart);
    if (body.nodalEnd !== undefined) updateData.nodalEnd = parseDateOrNull(body.nodalEnd);

    if (body.adminStart !== undefined) updateData.adminStart = parseDateOrNull(body.adminStart);
    if (body.adminEnd !== undefined) updateData.adminEnd = parseDateOrNull(body.adminEnd);

    if (body.remarks !== undefined) updateData.remarks = body.remarks;
    if (body.gateApproved !== undefined) updateData.gateApproved = Boolean(body.gateApproved);
    if (body.isGatePhase !== undefined) updateData.isGatePhase = Boolean(body.isGatePhase);
    if (body.pathOverride !== undefined) updateData.pathOverride = body.pathOverride;

    const updatedPhase = await db.phase.update({
      where: { id: phaseId },
      data: updateData,
    });

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) { }

    return NextResponse.json(updatedPhase);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update phase" }, { status: 500 });
  }
}

// REQUIREMENT 3: Removing any phase entirely can ONLY be done by Contractor, Nodal Officer, or Admin!
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; phaseId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const allowedRoles = ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"];
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: "Access denied. Only Contractor, Nodal Officer, or Admin can delete phases." },
        { status: 403 }
      );
    }

    const { projectId, phaseId } = await params;

    // Check phase exists
    const phase = await db.phase.findUnique({ where: { id: phaseId } });
    if (!phase) {
      return NextResponse.json({ error: "Phase not found" }, { status: 404 });
    }

    // Delete related PertNode records first (they use onDelete: SetNull but explicit cleanup is safer)
    await db.pertNode.deleteMany({ where: { phaseId } });

    // Delete the phase (milestones and documents cascade automatically)
    await db.phase.delete({
      where: { id: phaseId },
    });

    // Recalculate CPM PERT network
    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (cpmErr) {
      console.error("CPM recalculation error after delete:", cpmErr);
    }

    return NextResponse.json({ message: "Phase removed successfully" });
  } catch (error: any) {
    console.error("Delete phase error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete phase" }, { status: 500 });
  }
}

