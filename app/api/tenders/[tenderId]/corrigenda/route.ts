import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessTender, canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// GET /api/tenders/[tenderId]/corrigenda - List all corrigenda in sequence
export async function GET(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { tenderId } = await params;
    const hasAccess = await canUserAccessTender(user, tenderId);
    if (!hasAccess) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const corrigenda = await db.tenderCorrigendum.findMany({
      where: { tenderId },
      orderBy: { corrigendumNumber: "asc" },
      include: {
        issuedBy: { select: { id: true, name: true, designation: true } },
      },
    });

    return NextResponse.json(corrigenda);
  } catch (err: any) {
    console.error("GET corrigenda error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch corrigenda" }, { status: 500 });
  }
}

// POST /api/tenders/[tenderId]/corrigenda - Issue a new sequential corrigendum / addendum
export async function POST(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to issue Corrigendum" }, { status: 403 });
    }

    const { tenderId } = await params;
    const tender = await db.tender.findUnique({ where: { id: tenderId } });
    if (!tender) return NextResponse.json({ error: "Tender not found" }, { status: 404 });

    const body = await req.json();
    const { subject, details, issueDate, revisedSubmissionDate, revisedOpeningDate, documentUrl } = body;

    if (!subject || !subject.trim()) {
      return NextResponse.json({ error: "Corrigendum subject is required" }, { status: 400 });
    }

    const result = await db.$transaction(async (tx) => {
      // Find the highest existing corrigendum number for this tender
      const latest = await tx.tenderCorrigendum.findFirst({
        where: { tenderId },
        orderBy: { corrigendumNumber: "desc" },
        select: { corrigendumNumber: true },
      });

      const nextNumber = (latest?.corrigendumNumber || 0) + 1;

      const corrigendum = await tx.tenderCorrigendum.create({
        data: {
          tenderId,
          corrigendumNumber: nextNumber,
          subject: subject.trim(),
          details: details?.trim() || null,
          issueDate: issueDate ? new Date(issueDate) : new Date(),
          revisedSubmissionDate: revisedSubmissionDate ? new Date(revisedSubmissionDate) : null,
          revisedOpeningDate: revisedOpeningDate ? new Date(revisedOpeningDate) : null,
          documentUrl: documentUrl?.trim() || null,
          issuedById: user.id,
        },
      });

      // Optionally update tender dates if revised
      const tenderUpdates: any = {};
      if (revisedSubmissionDate) tenderUpdates.bidSubmissionEndDate = new Date(revisedSubmissionDate);
      if (revisedOpeningDate) tenderUpdates.bidOpeningDate = new Date(revisedOpeningDate);
      if (Object.keys(tenderUpdates).length > 0) {
        await tx.tender.update({ where: { id: tenderId }, data: tenderUpdates });
      }

      await tx.tenderAuditEvent.create({
        data: {
          tenderId,
          eventType: "CORRIGENDUM_ISSUED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          summary: `Corrigendum No. ${nextNumber} issued: "${subject.trim()}"`,
          details: JSON.stringify({
            corrigendumNumber: nextNumber,
            revisedSubmissionDate,
            revisedOpeningDate,
            documentUrl,
          }),
        },
      });

      return corrigendum;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    console.error("POST corrigendum error:", err);
    return NextResponse.json({ error: err.message || "Failed to create corrigendum" }, { status: 500 });
  }
}

