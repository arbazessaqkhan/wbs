import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork, createWorkAuditEvent } from "@/lib/work-rbac";

export const dynamic = "force-dynamic";

// POST /api/works/[workId]/archive - Move Work to Archive & Recovery Vault
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workId: string }> }
) {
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

    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Access denied: Only System Administrators can archive Work records." },
        { status: 403 }
      );
    }

    const work = await db.work.findUnique({
      where: { id: workId },
      include: {
        projects: {
          where: { isArchived: false },
          select: { id: true, code: true, title: true, contractValue: true },
        },
        _count: {
          select: { projects: true, tenderLinks: true, assignments: true },
        },
      },
    });

    if (!work) {
      return NextResponse.json({ error: "Work record not found" }, { status: 404 });
    }

    if (work.isArchived) {
      return NextResponse.json({ error: "Work is already archived." }, { status: 400 });
    }

    // Safety check: Cannot archive an active work that has ongoing operational packages under active execution
    const activePackages = work.projects.filter(
      (p) => (p.contractValue || 0) > 1000 && !/test/i.test(p.title)
    );

    if (work.status === "ACTIVE" && activePackages.length > 0) {
      return NextResponse.json(
        {
          error: `Cannot archive active Work: ${activePackages.length} operational contract package(s) are actively linked. Move the work to ON_HOLD, CLOSED, or CANCELLED status before archiving.`,
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const reason = body.reason?.trim() || "Archived by Administrator";

    const updated = await db.$transaction(async (tx) => {
      const res = await tx.work.update({
        where: { id: workId },
        data: {
          isArchived: true,
          archivedAt: new Date(),
        },
      });

      await tx.workAuditEvent.create({
        data: {
          workId,
          eventType: "WORK_ARCHIVED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "Administrator",
          summary: `Work record moved to Archive Vault by ${user.name}`,
          details: JSON.stringify({ reason }),
        },
      });

      return res;
    });

    return NextResponse.json({
      message: `Work '${work.title}' moved to Archive Vault successfully.`,
      work: updated,
    });
  } catch (err: any) {
    console.error("POST /api/works/[workId]/archive error:", err);
    return NextResponse.json({ error: err.message || "Failed to archive Work" }, { status: 500 });
  }
}

