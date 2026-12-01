import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage, canUserManageContract, SCOPE_ITEM_TYPES } from "@/lib/contract-rbac";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/scope/[itemId] - Get item details with revision ledger
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; itemId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, itemId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const item = await db.contractScopeItem.findFirst({
      where: { id: itemId, projectId },
      include: {
        revisions: {
          orderBy: { revisionNumber: "desc" },
        },
      },
    });

    if (!item) return NextResponse.json({ error: "Scope item not found" }, { status: 404 });

    return NextResponse.json(item);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch scope item" }, { status: 500 });
  }
}

// PUT /api/projects/[projectId]/scope/[itemId] - Revise scope item through authorized contractual document
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; itemId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, itemId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    // Strict authorization
    if (!canUserManageContract(user, project)) {
      return NextResponse.json(
        { error: "Unauthorized: Only authorized JKSPDC officers can revise contract scope items" },
        { status: 403 }
      );
    }

    const currentItem = await db.contractScopeItem.findFirst({
      where: { id: itemId, projectId },
    });
    if (!currentItem) return NextResponse.json({ error: "Scope item not found" }, { status: 404 });

    const body = await req.json();
    const {
      itemType,
      itemNumber,
      description,
      technicalSpecification,
      category,
      unit,
      quantity,
      acceptedRate,
      totalAmount,
      oemManufacturer,
      modelNumber,
      drawingReference,
      frequency,
      expectedEvidence,
      responsibleParty,
      contractualReference,
      sourceDocumentRef,
      status,
      amendmentReference,
      amendmentDate,
      amendmentReason,
    } = body;

    const newQty = quantity !== undefined && quantity !== null && quantity !== "" ? parseFloat(quantity) : currentItem.quantity;
    const newRate = acceptedRate !== undefined && acceptedRate !== null && acceptedRate !== "" ? parseFloat(acceptedRate) : currentItem.acceptedRate;
    let newAmount = totalAmount !== undefined && totalAmount !== null && totalAmount !== "" ? parseFloat(totalAmount) : null;
    if (newAmount === null && newQty !== null && newRate !== null) {
      newAmount = Math.round(newQty * newRate * 100) / 100;
    }

    const nextRevisionNumber = currentItem.revisionNumber + 1;
    const isAmended =
      newQty !== currentItem.quantity ||
      newRate !== currentItem.acceptedRate ||
      newAmount !== currentItem.totalAmount ||
      (status && status !== currentItem.status) ||
      (technicalSpecification && technicalSpecification !== currentItem.technicalSpecification);

    let changeType = "SPEC_AMENDED";
    if (newRate !== currentItem.acceptedRate && newQty !== currentItem.quantity) changeType = "RATE_AND_QTY_REVISED";
    else if (newRate !== currentItem.acceptedRate) changeType = "RATE_REVISED";
    else if (newQty !== currentItem.quantity) changeType = "QUANTITY_REVISED";
    else if (status === "CANCELLED") changeType = "CANCELLED";

    const updatedItem = await db.$transaction(async (tx) => {
      const updated = await tx.contractScopeItem.update({
        where: { id: itemId },
        data: {
          itemType: itemType && SCOPE_ITEM_TYPES.includes(itemType) ? itemType : currentItem.itemType,
          itemNumber: itemNumber ? itemNumber.trim() : currentItem.itemNumber,
          description: description ? description.trim() : currentItem.description,
          technicalSpecification: technicalSpecification !== undefined ? (technicalSpecification ? technicalSpecification.trim() : null) : currentItem.technicalSpecification,
          category: category !== undefined ? (category ? category.trim() : null) : currentItem.category,
          unit: unit !== undefined ? (unit ? unit.trim() : null) : currentItem.unit,
          quantity: newQty,
          acceptedRate: newRate,
          totalAmount: newAmount,
          oemManufacturer: oemManufacturer !== undefined ? (oemManufacturer ? oemManufacturer.trim() : null) : currentItem.oemManufacturer,
          modelNumber: modelNumber !== undefined ? (modelNumber ? modelNumber.trim() : null) : currentItem.modelNumber,
          drawingReference: drawingReference !== undefined ? (drawingReference ? drawingReference.trim() : null) : currentItem.drawingReference,
          frequency: frequency !== undefined ? (frequency ? frequency.trim() : null) : currentItem.frequency,
          expectedEvidence: expectedEvidence !== undefined ? (expectedEvidence ? expectedEvidence.trim() : null) : currentItem.expectedEvidence,
          responsibleParty: responsibleParty !== undefined ? (responsibleParty ? responsibleParty.trim() : "Contractor") : currentItem.responsibleParty,
          contractualReference: contractualReference !== undefined ? (contractualReference ? contractualReference.trim() : null) : currentItem.contractualReference,
          sourceDocumentRef: sourceDocumentRef !== undefined ? (sourceDocumentRef ? sourceDocumentRef.trim() : null) : currentItem.sourceDocumentRef,
          status: status || currentItem.status,
          revisionNumber: isAmended ? nextRevisionNumber : currentItem.revisionNumber,
          amendmentReference: amendmentReference ? amendmentReference.trim() : currentItem.amendmentReference,
          amendmentDate: amendmentDate ? new Date(amendmentDate) : currentItem.amendmentDate,
        },
      });

      if (isAmended) {
        await tx.contractScopeRevision.create({
          data: {
            scopeItemId: itemId,
            projectId,
            revisionNumber: nextRevisionNumber,
            changeType,
            previousQuantity: currentItem.quantity,
            newQuantity: newQty,
            previousRate: currentItem.acceptedRate,
            newRate: newRate,
            previousAmount: currentItem.totalAmount,
            newAmount: newAmount,
            amendmentRef: amendmentReference ? amendmentReference.trim() : "Contract Variation / Addendum",
            reason: amendmentReason ? amendmentReason.trim() : "Authorized scope amendment",
            authorizedBy: user.name || user.email || user.role,
          },
        });
      }

      return updated;
    });

    return NextResponse.json(updatedItem);
  } catch (err: any) {
    console.error("PUT project scope error:", err);
    return NextResponse.json({ error: err.message || "Failed to update scope item" }, { status: 500 });
  }
}

// DELETE /api/projects/[projectId]/scope/[itemId] - Controlled supersession/deactivation of scope item
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; itemId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, itemId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserManageContract(user, project)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const currentItem = await db.contractScopeItem.findFirst({
      where: { id: itemId, projectId },
    });
    if (!currentItem) return NextResponse.json({ error: "Scope item not found" }, { status: 404 });

    // Extract optional reason and amendment reference from query or body
    let reason = "Contractual scope item supersession/deactivation";
    let amendmentRef = "Authorized Scope Supersession Order";
    try {
      const body = await req.json();
      if (body.reason && body.reason.trim()) reason = body.reason.trim();
      if (body.amendmentReference && body.amendmentReference.trim()) amendmentRef = body.amendmentReference.trim();
    } catch (_) {
      // Body is optional on DELETE requests
    }

    const nextRevisionNumber = currentItem.revisionNumber + 1;
    const actor = user.name || user.email || user.role;

    // Controlled non-destructive deactivation: preserve record, create immutable revision audit entry
    const deactivatedItem = await db.$transaction(async (tx) => {
      const updated = await tx.contractScopeItem.update({
        where: { id: itemId },
        data: {
          status: "SUPERSEDED",
          amendmentReference: amendmentRef,
          amendmentDate: new Date(),
          revisionNumber: nextRevisionNumber,
        },
      });

      await tx.contractScopeRevision.create({
        data: {
          scopeItemId: itemId,
          projectId,
          revisionNumber: nextRevisionNumber,
          changeType: "SUPERSEDED",
          previousQuantity: currentItem.quantity,
          newQuantity: 0,
          previousRate: currentItem.acceptedRate,
          newRate: currentItem.acceptedRate,
          previousAmount: currentItem.totalAmount,
          newAmount: 0,
          amendmentRef,
          reason,
          authorizedBy: actor,
        },
      });

      return updated;
    });

    return NextResponse.json({
      success: true,
      message: "Scope item successfully superseded; original record, revision ledger, and audit history preserved",
      item: deactivatedItem,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to supersede scope item" }, { status: 500 });
  }
}

