import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork, isValidWorkStatusTransition, createWorkAuditEvent } from "@/lib/work-rbac";

export const dynamic = "force-dynamic";

// POST /api/works/[workId]/status - Strictly validate and record status transitions
export async function POST(req: NextRequest, { params }: { params: Promise<{ workId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { workId } = await params;
    const hasAccess = await canUserAccessWork(user, workId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Role check: Only ADMIN and assigned NODAL_OFFICER can transition Work status
    const isAuthorized = user.role === "ADMIN" || user.role === "NODAL_OFFICER";
    if (!isAuthorized) {
      return NextResponse.json({ error: "Unauthorized to change Work status" }, { status: 403 });
    }

    const body = await req.json();
    const { targetStatus, reason } = body;

    if (!targetStatus) {
      return NextResponse.json({ error: "Target status is required" }, { status: 400 });
    }

    const currentWork = await db.work.findUnique({
      where: { id: workId },
      select: { id: true, status: true, title: true },
    });

    if (!currentWork) {
      return NextResponse.json({ error: "Work not found" }, { status: 404 });
    }

    const isValid = isValidWorkStatusTransition(currentWork.status, targetStatus);
    if (!isValid) {
      return NextResponse.json(
        {
          error: `Invalid status transition from '${currentWork.status}' to '${targetStatus}'. Transition must follow the Blueprint v1.1 status flow.`,
        },
        { status: 400 }
      );
    }

    // Special validation: transitioning to CANCELLED from ACTIVE or ON_HOLD requires a documented reason
    if (targetStatus === "CANCELLED" && (currentWork.status === "ACTIVE" || currentWork.status === "ON_HOLD")) {
      if (!reason || !reason.trim()) {
        return NextResponse.json(
          { error: "A clear recorded reason is mandatory when cancelling an ACTIVE or ON_HOLD work" },
          { status: 400 }
        );
      }
    }

    const updatedWork = await db.$transaction(async (tx) => {
      const updated = await tx.work.update({
        where: { id: workId },
        data: { status: targetStatus },
      });

      await tx.workAuditEvent.create({
        data: {
          workId,
          eventType: "STATUS_CHANGED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          previousStatus: currentWork.status,
          newStatus: targetStatus,
          summary: `Work status changed from ${currentWork.status} to ${targetStatus}`,
          reason: reason?.trim() || null,
        },
      });

      return updated;
    });

    return NextResponse.json({
      success: true,
      previousStatus: currentWork.status,
      newStatus: targetStatus,
      work: updatedWork,
    });
  } catch (err: any) {
    console.error("POST /api/works/[workId]/status error:", err);
    return NextResponse.json({ error: err.message || "Failed to transition status" }, { status: 500 });
  }
}

