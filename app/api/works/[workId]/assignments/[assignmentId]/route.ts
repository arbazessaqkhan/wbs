import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork, createWorkAuditEvent } from "@/lib/work-rbac";

export const dynamic = "force-dynamic";

// PATCH /api/works/[workId]/assignments/[assignmentId] - Update assignment role or responsibility
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ workId: string; assignmentId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { workId, assignmentId } = await params;
    const hasAccess = await canUserAccessWork(user, workId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const isAuthorized = user.role === "ADMIN" || user.role === "NODAL_OFFICER";
    if (!isAuthorized) {
      return NextResponse.json({ error: "Unauthorized to update assignments" }, { status: 403 });
    }

    const assignment = await db.workAssignment.findUnique({
      where: { id: assignmentId },
      include: { user: { select: { id: true, name: true } } },
    });

    if (!assignment || assignment.workId !== workId) {
      return NextResponse.json({ error: "Assignment not found on this Work" }, { status: 404 });
    }

    if (!assignment.isActive) {
      return NextResponse.json({ error: "Cannot modify an inactive or ended assignment" }, { status: 400 });
    }

    const body = await req.json();
    const { assignmentRole, isPrimary, remarks } = body;

    const updated = await db.$transaction(async (tx) => {
      // If setting as primary, demote any other active primary assignment on this work
      if (isPrimary && !assignment.isPrimary) {
        await tx.workAssignment.updateMany({
          where: { workId, isPrimary: true, isActive: true },
          data: { isPrimary: false },
        });
      }

      const res = await tx.workAssignment.update({
        where: { id: assignmentId },
        data: {
          assignmentRole: assignmentRole || assignment.assignmentRole,
          isPrimary: isPrimary !== undefined ? Boolean(isPrimary) : assignment.isPrimary,
          remarks: remarks !== undefined ? remarks : assignment.remarks,
        },
      });

      await tx.workAuditEvent.create({
        data: {
          workId,
          eventType: "ASSIGNMENT_UPDATED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          relatedRecordType: "User",
          relatedRecordId: assignment.userId,
          summary: `Updated assignment for ${assignment.user.name} to ${assignmentRole || assignment.assignmentRole}${isPrimary ? " (Primary)" : ""}`,
          details: JSON.stringify({ assignmentRole, isPrimary, remarks }),
        },
      });

      return res;
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("PATCH assignment error:", err);
    return NextResponse.json({ error: err.message || "Failed to update assignment" }, { status: 500 });
  }
}

