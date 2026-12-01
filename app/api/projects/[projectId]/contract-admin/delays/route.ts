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
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied to project delay events" }, { status: 403 });
    }

    const delays = await db.contractDelayEvent.findMany({
      where: { projectId },
      include: { milestone: { select: { id: true, title: true } } },
      orderBy: { eventStartDate: "desc" },
    });

    return NextResponse.json(delays);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch delay events" }, { status: 500 });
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
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied to record delay events" }, { status: 403 });
    }

    const body = await req.json();

    if (!body.title || !body.description || !body.eventStartDate || !body.causeCategory || !body.delayClassification) {
      return NextResponse.json({ error: "Missing required delay event fields" }, { status: 400 });
    }

    // Generate unique delay reference
    const count = await db.contractDelayEvent.count({ where: { projectId } });
    const delayRef = body.delayRef || `DLY-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const delayEvent = await db.contractDelayEvent.create({
      data: {
        projectId,
        workId: project.workId,
        milestoneId: body.milestoneId || null,
        delayRef,
        title: body.title.trim(),
        description: body.description.trim(),
        eventStartDate: new Date(body.eventStartDate),
        eventEndDate: body.eventEndDate ? new Date(body.eventEndDate) : null,
        causeCategory: body.causeCategory,
        delayClassification: body.delayClassification,
        responsibleParty: body.responsibleParty ? body.responsibleParty.trim() : null,
        potentialImpactDays: parseInt(body.potentialImpactDays || 0, 10),
        noticeReference: body.noticeReference ? body.noticeReference.trim() : null,
        correspondenceRef: body.correspondenceRef ? body.correspondenceRef.trim() : null,
        supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
        status: body.status || "RECORDED",
        createdById: user.id,
        createdByName: user.name || "User",
      },
    });

    return NextResponse.json(delayEvent, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create delay event" }, { status: 500 });
  }
}

