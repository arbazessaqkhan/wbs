import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  canUserSubmitExecutionProgress,
  canUserVerifyExecution,
  SUBMISSION_CHANNELS,
} from "@/lib/execution-rbac";

export const dynamic = "force-dynamic";

// POST /api/projects/[projectId]/execution/milestones/[milestoneId]/progress - Submit progress report
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; milestoneId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, milestoneId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserSubmitExecutionProgress(user, project)) {
      return NextResponse.json({ error: "Unauthorized to submit execution progress" }, { status: 403 });
    }

    const milestone = await db.milestone.findUnique({
      where: { id: milestoneId },
    });
    if (!milestone) return NextResponse.json({ error: "Milestone activity not found" }, { status: 404 });

    const body = await req.json();
    const {
      reportedPercent,
      submissionChannel = "PORTAL",
      evidenceUrl,
      remarks,
      forecastEndDate,
      actualStartDate,
      actualEndDate,
    } = body;

    const rawPercent = reportedPercent !== undefined && reportedPercent !== null ? reportedPercent : (body as any).progressPercent;
    const numReported = parseFloat(rawPercent);
    if (isNaN(numReported) || numReported < 0 || numReported > 100) {
      return NextResponse.json({ error: "Reported progress must be a valid percentage between 0 and 100" }, { status: 400 });
    }

    const channel = SUBMISSION_CHANNELS.includes(submissionChannel) ? submissionChannel : "PORTAL";

    const result = await db.$transaction(async (tx) => {
      // 1. Create immutable progress log entry
      const log = await tx.milestoneProgressLog.create({
        data: {
          milestoneId,
          projectId,
          reportedPercent: numReported,
          reportedById: user.id,
          reportedByName: user.name || user.email || "Officer",
          reportedRole: user.role,
          submissionChannel: channel,
          evidenceUrl: evidenceUrl || null,
          remarks: remarks ? remarks.trim() : null,
          verificationStatus: "PENDING",
        },
      });

      // 2. Update milestone reported progress and verification status (reported != verified!)
      const milestoneUpdate: any = {
        reportedProgressPercent: numReported,
        verificationStatus: "SUBMITTED",
        progressEvidenceUrl: evidenceUrl || milestone.progressEvidenceUrl,
      };

      if (forecastEndDate) milestoneUpdate.forecastEndDate = new Date(forecastEndDate);
      if (actualStartDate && !milestone.actualStartDate) milestoneUpdate.actualStartDate = new Date(actualStartDate);
      if (actualEndDate && numReported === 100) milestoneUpdate.actualEndDate = new Date(actualEndDate);

      if (numReported > 0 && milestone.status === "PENDING") {
        milestoneUpdate.status = "IN_PROGRESS";
      }

      const updatedMilestone = await tx.milestone.update({
        where: { id: milestoneId },
        data: milestoneUpdate,
      });

      return { log, milestone: updatedMilestone };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    console.error("POST milestone progress error:", err);
    return NextResponse.json({ error: err.message || "Failed to submit progress" }, { status: 500 });
  }
}

// PUT /api/projects/[projectId]/execution/milestones/[milestoneId]/progress - Verify / review progress by inspecting officer
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; milestoneId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, milestoneId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    // Strict internal officer check: Contractor cannot verify their own progress!
    if (!canUserVerifyExecution(user, project)) {
      return NextResponse.json(
        { error: "Unauthorized: Only authorized JKSPDC Site Engineers or Nodal Officers can verify execution progress" },
        { status: 403 }
      );
    }

    const milestone = await db.milestone.findUnique({
      where: { id: milestoneId },
    });
    if (!milestone) return NextResponse.json({ error: "Milestone activity not found" }, { status: 404 });

    const body = await req.json();
    const {
      verifiedPercent,
      verificationStatus = "VERIFIED", // VERIFIED, REJECTED, UNDER_REVIEW
      verificationRemarks,
    } = body;

    const numVerified = verifiedPercent !== undefined && verifiedPercent !== null ? parseFloat(verifiedPercent) : (milestone.reportedProgressPercent ?? 0);
    if (isNaN(numVerified) || numVerified < 0 || numVerified > 100) {
      return NextResponse.json({ error: "Verified progress must be between 0 and 100" }, { status: 400 });
    }

    const actor = user.name || user.email || "Officer";

    const result = await db.$transaction(async (tx) => {
      // 1. Update latest pending progress log if one exists
      const latestLog = await tx.milestoneProgressLog.findFirst({
        where: { milestoneId, isVerified: false },
        orderBy: { createdAt: "desc" },
      });

      if (latestLog) {
        await tx.milestoneProgressLog.update({
          where: { id: latestLog.id },
          data: {
            isVerified: true,
            verifiedPercent: numVerified,
            verifiedAt: new Date(),
            verifiedById: user.id,
            verifiedByName: actor,
            verificationRemarks: verificationRemarks ? verificationRemarks.trim() : null,
            verificationStatus: verificationStatus === "REJECTED" ? "REJECTED" : "VERIFIED",
          },
        });
      }

      // 2. Update milestone record
      const milestoneUpdate: any = {
        verifiedProgressPercent: numVerified,
        verificationStatus: verificationStatus,
        verificationRemarks: verificationRemarks ? verificationRemarks.trim() : null,
        verifiedById: user.id,
        verifiedByName: actor,
        verifiedAt: new Date(),
        verifiedBySiteEng: user.role === "SITE_ENGINEER" || user.role === "ADMIN",
        siteEngRemarks: verificationRemarks || milestone.siteEngRemarks,
        siteEngVerifiedAt: new Date(),
      };

      if (numVerified >= 100 && verificationStatus === "VERIFIED") {
        milestoneUpdate.status = "COMPLETED";
        if (!milestone.actualDate) milestoneUpdate.actualDate = new Date();
      }

      const updated = await tx.milestone.update({
        where: { id: milestoneId },
        data: milestoneUpdate,
      });

      return updated;
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("PUT milestone progress verification error:", err);
    return NextResponse.json({ error: err.message || "Failed to verify progress" }, { status: 500 });
  }
}
