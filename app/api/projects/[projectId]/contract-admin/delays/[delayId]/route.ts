import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; delayId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, delayId } = await params;
    const delayEvent = await db.contractDelayEvent.findUnique({
      where: { id: delayId },
      include: { project: true, milestone: true },
    });

    if (!delayEvent || delayEvent.projectId !== projectId) {
      return NextResponse.json({ error: "Delay event not found" }, { status: 404 });
    }

    if (!canUserAccessPackage(user, delayEvent.project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    return NextResponse.json(delayEvent);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch delay event" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; delayId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, delayId } = await params;
    const delayEvent = await db.contractDelayEvent.findUnique({
      where: { id: delayId },
      include: { project: true },
    });

    if (!delayEvent || delayEvent.projectId !== projectId) {
      return NextResponse.json({ error: "Delay event not found" }, { status: 404 });
    }

    if (!canUserAccessPackage(user, delayEvent.project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();

    // Contractors cannot review or assess delay events
    if (user.role === "CONTRACTOR" && (body.status === "ASSESSED" || body.reviewingOfficerRemarks)) {
      return NextResponse.json({ error: "Contractors cannot assess or officially review delay events." }, { status: 403 });
    }

    const updated = await db.contractDelayEvent.update({
      where: { id: delayId },
      data: {
        status: body.status || delayEvent.status,
        eventEndDate: body.eventEndDate ? new Date(body.eventEndDate) : delayEvent.eventEndDate,
        potentialImpactDays: body.potentialImpactDays !== undefined ? parseInt(body.potentialImpactDays, 10) : delayEvent.potentialImpactDays,
        responsibleParty: body.responsibleParty !== undefined ? body.responsibleParty : delayEvent.responsibleParty,
        reviewingOfficerId: user.id,
        reviewingOfficerName: user.name || "Officer",
        reviewingOfficerRemarks: body.reviewingOfficerRemarks !== undefined ? body.reviewingOfficerRemarks : delayEvent.reviewingOfficerRemarks,
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update delay event" }, { status: 500 });
  }
}

