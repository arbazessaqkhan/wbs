import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessExecution, canUserRecordMeasurement } from "@/lib/execution-rbac";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/execution/mb/[entryId] - Get single MB entry with revision history
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; entryId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, entryId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessExecution(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const entry = await db.measurementBookEntry.findFirst({
      where: { id: entryId, projectId },
      include: {
        scopeItem: true,
        revisions: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!entry) return NextResponse.json({ error: "MB Entry not found" }, { status: 404 });

    return NextResponse.json(entry);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch MB entry" }, { status: 500 });
  }
}

// PUT /api/projects/[projectId]/execution/mb/[entryId] - Correct / revise MB entry (non-destructive audit trail)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; entryId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, entryId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserRecordMeasurement(user, project)) {
      return NextResponse.json({ error: "Unauthorized: Only authorized officers can correct MB entries" }, { status: 403 });
    }

    const currentEntry = await db.measurementBookEntry.findFirst({
      where: { id: entryId, projectId },
      include: { revisions: true },
    });
    if (!currentEntry) return NextResponse.json({ error: "MB Entry not found" }, { status: 404 });

    const body = await req.json();
    const {
      revisedQuantity,
      changeReason,
      amendmentOrderRef,
      checkedByName,
      contractorAcknowledged,
      remarks,
    } = body;

    const rawQty = revisedQuantity !== undefined && revisedQuantity !== null ? revisedQuantity : (body as any).measuredQuantity;
    const finalReason = changeReason || (body as any).reason;

    if (rawQty === undefined || rawQty === null || isNaN(parseFloat(rawQty))) {
      return NextResponse.json({ error: "Revised quantity is required" }, { status: 400 });
    }

    if (!finalReason || !finalReason.trim()) {
      return NextResponse.json({ error: "A formal reason for measurement correction is mandatory" }, { status: 400 });
    }

    const newQty = parseFloat(rawQty);
    const oldQty = currentEntry.measuredQuantity;
    const nextRevNum = currentEntry.revisions.length + 1;
    const actor = user.name || user.email || user.role;

    const diff = Math.round((newQty - oldQty) * 1000) / 1000;
    const updatedCumulative = Math.round((currentEntry.cumulativeQuantity + diff) * 1000) / 1000;
    const contractualQty = currentEntry.contractualQuantity;
    const balanceQty = contractualQty !== null ? Math.max(0, Math.round((contractualQty - updatedCumulative) * 1000) / 1000) : null;

    const updated = await db.$transaction(async (tx) => {
      // 1. Create durable revision history
      await tx.measurementBookRevision.create({
        data: {
          mbEntryId: entryId,
          revisionNumber: nextRevNum,
          previousQuantity: oldQty,
          revisedQuantity: newQty,
          changeReason: finalReason.trim(),
          authorizedBy: actor,
          amendmentOrderRef: amendmentOrderRef ? amendmentOrderRef.trim() : null,
        },
      });

      // 2. Update MB entry
      const res = await tx.measurementBookEntry.update({
        where: { id: entryId },
        data: {
          measuredQuantity: newQty,
          cumulativeQuantity: updatedCumulative,
          balanceQuantity: balanceQty,
          checkedByName: checkedByName !== undefined ? (checkedByName ? checkedByName.trim() : null) : currentEntry.checkedByName,
          checkedAt: checkedByName ? new Date() : currentEntry.checkedAt,
          contractorAcknowledged: contractorAcknowledged !== undefined ? Boolean(contractorAcknowledged) : currentEntry.contractorAcknowledged,
          remarks: remarks !== undefined ? (remarks ? remarks.trim() : null) : currentEntry.remarks,
        },
        include: {
          revisions: { orderBy: { createdAt: "desc" } },
        },
      });

      return res;
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("PUT MB revision error:", err);
    return NextResponse.json({ error: err.message || "Failed to revise MB entry" }, { status: 500 });
  }
}
