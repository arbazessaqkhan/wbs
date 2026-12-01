import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// GET /api/tenders - List tenders with search & filters
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const stage = searchParams.get("stage")?.trim();
    const category = searchParams.get("category")?.trim();

    const where: any = {};
    if (search) {
      where.OR = [
        { tenderReference: { contains: search } },
        { nitNumber: { contains: search } },
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    if (stage && stage !== "ALL") {
      where.stage = stage;
    }

    if (category && category !== "ALL") {
      where.procurementCategory = category;
    }

    // Contractor scoping: can only see tenders linked to packages they belong to
    if (user.role === "CONTRACTOR") {
      where.projects = {
        some: {
          isArchived: false,
          OR: [
            user.companyId ? { companyId: user.companyId } : {},
            user.companyId ? { consortiumCompanies: { some: { companyId: user.companyId } } } : {},
            { assignedUsers: { some: { userId: user.id } } },
          ].filter(Boolean),
        },
      };
    }

    const tenders = await db.tender.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { workLinks: true, projects: true, corrigenda: true, bidders: true, documents: true },
        },
        createdBy: {
          select: { id: true, name: true, designation: true },
        },
      },
    });

    return NextResponse.json(tenders);
  } catch (err: any) {
    console.error("GET /api/tenders error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch tenders" }, { status: 500 });
  }
}

// POST /api/tenders - Create a new Tender record
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to create Tender" }, { status: 403 });
    }

    const body = await req.json();
    const {
      tenderReference,
      title,
      description,
      status = "DRAFT",
      stage = "NIT_PUBLISHED",
      nitNumber,
      nitDate,
      procurementCategory = "WORKS",
      procurementMethod = "OPEN_E_TENDER_TWO_COVER",
      currency = "INR",
      estimatedValue,
      publicationDate,
      bidSubmissionStartDate,
      bidSubmissionEndDate,
      bidOpeningDate,
      preBidMeetingDate,
      preBidMeetingVenue,
      remarks,
      workId, // Optional parent Work ID to auto-link
      workIds, // Optional array of parent Work IDs to associate (multi-Work tender)
      allocationRemarks,
    } = body;

    if (!tenderReference || !tenderReference.trim()) {
      return NextResponse.json({ error: "Tender reference is required" }, { status: 400 });
    }

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Tender title is required" }, { status: 400 });
    }

    const existing = await db.tender.findUnique({
      where: { tenderReference: tenderReference.trim() },
    });
    if (existing) {
      return NextResponse.json({ error: "Tender reference already exists" }, { status: 400 });
    }

    const tender = await db.$transaction(async (tx) => {
      const created = await tx.tender.create({
        data: {
          tenderReference: tenderReference.trim(),
          title: title.trim(),
          description: description?.trim() || null,
          status,
          stage,
          nitNumber: nitNumber?.trim() || tenderReference.trim(),
          nitDate: nitDate ? new Date(nitDate) : (publicationDate ? new Date(publicationDate) : null),
          procurementCategory,
          procurementMethod,
          currency,
          estimatedValue: estimatedValue ? parseFloat(estimatedValue) : null,
          publicationDate: publicationDate ? new Date(publicationDate) : null,
          bidSubmissionStartDate: bidSubmissionStartDate ? new Date(bidSubmissionStartDate) : null,
          bidSubmissionEndDate: bidSubmissionEndDate ? new Date(bidSubmissionEndDate) : null,
          bidOpeningDate: bidOpeningDate ? new Date(bidOpeningDate) : null,
          preBidMeetingDate: preBidMeetingDate ? new Date(preBidMeetingDate) : null,
          preBidMeetingVenue: preBidMeetingVenue?.trim() || null,
          remarks: remarks?.trim() || null,
          createdById: user.id,
        },
      });

      // If workIds or workId provided, establish WorkTenderLinks
      const targetWorkIds: string[] = [];
      if (Array.isArray(workIds)) {
        workIds.forEach((id: any) => {
          if (typeof id === "string" && id.trim() && !targetWorkIds.includes(id.trim())) {
            targetWorkIds.push(id.trim());
          }
        });
      }
      if (workId && typeof workId === "string" && !targetWorkIds.includes(workId.trim())) {
        targetWorkIds.push(workId.trim());
      }

      if (targetWorkIds.length > 0) {
        for (const wId of targetWorkIds) {
          await tx.workTenderLink.create({
            data: {
              workId: wId,
              tenderId: created.id,
              allocationRemarks: allocationRemarks || "Associated during tender creation",
              linkedById: user.id,
            },
          });
        }
      }

      // Record Audit Event
      await tx.tenderAuditEvent.create({
        data: {
          tenderId: created.id,
          eventType: "TENDER_CREATED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          summary: `Tender created: ${created.tenderReference} (${created.title})`,
          details: JSON.stringify({
            estimatedValue,
            procurementCategory,
            procurementMethod,
            workId,
          }),
        },
      });

      return created;
    });

    return NextResponse.json(tender, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/tenders error:", err);
    return NextResponse.json({ error: err.message || "Failed to create tender" }, { status: 500 });
  }
}
