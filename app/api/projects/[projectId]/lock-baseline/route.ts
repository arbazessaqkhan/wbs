import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { ProjectStatus } from "@prisma/client";
import { calculatePertNetwork } from "@/lib/pert";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "lockBaseline");
    if (forbidden) return forbidden;
    const { projectId } = await params;
    const body = await req.json().catch(() => ({}));
    const action = body.action || "lock";

    if (action === "unlock") {
      // Only System Admin can unlock a locked baseline
      if (user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Access denied. Only System Admin can unlock a project baseline." },
          { status: 403 }
        );
      }

      // Delete all PERT nodes for this project when baseline is unlocked
      await db.pertNode.deleteMany({
        where: { projectId },
      });

      await db.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.AWARD,
          baselineLocked: false,
          baselineLockedAt: null,
          wbsStatus: "REVISION_REQUESTED",
        },
      });

      return NextResponse.json({
        message: "Project baseline unlocked by Admin. WBS modification rights restored.",
        baselineLocked: false,
      });
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        phases: {
          orderBy: { sequenceOrder: "asc" },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Prepare activities for PERT calculation
    const rawActivities = project.phases.map((phase, idx) => {
      const pStartObj = phase.plannedStart ? new Date(phase.plannedStart) : new Date();
      const pEndObj = phase.plannedEnd
        ? new Date(phase.plannedEnd)
        : new Date(pStartObj.getTime() + 30 * 24 * 60 * 60 * 1000);

      const start = pStartObj.getTime();
      const end = pEndObj.getTime();
      const durationDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
      const predecessors = idx > 0 ? [project.phases[idx - 1].id] : [];
      return {
        id: phase.id,
        name: phase.title,
        durationDays,
        predecessorIds: predecessors,
        pathOverride: phase.pathOverride || "AUTO",
      };
    });

    const pertResults = calculatePertNetwork(rawActivities);

    // Transaction to lock baseline and create PERT nodes
    await db.$transaction([
      db.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.BASELINE_LOCKED,
          baselineLocked: true,
          baselineLockedAt: new Date(),
        },
      }),
      db.pertNode.deleteMany({
        where: { projectId },
      }),
      db.pertNode.createMany({
        data: pertResults.map((node) => ({
          projectId,
          phaseId: node.id,
          activityName: node.name,
          durationDays: node.durationDays,
          earliestStart: node.earliestStart,
          earliestFinish: node.earliestFinish,
          latestStart: node.latestStart,
          latestFinish: node.latestFinish,
          slack: node.slack,
          isCritical: node.isCritical,
          pathOverride: node.pathOverride,
          predecessors: JSON.stringify(node.predecessorIds),
        })),
      }),
    ]);

    return NextResponse.json({
      message: "Baseline locked and PERT network generated successfully.",
      pertNodes: pertResults,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to lock baseline" }, { status: 500 });
  }
}
