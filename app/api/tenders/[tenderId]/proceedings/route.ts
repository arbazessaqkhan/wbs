import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessTender, canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// GET /api/tenders/[tenderId]/proceedings - List committee proceedings (RESTRICTED for Contractors)
export async function GET(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { tenderId } = await params;
    const hasAccess = await canUserAccessTender(user, tenderId);
    if (!hasAccess) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    if (user.role === "CONTRACTOR") {
      return NextResponse.json([]); // Strict contractor isolation
    }

    const proceedings = await db.tenderCommitteeProceeding.findMany({
      where: { tenderId },
      orderBy: { meetingDate: "asc" },
      include: {
        approvedBy: { select: { id: true, name: true, designation: true } },
        recordedBy: { select: { id: true, name: true, designation: true } },
      },
    });

    return NextResponse.json(proceedings);
  } catch (err: any) {
    console.error("GET proceedings error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch proceedings" }, { status: 500 });
  }
}

// POST /api/tenders/[tenderId]/proceedings - Record committee meeting & recommendations
export async function POST(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to record committee proceedings" }, { status: 403 });
    }

    const { tenderId } = await params;
    const tender = await db.tender.findUnique({ where: { id: tenderId } });
    if (!tender) return NextResponse.json({ error: "Tender not found" }, { status: 404 });

    const body = await req.json();
    const {
      meetingType = "TECHNICAL_EVALUATION",
      meetingDate,
      proceedingsSummary,
      recommendations,
      approverDesignation,
      isApproved = false,
      documentUrl,
    } = body;

    if (!proceedingsSummary || !proceedingsSummary.trim()) {
      return NextResponse.json({ error: "Proceedings summary is required" }, { status: 400 });
    }

    const proceeding = await db.tenderCommitteeProceeding.create({
      data: {
        tenderId,
        meetingType,
        meetingDate: meetingDate ? new Date(meetingDate) : new Date(),
        proceedingsSummary: proceedingsSummary.trim(),
        recommendations: recommendations?.trim() || null,
        approverDesignation: approverDesignation?.trim() || null,
        isApproved: Boolean(isApproved),
        approvedAt: isApproved ? new Date() : null,
        approvedById: isApproved ? user.id : null,
        recordedById: user.id,
        documentUrl: documentUrl?.trim() || null,
      },
    });

    await createTenderAuditEvent({
      tenderId,
      eventType: "COMMITTEE_RECORDED",
      user,
      summary: `Committee proceeding recorded: ${meetingType} (${isApproved ? "Approved" : "Under Consideration"})`,
      details: { meetingType, isApproved, approverDesignation },
    });

    return NextResponse.json(proceeding, { status: 201 });
  } catch (err: any) {
    console.error("POST proceeding error:", err);
    return NextResponse.json({ error: err.message || "Failed to record proceeding" }, { status: 500 });
  }
}

