import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork, createWorkAuditEvent } from "@/lib/work-rbac";

export const dynamic = "force-dynamic";

// POST /api/works/[workId]/tenders - Link an existing tender or create & link a new tender (Many-to-Many)
export async function POST(req: NextRequest, { params }: { params: Promise<{ workId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { workId } = await params;
    const hasAccess = await canUserAccessWork(user, workId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const isAuthorized = user.role === "ADMIN" || user.role === "NODAL_OFFICER";
    if (!isAuthorized) {
      return NextResponse.json({ error: "Unauthorized to link tenders" }, { status: 403 });
    }

    const body = await req.json();
    const { tenderId, tenderReference, title, description, status = "DRAFT", estimatedValue, allocationRemarks } = body;

    let targetTenderId = tenderId;

    const result = await db.$transaction(async (tx) => {
      // If no tenderId provided, create a new Tender record first
      if (!targetTenderId) {
        if (!tenderReference || !tenderReference.trim()) {
          throw new Error("Tender reference is required");
        }
        if (!title || !title.trim()) {
          throw new Error("Tender title is required");
        }

        let existingTender = await tx.tender.findUnique({
          where: { tenderReference: tenderReference.trim() },
        });

        if (!existingTender) {
          existingTender = await tx.tender.create({
            data: {
              tenderReference: tenderReference.trim(),
              title: title.trim(),
              description: description?.trim() || null,
              status,
              estimatedValue: estimatedValue ? parseFloat(estimatedValue) : null,
            },
          });
        }
        targetTenderId = existingTender.id;
      }

      // Check if already linked
      const existingLink = await tx.workTenderLink.findUnique({
        where: {
          workId_tenderId: {
            workId,
            tenderId: targetTenderId,
          },
        },
      });

      if (existingLink) {
        throw new Error("This Tender is already linked to this Work.");
      }

      const tenderRecord = await tx.tender.findUnique({
        where: { id: targetTenderId },
      });

      const link = await tx.workTenderLink.create({
        data: {
          workId,
          tenderId: targetTenderId,
          allocationRemarks: allocationRemarks?.trim() || null,
          linkedById: user.id,
        },
        include: {
          tender: true,
        },
      });

      await tx.workAuditEvent.create({
        data: {
          workId,
          eventType: "TENDER_LINKED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          relatedRecordType: "Tender",
          relatedRecordId: targetTenderId,
          summary: `Linked procurement tender: ${tenderRecord?.tenderReference || targetTenderId} (${tenderRecord?.title})`,
          details: JSON.stringify({ allocationRemarks }),
        },
      });

      return link;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    console.error("POST link tender error:", err);
    return NextResponse.json({ error: err.message || "Failed to link tender" }, { status: 400 });
  }
}

