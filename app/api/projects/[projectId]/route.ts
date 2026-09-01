import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    const { projectId } = await params;

    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        phases: {
          orderBy: { sequenceOrder: "asc" },
          include: {
            milestones: {
              orderBy: { plannedDate: "asc" },
            },
            documents: true,
            delayAnalytics: true,
          },
        },
        payments: {
          include: {
            milestone: true,
          },
        },
        bankGuarantees: {
          orderBy: { expiryDate: "asc" },
        },
        documents: {
          orderBy: { createdAt: "desc" },
          include: {
            uploadedBy: {
              select: { name: true, role: true },
            },
          },
        },
        communications: {
          orderBy: { createdAt: "desc" },
          include: {
            sender: {
              select: { name: true, role: true },
            },
          },
        },
        pertNodes: {
          orderBy: { earliestStart: "asc" },
        },
        delayAnalytics: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json(project);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch project detail" }, { status: 500 });
  }
}

// PUT /api/projects/[projectId] - Update project metadata or Archive/Restore
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const body = await req.json();

    // Check action type for RBAC
    if (body.action === "archive") {
      const { user, forbidden } = await requireRole(req, "archiveProject");
      if (forbidden) return forbidden;

      const archived = await db.project.update({
        where: { id: projectId },
        data: {
          isArchived: true,
          archivedAt: new Date(),
          status: "ARCHIVED",
        },
      });
      // Notifications: project archived
      try {
        await notifyByRoles(["NODAL_OFFICER", "MANAGEMENT"], {
          title: "\ud83d\udcc2 Project Archived",
          message: `Project '${archived.title}' has been archived by ${user?.name || "Admin"}.`,
          projectId,
        }, user?.id);
        await notifyByRoles(["CONTRACTOR"], {
          title: "\u26a0\ufe0f Your Project Has Been Archived",
          message: `Project '${archived.title}' has been archived. Contact JKSPDC for further details.`,
          projectId,
        }, user?.id);
      } catch (_) {}
      return NextResponse.json(archived);
    }

    if (body.action === "restore") {
      const { user, forbidden } = await requireRole(req, "restoreProject");
      if (forbidden) return forbidden;

      const restored = await db.project.update({
        where: { id: projectId },
        data: {
          isArchived: false,
          archivedAt: null,
          status: "AWARD",
        },
      });
      // Notifications: project restored
      try {
        await notifyByRoles(["NODAL_OFFICER", "MANAGEMENT"], {
          title: "\u2705 Project Restored",
          message: `Project '${restored.title}' has been restored and is active again.`,
          projectId,
        }, user?.id);
        await notifyByRoles(["CONTRACTOR"], {
          title: "\u2705 Your Project Has Been Restored",
          message: `Project '${restored.title}' has been reactivated. Work can resume as per schedule.`,
          projectId,
        }, user?.id);
      } catch (_) {}
      return NextResponse.json(restored);
    }

    // Standard edit
    const { user, forbidden } = await requireRole(req, "editProject");
    if (forbidden) return forbidden;

    const updated = await db.project.update({
      where: { id: projectId },
      data: body,
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update project" }, { status: 500 });
  }
}

// DELETE /api/projects/[projectId] - Hard permanent delete (Admin only)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "deleteProject");
    if (forbidden) return forbidden;

    const { projectId } = await params;

    // Fetch phase IDs to perform explicit cascading cleanup
    const phases = await db.phase.findMany({
      where: { projectId },
      select: { id: true },
    });
    const phaseIds = phases.map((p) => p.id);

    // Delete all related data in transaction
    await db.$transaction([
      db.pertNode.deleteMany({ where: { projectId } }),
      db.notification.deleteMany({ where: { projectId } }),
      db.projectUser.deleteMany({ where: { projectId } }),
      db.payment.deleteMany({ where: { projectId } }),
      db.document.deleteMany({ where: { projectId } }),
      db.communication.deleteMany({ where: { projectId } }),
      db.delayAnalytics.deleteMany({
        where: {
          OR: [
            { phaseId: { in: phaseIds } },
            { milestone: { phaseId: { in: phaseIds } } },
          ],
        },
      }),
      db.milestone.deleteMany({ where: { phaseId: { in: phaseIds } } }),
      db.phase.deleteMany({ where: { projectId } }),
      db.project.delete({ where: { id: projectId } }),
    ]);

    return NextResponse.json({ message: "Project permanently deleted from system." });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete project" }, { status: 500 });
  }
}
