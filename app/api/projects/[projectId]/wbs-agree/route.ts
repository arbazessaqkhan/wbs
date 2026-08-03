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

      // Recalculate CPM / PERT network dynamically from real Phases & Milestones in DB
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);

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
