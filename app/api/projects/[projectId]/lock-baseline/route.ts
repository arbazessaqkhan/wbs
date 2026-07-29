import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { ProjectStatus, Role } from "@prisma/client";
import { calculatePertNetwork } from "@/lib/pert";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { projectId } = await params;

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
      const start = new Date(phase.plannedStart).getTime();
      const end = new Date(phase.plannedEnd).getTime();
      const durationDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
      const predecessors = idx > 0 ? [project.phases[idx - 1].id] : [];
      return {
        id: phase.id,
        name: phase.title,
        durationDays,
        predecessorIds: predecessors,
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
