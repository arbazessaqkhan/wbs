import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork, createWorkAuditEvent } from "@/lib/work-rbac";

export const dynamic = "force-dynamic";

// GET /api/works/[workId]/assignments - List all active and historical assignments
export async function GET(req: NextRequest, { params }: { params: Promise<{ workId: string }> }) {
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

    const assignments = await db.workAssignment.findMany({
      where: { workId },
      orderBy: [{ isActive: "desc" }, { isPrimary: "desc" }, { assignedAt: "desc" }],
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            designation: true,
            department: true,
            employeeId: true,
            postings: {
              where: { isCurrent: true },
              include: {
                orgUnit: { select: { id: true, name: true, code: true, type: true } },
              },
            },
          },
        },
        assignedBy: {
          select: { id: true, name: true },
        },
        endedBy: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(assignments);
  } catch (err: any) {
    console.error("GET assignments error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch assignments" }, { status: 500 });
  }
}

// POST /api/works/[workId]/assignments - Add a new assignment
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

    const isAuthorized = user.role === "ADMIN" || user.role === "NODAL_OFFICER";
    if (!isAuthorized) {
      return NextResponse.json({ error: "Unauthorized to manage assignments" }, { status: 403 });
    }

    const body = await req.json();
    const { userId, assignmentRole = "TEAM_MEMBER", isPrimary = false, remarks } = body;

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }

    // Verify user is an internal JKSPDC employee
    const targetUser = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, userType: true, role: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Selected user not found" }, { status: 404 });
    }

    if (targetUser.userType === "EXTERNAL_CONTRACTOR" || targetUser.role === "CONTRACTOR") {
      return NextResponse.json(
        { error: "Contractor accounts cannot be assigned as internal JKSPDC employees on a Work" },
        { status: 400 }
      );
    }

    // Check if user already has an active assignment on this work
    const existingActive = await db.workAssignment.findFirst({
      where: { workId, userId, isActive: true },
    });
    if (existingActive) {
      return NextResponse.json(
        { error: "User already has an active assignment on this Work. End the current assignment before creating a new one." },
        { status: 400 }
      );
    }

    const newAssignment = await db.$transaction(async (tx) => {
      // If marking as primary, demote any existing primary assignment
      if (isPrimary) {
        await tx.workAssignment.updateMany({
          where: { workId, isPrimary: true, isActive: true },
          data: { isPrimary: false },
        });
      }

      const created = await tx.workAssignment.create({
        data: {
          workId,
          userId,
          assignmentRole,
          isPrimary: Boolean(isPrimary),
          isActive: true,
          assignedById: user.id,
          remarks: remarks?.trim() || null,
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, designation: true },
          },
        },
      });

      await tx.workAuditEvent.create({
        data: {
          workId,
          eventType: "ASSIGNMENT_ADDED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          relatedRecordType: "User",
          relatedRecordId: userId,
          summary: `Assigned ${targetUser.name} as ${assignmentRole}${isPrimary ? " (Primary Responsible Officer)" : ""}`,
          details: JSON.stringify({ assignmentRole, isPrimary }),
        },
      });

      return created;
    });

    return NextResponse.json(newAssignment, { status: 201 });
  } catch (err: any) {
    console.error("POST assignment error:", err);
    return NextResponse.json({ error: err.message || "Failed to create assignment" }, { status: 500 });
  }
}

