import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork, filterPackagesForUser, createWorkAuditEvent } from "@/lib/work-rbac";

export const dynamic = "force-dynamic";

// GET /api/works/[workId]/packages - List linked packages with contractor isolation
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

    const projects = await db.project.findMany({
      where: { workId, isArchived: false },
      orderBy: { createdAt: "desc" },
      include: {
        company: { select: { id: true, name: true, code: true } },
        consortiumCompanies: { include: { company: { select: { id: true, name: true, code: true } } } },
        assignedUsers: { select: { userId: true, role: true } },
        _count: { select: { phases: true, documents: true, payments: true } },
      },
    });

    const filtered = filterPackagesForUser(projects, user);
    return NextResponse.json(filtered);
  } catch (err: any) {
    console.error("GET packages error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch packages" }, { status: 500 });
  }
}

// POST /api/works/[workId]/packages - Link an existing unlinked Project or unlink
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
      return NextResponse.json({ error: "Unauthorized to link packages" }, { status: 403 });
    }

    const body = await req.json();
    const { projectId, action = "LINK" } = body;

    if (!projectId) {
      return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, code: true, title: true, workId: true, contractorName: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (action === "LINK" || action === "REASSIGN") {
      const isReassign = Boolean(project.workId && project.workId !== workId);
      if (isReassign && action !== "REASSIGN" && !body.allowReassign) {
        return NextResponse.json(
          { error: `This Project is already linked to another Work (ID: ${project.workId}). Enable re-assignment to transfer.` },
          { status: 400 }
        );
      }

      const updated = await db.$transaction(async (tx) => {
        const p = await tx.project.update({
          where: { id: projectId },
          data: { workId },
        });

        await tx.workAuditEvent.create({
          data: {
            workId,
            eventType: isReassign ? "PACKAGE_REASSIGNED" : "PACKAGE_LINKED",
            actorUserId: user.id,
            actorNameSnapshot: user.name || "User",
            relatedRecordType: "Project",
            relatedRecordId: projectId,
            summary: isReassign
              ? `Reassigned contract package: ${project.code} — ${project.title} (transferred to this Work)`
              : `Linked contract package: ${project.code} — ${project.title} (${project.contractorName})`,
          },
        });

        return p;
      });

      return NextResponse.json({ success: true, project: updated });
    } else if (action === "UNLINK") {
      if (project.workId !== workId) {
        return NextResponse.json({ error: "Project is not linked to this Work" }, { status: 400 });
      }

      const updated = await db.$transaction(async (tx) => {
        const p = await tx.project.update({
          where: { id: projectId },
          data: { workId: null },
        });

        await tx.workAuditEvent.create({
          data: {
            workId,
            eventType: "PACKAGE_UNLINKED",
            actorUserId: user.id,
            actorNameSnapshot: user.name || "User",
            relatedRecordType: "Project",
            relatedRecordId: projectId,
            summary: `Unlinked contract package: ${project.code} — ${project.title}`,
          },
        });

        return p;
      });

      return NextResponse.json({ success: true, project: updated });
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (err: any) {
    console.error("POST link package error:", err);
    return NextResponse.json({ error: err.message || "Failed to process package link" }, { status: 500 });
  }
}

