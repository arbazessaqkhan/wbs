import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessTender, canUserManageTender, filterTenderForUser, createTenderAuditEvent, isValidTenderStageTransition } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// GET /api/tenders/[tenderId] - Retrieve full Tender Details with access scoping
export async function GET(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { tenderId } = await params;
    const hasAccess = await canUserAccessTender(user, tenderId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied to this Tender" }, { status: 403 });
    }

    const tender = await db.tender.findUnique({
      where: { id: tenderId },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true, designation: true },
        },
        workLinks: {
          include: {
            work: {
              select: {
                id: true,
                workReference: true,
                title: true,
                status: true,
                workType: true,
                approvedEstimate: true,
                owningUnit: { select: { id: true, name: true, code: true } },
              },
            },
            linkedBy: {
              select: { id: true, name: true },
            },
          },
        },
        projects: {
          where: { isArchived: false },
          include: {
            company: { select: { id: true, name: true, code: true } },
            assignedUsers: {
              include: { user: { select: { id: true, name: true, role: true } } },
            },
          },
        },
        corrigenda: {
          orderBy: { corrigendumNumber: "asc" },
          include: {
            issuedBy: { select: { id: true, name: true } },
          },
        },
        clarifications: {
          orderBy: { queryNumber: "asc" },
          include: {
            answeredBy: { select: { id: true, name: true } },
          },
        },
        bidders: {
          orderBy: [
            { evaluatedRank: "asc" },
            { financialBidAmount: "asc" },
            { submissionDate: "asc" },
          ],
        },
        committeeProceedings: {
          orderBy: { meetingDate: "asc" },
          include: {
            approvedBy: { select: { id: true, name: true, designation: true } },
            recordedBy: { select: { id: true, name: true } },
          },
        },
        documents: {
          orderBy: { createdAt: "desc" },
          include: {
            uploadedBy: { select: { id: true, name: true } },
            verifiedBy: { select: { id: true, name: true } },
          },
        },
        auditEvents: {
          orderBy: { timestamp: "desc" },
          take: 50,
        },
      },
    });

    if (!tender) {
      return NextResponse.json({ error: "Tender record not found" }, { status: 404 });
    }

    // Filter confidential records for contractors
    const filtered = filterTenderForUser(tender, user);

    return NextResponse.json(filtered);
  } catch (err: any) {
    console.error("GET /api/tenders/[tenderId] error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch tender" }, { status: 500 });
  }
}

// PATCH /api/tenders/[tenderId] - Update tender metadata, dates or status
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to update Tender" }, { status: 403 });
    }

    const { tenderId } = await params;
    const existing = await db.tender.findUnique({ where: { id: tenderId } });
    if (!existing) {
      return NextResponse.json({ error: "Tender not found" }, { status: 404 });
    }

    const body = await req.json();
    const updateData: any = {};

    if (body.title !== undefined) updateData.title = body.title.trim();
    if (body.description !== undefined) updateData.description = body.description?.trim() || null;
    if (body.status !== undefined) updateData.status = body.status;
    if (body.stage !== undefined) {
      if (!isValidTenderStageTransition(existing.stage || "DRAFT", body.stage)) {
        return NextResponse.json(
          { error: `Invalid stage transition from "${existing.stage || "DRAFT"}" to "${body.stage}"` },
          { status: 400 }
        );
      }
      updateData.stage = body.stage;
    }
    if (body.procurementCategory !== undefined) updateData.procurementCategory = body.procurementCategory;
    if (body.procurementMethod !== undefined) updateData.procurementMethod = body.procurementMethod;
    if (body.currency !== undefined) updateData.currency = body.currency;
    if (body.estimatedValue !== undefined) updateData.estimatedValue = body.estimatedValue ? parseFloat(body.estimatedValue) : null;
    if (body.publicationDate !== undefined) updateData.publicationDate = body.publicationDate ? new Date(body.publicationDate) : null;
    if (body.bidSubmissionStartDate !== undefined) updateData.bidSubmissionStartDate = body.bidSubmissionStartDate ? new Date(body.bidSubmissionStartDate) : null;
    if (body.bidSubmissionEndDate !== undefined) updateData.bidSubmissionEndDate = body.bidSubmissionEndDate ? new Date(body.bidSubmissionEndDate) : null;
    if (body.bidOpeningDate !== undefined) updateData.bidOpeningDate = body.bidOpeningDate ? new Date(body.bidOpeningDate) : null;
    if (body.preBidMeetingDate !== undefined) updateData.preBidMeetingDate = body.preBidMeetingDate ? new Date(body.preBidMeetingDate) : null;
    if (body.preBidMeetingVenue !== undefined) updateData.preBidMeetingVenue = body.preBidMeetingVenue?.trim() || null;
    if (body.techBidOpeningDate !== undefined) updateData.techBidOpeningDate = body.techBidOpeningDate ? new Date(body.techBidOpeningDate) : null;
    if (body.finBidOpeningDate !== undefined) updateData.finBidOpeningDate = body.finBidOpeningDate ? new Date(body.finBidOpeningDate) : null;
    if (body.remarks !== undefined) updateData.remarks = body.remarks?.trim() || null;

    const updated = await db.tender.update({
      where: { id: tenderId },
      data: updateData,
    });

    await createTenderAuditEvent({
      tenderId,
      eventType: "TENDER_UPDATED",
      user,
      summary: `Tender details updated: stage=${updated.stage}, status=${updated.status}`,
      details: updateData,
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("PATCH /api/tenders/[tenderId] error:", err);
    return NextResponse.json({ error: err.message || "Failed to update tender" }, { status: 500 });
  }
}

