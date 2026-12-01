import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const defects = await db.postCompletionDefect.findMany({
      where: { projectId },
      include: { warrantyObligation: { select: { id: true, title: true, obligationType: true } } },
      orderBy: { detectedDate: "desc" },
    });

    const now = new Date();
    const enriched = defects.map((d) => ({
      ...d,
      isOverdue: d.status !== "CLOSED" && new Date(d.rectificationDeadline) < now,
    }));

    return NextResponse.json(enriched);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch defects" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();

    if (!body.warrantyObligationId || !body.title || !body.description || !body.rectificationDeadline) {
      return NextResponse.json(
        { error: "Missing required fields: warrantyObligationId, title, description, rectificationDeadline" },
        { status: 400 }
      );
    }

    const count = await db.postCompletionDefect.count({ where: { projectId } });
    const defectRef = body.defectRef || `DEF-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const defect = await db.postCompletionDefect.create({
      data: {
        warrantyObligationId: body.warrantyObligationId,
        projectId,
        workId: project.workId,
        defectRef,
        title: body.title.trim(),
        description: body.description.trim(),
        locationOrAsset: body.locationOrAsset || null,
        severity: body.severity || "MAJOR",
        detectedDate: body.detectedDate ? new Date(body.detectedDate) : new Date(),
        detectedBy: user.name || "Inspecting Officer",
        noticeReference: body.noticeReference || `NOT-${Date.now()}`,
        noticeIssuedDate: body.noticeIssuedDate ? new Date(body.noticeIssuedDate) : new Date(),
        contractorNotifiedDate: new Date(),
        rectificationDeadline: new Date(body.rectificationDeadline),
        status: "NOTICE_ISSUED",
        supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
      },
    });

    return NextResponse.json(defect, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to notify defect" }, { status: 400 });
  }
}

