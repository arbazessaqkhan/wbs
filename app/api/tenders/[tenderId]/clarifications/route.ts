import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessTender, canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// GET /api/tenders/[tenderId]/clarifications - List clarifications
export async function GET(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { tenderId } = await params;
    const hasAccess = await canUserAccessTender(user, tenderId);
    if (!hasAccess) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const clarifications = await db.tenderClarification.findMany({
      where: { tenderId },
      orderBy: { queryNumber: "asc" },
      include: {
        answeredBy: { select: { id: true, name: true, designation: true } },
      },
    });

    return NextResponse.json(clarifications);
  } catch (err: any) {
    console.error("GET clarifications error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch clarifications" }, { status: 500 });
  }
}

// POST /api/tenders/[tenderId]/clarifications - Record a bidder query / clarification
export async function POST(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to record clarifications" }, { status: 403 });
    }

    const { tenderId } = await params;
    const tender = await db.tender.findUnique({ where: { id: tenderId } });
    if (!tender) return NextResponse.json({ error: "Tender not found" }, { status: 404 });

    const body = await req.json();
    const { queryText, raisedBy, sourceChannel = "PRE_BID_MEETING", receivedDate, response, clarificationDate } = body;

    if (!queryText || !queryText.trim()) {
      return NextResponse.json({ error: "Query text is required" }, { status: 400 });
    }

    if (!raisedBy || !raisedBy.trim()) {
      return NextResponse.json({ error: "Submitting party / bidder name is required" }, { status: 400 });
    }

    const result = await db.$transaction(async (tx) => {
      const latest = await tx.tenderClarification.findFirst({
        where: { tenderId },
        orderBy: { queryNumber: "desc" },
        select: { queryNumber: true },
      });

      const nextQueryNumber = (latest?.queryNumber || 0) + 1;

      const clarification = await tx.tenderClarification.create({
        data: {
          tenderId,
          queryNumber: nextQueryNumber,
          queryText: queryText.trim(),
          raisedBy: raisedBy.trim(),
          sourceChannel,
          receivedDate: receivedDate ? new Date(receivedDate) : new Date(),
          response: response?.trim() || null,
          clarificationDate: clarificationDate ? new Date(clarificationDate) : (response ? new Date() : null),
          answeredById: response ? user.id : null,
        },
      });

      await tx.tenderAuditEvent.create({
        data: {
          tenderId,
          eventType: "PRE_BID_CLARIFICATION_RECORDED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          summary: `Clarification Query #${nextQueryNumber} recorded from "${raisedBy.trim()}"`,
          details: JSON.stringify({
            queryNumber: nextQueryNumber,
            sourceChannel,
            hasResponse: Boolean(response),
          }),
        },
      });

      return clarification;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    console.error("POST clarification error:", err);
    return NextResponse.json({ error: err.message || "Failed to record clarification" }, { status: 500 });
  }
}

