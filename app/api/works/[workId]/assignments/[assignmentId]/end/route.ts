import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork, createWorkAuditEvent } from "@/lib/work-rbac";

export const dynamic = "force-dynamic";

// POST /api/works/[workId]/assignments/[assignmentId]/end - End an assignment without deleting history
export async function POST(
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
      return NextResponse.json({ error: "Unauthorized to end assignment" }, { status: 403 });
    }

    const existingAssignment = await db.workAssignment.findUnique({
      where: { id: assignmentId },
      include: { user: { select: { id: true, name: true } } },
    });

    if (!existingAssignment || existingAssignment.workId !== workId) {
      return NextResponse.json({ error: "Assignment not found on this Work" }, { status: 404 });
    }

    if (!existingAssignment.isActive) {
      return NextResponse.json({ error: "Assignment is already ended" }, { status: 400 });
    }

    const updatedAssignment = await db.$transaction(async (tx) => {
      const updated = await tx.workAssignment.update({
        where: { id: assignmentId },
        data: {
          isActive: false,
          isPrimary: false,
          endedAt: new Date(),
          endedById: user.id,
        },
      });

      await tx.workAuditEvent.create({
        data: {
          workId,
          eventType: "ASSIGNMENT_ENDED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          relatedRecordType: "User",
          relatedRecordId: existingAssignment.userId,
          summary: `Ended assignment for ${existingAssignment.user.name} (${existingAssignment.assignmentRole})`,
        },
      });

      return updated;
    });

    return NextResponse.json(updatedAssignment);
  } catch (err: any) {
    console.error("POST end assignment error:", err);
    return NextResponse.json({ error: err.message || "Failed to end assignment" }, { status: 500 });
  }
}

