import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserApproveTender, canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

export interface PackageAwardItem {
  projectId: string;
  bidderId?: string;
  bidderName?: string;
  companyId?: string;
  contractValue: number;
  loaNumber?: string;
  loaDate?: string;
}

// POST /api/tenders/[tenderId]/award - Record procurement outcome and contract award with package reconciliation
export async function POST(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { tenderId } = await params;
    const tender = await db.tender.findUnique({
      where: { id: tenderId },
      include: { bidders: true, projects: true },
    });
    if (!tender) return NextResponse.json({ error: "Tender not found" }, { status: 404 });

    const body = await req.json();
    const {
      winningBidderId,
      winningBidderName,
      awardedValue,
      awardedDate,
      approverDesignation,
      loaReference,
      awardedProjectIds = [],
      packageAwards = [], // Array of PackageAwardItem for multi-lot / multi-package reconciliation
    } = body;

    // Strict validation: Award cannot be finalised without a recorded authorised award decision
    if (!approverDesignation || !approverDesignation.trim()) {
      return NextResponse.json(
        { error: "Authorized award decision requires a recorded approving authority designation (e.g. 'Managing Director' or 'Chief Engineer / Committee Chair')" },
        { status: 400 }
      );
    }

    // Check authority: explicit server-side award permission (a user-supplied approver designation alone must not authorize an award)
    const hasAuthority = canUserApproveTender(user, approverDesignation.trim());
    if (!hasAuthority) {
      return NextResponse.json(
        { error: "Unauthorized: Award finalisation requires explicit administrative or management award approval authority" },
        { status: 403 }
      );
    }

    const awardDateVal = awardedDate ? new Date(awardedDate) : new Date();

    const result = await db.$transaction(async (tx) => {
      const awardedBidderIds = new Set<string>();
      const winningNamesList: string[] = [];

      // 1. Process structured multi-package awards if provided
      let packageSum = 0;
      if (Array.isArray(packageAwards) && packageAwards.length > 0) {
        for (const item of packageAwards as PackageAwardItem[]) {
          const val = typeof item.contractValue === "number" ? item.contractValue : parseFloat(item.contractValue) || 0;
          packageSum += val;

          let resolvedBidder = item.bidderName;
          if (item.bidderId) {
            awardedBidderIds.add(item.bidderId);
            const b = await tx.tenderBidder.findUnique({ where: { id: item.bidderId } });
            if (b) resolvedBidder = b.bidderName;
          }
          if (resolvedBidder && !winningNamesList.includes(resolvedBidder)) {
            winningNamesList.push(resolvedBidder);
          }

          // Update Project package with exact awarded bidder/company and value
          const projectUpdate: any = {
            tenderId,
            contractValue: val,
            contractorName: resolvedBidder || winningBidderName || "Awarded Contractor",
            status: "IN_PROGRESS",
          };
          if (item.companyId) projectUpdate.companyId = item.companyId;
          if (item.loaNumber || loaReference) projectUpdate.loaNumber = (item.loaNumber || loaReference).trim();
          if (item.loaDate || awardedDate) projectUpdate.loaDate = (item.loaDate ? new Date(item.loaDate) : awardDateVal).toISOString();

          await tx.project.update({
            where: { id: item.projectId },
            data: projectUpdate,
          });
        }
      } else {
        // Single award flow
        if (winningBidderId) {
          awardedBidderIds.add(winningBidderId);
          const b = await tx.tenderBidder.findUnique({ where: { id: winningBidderId } });
          if (b && !winningNamesList.includes(b.bidderName)) winningNamesList.push(b.bidderName);
        } else if (winningBidderName) {
          winningNamesList.push(winningBidderName.trim());
        }

        // Link any awarded packages
        if (Array.isArray(awardedProjectIds) && awardedProjectIds.length > 0) {
          await tx.project.updateMany({
            where: { id: { in: awardedProjectIds } },
            data: {
              tenderId,
              contractorName: winningNamesList.join(", ") || "Awarded Contractor",
              status: "IN_PROGRESS",
            },
          });
        }
      }

      // 2. Update Bidder award statuses accurately
      if (awardedBidderIds.size > 0) {
        await tx.tenderBidder.updateMany({
          where: { id: { in: Array.from(awardedBidderIds) } },
          data: { awardStatus: "AWARDED" },
        });
        await tx.tenderBidder.updateMany({
          where: { tenderId, id: { notIn: Array.from(awardedBidderIds) } },
          data: { awardStatus: "REJECTED" },
        });
      }

      // 3. Reconcile tender-level awarded value
      // If packageAwards provided, tender awardedValue reconciles with packageSum
      const reconciledAwardedValue = awardedValue
        ? parseFloat(awardedValue)
        : (packageSum > 0 ? packageSum : null);

      const finalWinnerStr = winningNamesList.length > 0 ? winningNamesList.join("; ") : (winningBidderName?.trim() || null);

      // 4. Update Tender Record
      const updatedTender = await tx.tender.update({
        where: { id: tenderId },
        data: {
          status: "AWARDED",
          stage: "AWARDED",
          winningBidderName: finalWinnerStr,
          awardedValue: reconciledAwardedValue,
          awardedDate: awardDateVal,
        },
      });

      // 5. Record Authorised Award Decision in Committee Proceedings
      await tx.tenderCommitteeProceeding.create({
        data: {
          tenderId,
          meetingType: "AWARD_RECOMMENDATION",
          meetingDate: awardDateVal,
          proceedingsSummary: `Contract award decision formally recorded and finalised by ${approverDesignation.trim()}. Reconciled total award value: ₹${reconciledAwardedValue?.toLocaleString("en-IN") || "N/A"}. Winning Awardee(s): "${finalWinnerStr}"`,
          recommendations: `Authorised decision: Award approved to ${finalWinnerStr}. LOA Reference: ${loaReference || "Issued"}. Resulting packages: ${packageAwards.length || awardedProjectIds.length || 0}`,
          approverDesignation: approverDesignation.trim(),
          isApproved: true,
          approvedAt: awardDateVal,
          approvedById: user.id,
          recordedById: user.id,
        },
      });

      // 6. Durable Audit Event
      await tx.tenderAuditEvent.create({
        data: {
          tenderId,
          eventType: "AWARD_RECORDED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          summary: `Tender Award Finalised: ${finalWinnerStr} at reconciled value ₹${reconciledAwardedValue?.toLocaleString("en-IN") || "N/A"}`,
          details: JSON.stringify({
            approverDesignation: approverDesignation.trim(),
            reconciledAwardedValue,
            packageSum,
            winningBidderIds: Array.from(awardedBidderIds),
            winningBidderNames: winningNamesList,
            packageAwards,
            awardedProjectIds,
            loaReference,
          }),
        },
      });

      return updatedTender;
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    console.error("POST award error:", err);
    return NextResponse.json({ error: err.message || "Failed to record award" }, { status: 500 });
  }
}
