import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// POST /api/tenders/[tenderId]/works - Link an additional Work to this consolidated Tender
export async function POST(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to link Works to Tender" }, { status: 403 });
    }

    const { tenderId } = await params;
    const body = await req.json();
    const { workId, allocationRemarks } = body;

    if (!workId) {
      return NextResponse.json({ error: "workId is required" }, { status: 400 });
    }

    const work = await db.work.findUnique({ where: { id: workId } });
    if (!work) {
      return NextResponse.json({ error: "Work record not found" }, { status: 404 });
    }

    const existingLink = await db.workTenderLink.findUnique({
      where: {
        workId_tenderId: {
          workId,
          tenderId,
        },
      },
    });

    if (existingLink) {
      return NextResponse.json({ error: "Work is already linked to this Tender" }, { status: 400 });
    }

    const link = await db.workTenderLink.create({
      data: {
        workId,
        tenderId,
        allocationRemarks: allocationRemarks?.trim() || null,
        linkedById: user.id,
      },
      include: {
        work: { select: { id: true, workReference: true, title: true } },
      },
    });

    await createTenderAuditEvent({
      tenderId,
      eventType: "WORK_LINKED",
      user,
      summary: `Linked Work undertaking: ${work.workReference} (${work.title})`,
      details: { workId, allocationRemarks },
    });

    return NextResponse.json(link, { status: 201 });
  } catch (err: any) {
    console.error("POST link work error:", err);
    return NextResponse.json({ error: err.message || "Failed to link work" }, { status: 500 });
  }
}

