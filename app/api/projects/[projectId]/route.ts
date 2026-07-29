import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";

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
        pertNodes: true,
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

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "editProject");
    if (forbidden) return forbidden;
    const { projectId } = await params;
    const body = await req.json();

    const updated = await db.project.update({
      where: { id: projectId },
      data: body,
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update project" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "deleteProject");
    if (forbidden) return forbidden;

    const { projectId } = await params;

    // Delete cascading items in transaction
    await db.$transaction([
      db.pertNode.deleteMany({ where: { projectId } }),
      db.payment.deleteMany({ where: { projectId } }),
      db.document.deleteMany({ where: { projectId } }),
      db.communication.deleteMany({ where: { projectId } }),
      db.milestone.deleteMany({ where: { phase: { projectId } } }),
      db.delayAnalytics.deleteMany({ where: { phase: { projectId } } }),
      db.phase.deleteMany({ where: { projectId } }),
      db.project.delete({ where: { id: projectId } }),
    ]);

    return NextResponse.json({ message: "Project and all associated data deleted successfully" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete project" }, { status: 500 });
  }
}
