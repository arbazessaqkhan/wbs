import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    const { projectId } = await params;

    const isAdminOrManagement =
      !user ||
      user.role === "ADMIN" ||
      user.role === "MANAGEMENT" ||
      user.role.toUpperCase().includes("ADMIN");

    if (!isAdminOrManagement && user) {
      const assignment = await db.projectUser.findFirst({
        where: { projectId, userId: user.id },
      });
      const project = await db.project.findUnique({
        where: { id: projectId },
        select: { companyId: true, contractorEmail: true },
      });
      const isCompany = user.companyId && project?.companyId === user.companyId;
      const isEmail =
        project?.contractorEmail &&
        user.email &&
        project.contractorEmail.toLowerCase() === user.email.toLowerCase();

      if (!assignment && !isCompany && !isEmail) {
        return NextResponse.json(
          { error: "Access denied. You are not assigned to this project." },
          { status: 403 }
        );
      }
    }

    const documents = await db.document.findMany({
      where: { projectId },
      include: {
        uploadedBy: { select: { id: true, name: true, role: true, email: true } },
        approvedBy: { select: { id: true, name: true, role: true, email: true } },
      },
      orderBy: [{ title: "asc" }, { version: "desc" }],
    });

    return NextResponse.json(documents);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch documents" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { projectId } = await params;

    // Verify user assignment to project
    const isAdminOrManagement =
      user.role === "ADMIN" ||
      user.role === "MANAGEMENT" ||
      user.role.toUpperCase().includes("ADMIN");

    if (!isAdminOrManagement) {
      const assignment = await db.projectUser.findFirst({
        where: { projectId, userId: user.id },
      });
      const project = await db.project.findUnique({
        where: { id: projectId },
        select: { companyId: true, contractorEmail: true },
      });
      const isCompany = user.companyId && project?.companyId === user.companyId;
      const isEmail =
        project?.contractorEmail &&
        user.email &&
        project.contractorEmail.toLowerCase() === user.email.toLowerCase();

      if (!assignment && !isCompany && !isEmail) {
        return NextResponse.json(
          { error: "Access denied. You are not assigned to this project." },
          { status: 403 }
        );
      }
    }
    const body = await req.json();
    const { title, category, fileUrl, phaseId, milestoneId } = body;

    // Check existing version count for version control
    const existingVersions = await db.document.findMany({
      where: { projectId, title },
      orderBy: { version: "desc" },
    });

    const nextVersion = existingVersions.length > 0 ? existingVersions[0].version + 1 : 1;

    // Mark previous versions as non-latest
    if (existingVersions.length > 0) {
      await db.document.updateMany({
        where: { projectId, title },
        data: { isLatest: false },
      });
    }

    const document = await db.document.create({
      data: {
        projectId,
        phaseId: phaseId || null,
        milestoneId: milestoneId || null,
        title,
        category: category || "General",
        fileUrl,
        version: nextVersion,
        isLatest: true,
        status: "SUBMITTED",
        uploadedById: user?.id || "system",
      },
    });

    // Communication audit record: document uploaded
    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: user.role === "CONTRACTOR" ? "NODAL_OFFICER" : "CONTRACTOR",
          subject: `[Document Upload] '${document.title}' (v${document.version}.0)`,
          message: `Document '${document.title}' (Category: ${document.category}, Version: v${document.version}.0) was uploaded by ${user.name || user.role} (${user.role}).`,
        },
      });
    } catch (_) {}

    // Notifications: document uploaded
    try {
      const projTitle = (await db.project.findUnique({ where: { id: projectId }, select: { title: true } }))?.title || projectId;
      if (user.role === "CONTRACTOR") {
        await notifyByRoles(["NODAL_OFFICER"], {
          title: "\ud83d\udcc4 New Document Submitted — Review Required",
          message: `Contractor submitted document '${document.title}' (Category: ${document.category}) for project '${projTitle}'. Please review and approve.`,
          projectId,
        }, user.id);
        await notifyByRoles(["ADMIN"], {
          title: "\ud83d\udcc4 Document Uploaded",
          message: `Document '${document.title}' uploaded by Contractor on '${projTitle}'.`,
          projectId,
        }, user.id);
      } else {
        await notifyByRoles(["CONTRACTOR"], {
          title: "\ud83d\udcc4 JKSPDC Uploaded a Document",
          message: `JKSPDC has uploaded document '${document.title}' (Category: ${document.category}) for your project '${projTitle}'. Please review and acknowledge.`,
          projectId,
        }, user.id);
        await notifyByRoles(["ADMIN"], {
          title: "\ud83d\udcc4 Document Uploaded",
          message: `Document '${document.title}' uploaded by ${user.name || user.role} on '${projTitle}'.`,
          projectId,
        }, user.id);
      }
    } catch (_) {}

    return NextResponse.json(document, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to upload document" }, { status: 500 });
  }
}
