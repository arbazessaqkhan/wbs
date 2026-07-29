import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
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
        milestones: true,
        documents: true,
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
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { projectId, phaseId } = await params;
    const body = await req.json();

    const phase = await db.phase.findUnique({ where: { id: phaseId } });
    if (!phase) {
      return NextResponse.json({ error: "Phase not found" }, { status: 404 });
    }

    // Gate enforcement check if starting execution
    if (body.status === "IN_PROGRESS" || body.actualStart) {
      const priorPhases = await db.phase.findMany({
        where: {
          projectId,
          sequenceOrder: { lt: phase.sequenceOrder },
        },
      });

      const gateCheck = canStartPhaseExecution(
        phase.title,
        priorPhases.map((p) => ({
          title: p.title,
          status: p.status as any,
          isGatePhase: p.isGatePhase,
          gateApproved: p.gateApproved,
        }))
      );

      if (!gateCheck.allowed) {
        return NextResponse.json({ error: gateCheck.reason }, { status: 403 });
      }
    }

    const updateData: any = {};
    if (body.status) updateData.status = body.status;
    if (body.actualStart) updateData.actualStart = new Date(body.actualStart);
    if (body.actualEnd) updateData.actualEnd = new Date(body.actualEnd);
    if (body.remarks !== undefined) updateData.remarks = body.remarks;
    if (body.gateApproved !== undefined) updateData.gateApproved = body.gateApproved;

    const updatedPhase = await db.phase.update({
      where: { id: phaseId },
      data: updateData,
    });

    return NextResponse.json(updatedPhase);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update phase" }, { status: 500 });
  }
}
