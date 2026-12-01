import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessTender, canUserManageTender, createTenderAuditEvent } from "@/lib/tender-rbac";

export const dynamic = "force-dynamic";

// GET /api/tenders/[tenderId]/documents - List documents with confidential filtering
export async function GET(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { tenderId } = await params;
    const hasAccess = await canUserAccessTender(user, tenderId);
    if (!hasAccess) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const where: any = { tenderId };
    // Hide confidential documents from contractors
    if (user.role === "CONTRACTOR") {
      where.isConfidential = false;
    }

    const documents = await db.tenderDocument.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        uploadedBy: { select: { id: true, name: true, designation: true } },
        verifiedBy: { select: { id: true, name: true, designation: true } },
      },
    });

    return NextResponse.json(documents);
  } catch (err: any) {
    console.error("GET tender documents error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch documents" }, { status: 500 });
  }
}

// POST /api/tenders/[tenderId]/documents - Record a procurement document
export async function POST(req: NextRequest, { params }: { params: Promise<{ tenderId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    if (!canUserManageTender(user)) {
      return NextResponse.json({ error: "Unauthorized to upload tender documents" }, { status: 403 });
    }

    const { tenderId } = await params;
    const tender = await db.tender.findUnique({ where: { id: tenderId } });
    if (!tender) return NextResponse.json({ error: "Tender not found" }, { status: 404 });

    const body = await req.json();
    const {
      title,
      category = "OTHER",
      fileUrl,
      fileSize,
      mimeType,
      documentDate,
      receivedDate,
      submittingParty,
      sourceChannel = "OFFICIAL_CHANNEL",
      isConfidential = true,
      verifiedById,
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Document title is required" }, { status: 400 });
    }

    if (!fileUrl || !fileUrl.trim()) {
      return NextResponse.json({ error: "File reference / URL is required" }, { status: 400 });
    }

    const doc = await db.tenderDocument.create({
      data: {
        tenderId,
        title: title.trim(),
        category,
        fileUrl: fileUrl.trim(),
        fileSize: fileSize ? parseInt(fileSize, 10) : null,
        mimeType: mimeType?.trim() || null,
        documentDate: documentDate ? new Date(documentDate) : new Date(),
        receivedDate: receivedDate ? new Date(receivedDate) : new Date(),
        submittingParty: submittingParty?.trim() || null,
        sourceChannel,
        isConfidential: Boolean(isConfidential),
        uploadedById: user.id,
        verifiedById: verifiedById || null,
        verifiedAt: verifiedById ? new Date() : null,
      },
    });

    await createTenderAuditEvent({
      tenderId,
      eventType: "DOC_UPLOADED",
      user,
      summary: `Procurement document recorded: "${doc.title}" [${doc.category}] (Confidential: ${doc.isConfidential})`,
      details: {
        docId: doc.id,
        category: doc.category,
        submittingParty: doc.submittingParty,
        sourceChannel: doc.sourceChannel,
        isConfidential: doc.isConfidential,
      },
    });

    return NextResponse.json(doc, { status: 201 });
  } catch (err: any) {
    console.error("POST tender document error:", err);
    return NextResponse.json({ error: err.message || "Failed to record document" }, { status: 500 });
  }
}

