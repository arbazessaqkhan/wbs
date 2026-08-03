import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const documents = await db.document.findMany({
      where: { projectId },
      include: {
        uploadedBy: { select: { name: true, role: true, email: true } },
        approvedBy: { select: { name: true, role: true } },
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

    const allowedRoles = ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"];
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: "Only Contractor, Nodal Officer, or Admin can upload documents." },
        { status: 403 }
      );
    }

    const { projectId } = await params;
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

    return NextResponse.json(document, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to upload document" }, { status: 500 });
  }
}
