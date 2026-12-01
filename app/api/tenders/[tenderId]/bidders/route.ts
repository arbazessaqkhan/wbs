import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessTender, canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// GET /api/tenders/[tenderId]/bidders - List bidders (RESTRICTED: Contractors receive empty list)
export async function GET(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { tenderId } = await params;
    const hasAccess = await canUserAccessTender(user, tenderId);
    if (!hasAccess) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    // Contractors must not see internal bidder evaluations, scores, competitor bids or ranks
    if (user.role === "CONTRACTOR") {
      return NextResponse.json([]);
    }

    const bidders = await db.tenderBidder.findMany({
      where: { tenderId },
      orderBy: [
        { evaluatedRank: "asc" },
        { financialBidAmount: "asc" },
        { submissionDate: "asc" },
      ],
    });

    return NextResponse.json(bidders);
  } catch (err: any) {
    console.error("GET bidders error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch bidders" }, { status: 500 });
  }
}

// POST /api/tenders/[tenderId]/bidders - Add or update bidder evaluation (Technical / Financial)
export async function POST(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to record bidder evaluations" }, { status: 403 });
    }

    const { tenderId } = await params;
    const tender = await db.tender.findUnique({ where: { id: tenderId } });
    if (!tender) return NextResponse.json({ error: "Tender not found" }, { status: 404 });

    const body = await req.json();
    const {
      bidderId, // If updating existing bidder
      bidderName,
      leadPartner,
      consortiumDetails,
      submissionDate,
      isTechnicalResponsive,
      technicalScore,
      technicalEvaluationRemarks,
      financialBidAmount,
      evaluatedRank,
      financialEvaluationRemarks,
      awardStatus = "PENDING",
    } = body;

    let bidder;
    if (bidderId) {
      bidder = await db.tenderBidder.update({
        where: { id: bidderId },
        data: {
          isTechnicalResponsive: isTechnicalResponsive !== undefined ? Boolean(isTechnicalResponsive) : undefined,
          technicalScore: technicalScore !== undefined ? (technicalScore ? parseFloat(technicalScore) : null) : undefined,
          technicalEvaluationRemarks: technicalEvaluationRemarks?.trim() || undefined,
          financialBidAmount: financialBidAmount !== undefined ? (financialBidAmount ? parseFloat(financialBidAmount) : null) : undefined,
          evaluatedRank: evaluatedRank?.trim() || undefined,
          financialEvaluationRemarks: financialEvaluationRemarks?.trim() || undefined,
          awardStatus,
        },
      });

      await createTenderAuditEvent({
        tenderId,
        eventType: financialBidAmount ? "FIN_EVAL_RECORDED" : "TECH_EVAL_RECORDED",
        user,
        summary: `Bidder evaluation updated for "${bidder.bidderName}": Rank=${bidder.evaluatedRank || "N/A"}, Responsive=${bidder.isTechnicalResponsive}`,
        details: { bidderId, evaluatedRank, financialBidAmount, isTechnicalResponsive },
      });
    } else {
      if (!bidderName || !bidderName.trim()) {
        return NextResponse.json({ error: "Bidder / Firm name is required" }, { status: 400 });
      }

      bidder = await db.tenderBidder.create({
        data: {
          tenderId,
          bidderName: bidderName.trim(),
          leadPartner: leadPartner?.trim() || null,
          consortiumDetails: consortiumDetails?.trim() || null,
          submissionDate: submissionDate ? new Date(submissionDate) : new Date(),
          isTechnicalResponsive: isTechnicalResponsive !== undefined ? Boolean(isTechnicalResponsive) : null,
          technicalScore: technicalScore ? parseFloat(technicalScore) : null,
          technicalEvaluationRemarks: technicalEvaluationRemarks?.trim() || null,
          financialBidAmount: financialBidAmount ? parseFloat(financialBidAmount) : null,
          evaluatedRank: evaluatedRank?.trim() || null,
          financialEvaluationRemarks: financialEvaluationRemarks?.trim() || null,
          awardStatus,
        },
      });

      await createTenderAuditEvent({
        tenderId,
        eventType: "BIDDER_RECORDED",
        user,
        summary: `Bidder recorded: "${bidder.bidderName}" (${leadPartner ? "Lead: " + leadPartner : "Individual"})`,
        details: { bidderId: bidder.id, bidderName: bidder.bidderName },
      });
    }

    return NextResponse.json(bidder, { status: 201 });
  } catch (err: any) {
    console.error("POST bidder error:", err);
    return NextResponse.json({ error: err.message || "Failed to record bidder" }, { status: 500 });
  }
}

