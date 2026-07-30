import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { ProjectStatus, PhaseStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "lockBaseline");
    if (forbidden) return forbidden;

    const { projectId } = await params;
    const body = await req.json();
    const { agreed, feedback } = body;

    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        phases: {
          orderBy: { sequenceOrder: "asc" },
          include: { milestones: true },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (agreed) {
      // Lock baseline and calculate PERT / CPM network
      const updatedProject = await db.project.update({
        where: { id: projectId },
        data: {
          wbsStatus: "AGREED_AND_LOCKED",
          wbsFeedback: feedback || "WBS approved by Nodal Officer",
          baselineLocked: true,
          baselineLockedAt: new Date(),
          status: ProjectStatus.BASELINE_LOCKED,
        },
      });

      // Update all phases to APPROVED
      await db.phase.updateMany({
        where: { projectId },
        data: {
          status: PhaseStatus.APPROVED,
          gateApproved: true,
        },
      });

      // Delete existing pert nodes and regenerate
      await db.pertNode.deleteMany({ where: { projectId } });

      let currentDay = 0;
      const totalPhases = project.phases.length;

      // Forward Pass
      const pertData: Array<{
        phaseId: string;
        activityName: string;
        durationDays: number;
        earliestStart: number;
        earliestFinish: number;
        latestStart?: number;
        latestFinish?: number;
        predecessors: string;
      }> = project.phases.map((phase, idx) => {
        const start = new Date(phase.plannedStart).getTime();
        const end = new Date(phase.plannedEnd).getTime();
        const durationDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));

        const es = currentDay;
        const ef = es + durationDays;
        currentDay = ef;

        const predecessors = idx > 0 ? JSON.stringify([project.phases[idx - 1].id]) : "[]";

        return {
          phaseId: phase.id,
          activityName: phase.title,
          durationDays,
          earliestStart: es,
          earliestFinish: ef,
          predecessors,
        };
      });

      // Backward Pass
      const projectDuration = currentDay;
      const nodesToCreate = [];

      for (let i = totalPhases - 1; i >= 0; i--) {
        const node = pertData[i];
        const lf = i === totalPhases - 1 ? projectDuration : pertData[i + 1].latestStart!;
        const ls = lf - node.durationDays;
        node.latestFinish = lf;
        node.latestStart = ls;

        const slack = ls - node.earliestStart;
        const isCritical = slack === 0;

        nodesToCreate.push({
          projectId,
          phaseId: node.phaseId,
          activityName: node.activityName,
          durationDays: node.durationDays,
          earliestStart: node.earliestStart,
          earliestFinish: node.earliestFinish,
          latestStart: ls,
          latestFinish: lf,
          slack,
          isCritical,
          predecessors: node.predecessors,
        });
      }

      await db.pertNode.createMany({
        data: nodesToCreate,
      });

      // Send notification
      await db.notification.create({
        data: {
          userId: user.id,
          projectId,
          title: "Baseline Agreed & Locked",
          message: `Nodal Officer has agreed to the WBS schedule and locked the project baseline for ${project.title}.`,
        },
      });

      return NextResponse.json({
        message: "WBS agreed and baseline locked successfully",
        project: updatedProject,
      });
    } else {
      // Disagree / Request Revision
      const updatedProject = await db.project.update({
        where: { id: projectId },
        data: {
          wbsStatus: "REVISION_REQUESTED",
          wbsFeedback: feedback || "Revisions required for WBS timeline",
          baselineLocked: false,
        },
      });

      await db.phase.updateMany({
        where: { projectId },
        data: {
          status: PhaseStatus.PENDING_REVISION,
        },
      });

      await db.notification.create({
        data: {
          userId: user.id,
          projectId,
          title: "WBS Revision Requested",
          message: `Nodal Officer requested revisions for ${project.title}: ${feedback || "Please review schedule."}`,
        },
      });

      return NextResponse.json({
        message: "WBS revision request sent to contractor",
        project: updatedProject,
      });
    }
  } catch (error: any) {
    console.error("WBS Agree API Error:", error);
    return NextResponse.json({ error: error.message || "Failed to process WBS review" }, { status: 500 });
  }
}
