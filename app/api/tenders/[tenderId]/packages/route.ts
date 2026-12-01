import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// POST /api/tenders/[tenderId]/packages - Link an awarded Project/package to this originating Tender
export async function POST(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to link packages to Tender" }, { status: 403 });
    }

    const { tenderId } = await params;
    const body = await req.json();
    const { projectId } = body;

    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    const project = await db.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return NextResponse.json({ error: "Project record not found" }, { status: 404 });
    }

    const updated = await db.project.update({
      where: { id: projectId },
      data: { tenderId },
    });

    await createTenderAuditEvent({
      tenderId,
      eventType: "PACKAGE_LINKED",
      user,
      summary: `Awarded Package linked: ${project.code} (${project.title})`,
      details: { projectId, projectCode: project.code, contractValue: project.contractValue },
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("POST link package error:", err);
    return NextResponse.json({ error: err.message || "Failed to link package" }, { status: 500 });
  }
}

