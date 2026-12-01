import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage, canUserManageContract, SCOPE_ITEM_TYPES } from "@/lib/contract-rbac";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/scope - List all scope items with their revision history
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied to project scope" }, { status: 403 });
    }

    const items = await db.contractScopeItem.findMany({
      where: { projectId },
      orderBy: { displayOrder: "asc" },
      include: {
        revisions: {
          orderBy: { revisionNumber: "desc" },
        },
      },
    });

    return NextResponse.json(items);
  } catch (err: any) {
    console.error("GET project scope error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch scope items" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/scope - Create a new scope item (BOQ, Equipment, or Deliverable)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    // Strict authorization: Contractors cannot modify accepted contract terms or create scope items
    if (!canUserManageContract(user, project)) {
      return NextResponse.json(
        { error: "Unauthorized: Only JKSPDC officers (Nodal Officer, Admin, Management) can define contract scope items" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      itemType = "BOQ_ITEM",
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
      responsibleParty = "Contractor",
      contractualReference,
      sourceDocumentRef,
      displayOrder = 0,
    } = body;

    if (!itemNumber || !itemNumber.trim()) {
      return NextResponse.json({ error: "Item number is required (e.g. '1.01', 'EQ-01', 'DEL-01')" }, { status: 400 });
    }

    if (!description || !description.trim()) {
      return NextResponse.json({ error: "Description is required" }, { status: 400 });
    }

    const parsedQty = quantity !== undefined && quantity !== null && quantity !== "" ? parseFloat(quantity) : null;
    const parsedRate = acceptedRate !== undefined && acceptedRate !== null && acceptedRate !== "" ? parseFloat(acceptedRate) : null;
    let computedAmount = totalAmount !== undefined && totalAmount !== null && totalAmount !== "" ? parseFloat(totalAmount) : null;
    if (computedAmount === null && parsedQty !== null && parsedRate !== null) {
      computedAmount = Math.round(parsedQty * parsedRate * 100) / 100;
    }

    const scopeItem = await db.$transaction(async (tx) => {
      const item = await tx.contractScopeItem.create({
        data: {
          projectId,
          itemType: SCOPE_ITEM_TYPES.includes(itemType) ? itemType : "BOQ_ITEM",
          itemNumber: itemNumber.trim(),
          description: description.trim(),
          technicalSpecification: technicalSpecification ? technicalSpecification.trim() : null,
          category: category ? category.trim() : null,
          unit: unit ? unit.trim() : null,
          quantity: parsedQty,
          acceptedRate: parsedRate,
          totalAmount: computedAmount,
          oemManufacturer: oemManufacturer ? oemManufacturer.trim() : null,
          modelNumber: modelNumber ? modelNumber.trim() : null,
          drawingReference: drawingReference ? drawingReference.trim() : null,
          frequency: frequency ? frequency.trim() : null,
          expectedEvidence: expectedEvidence ? expectedEvidence.trim() : null,
          responsibleParty: responsibleParty ? responsibleParty.trim() : "Contractor",
          contractualReference: contractualReference ? contractualReference.trim() : null,
          sourceDocumentRef: sourceDocumentRef ? sourceDocumentRef.trim() : null,
          displayOrder: parseInt(displayOrder, 10) || 0,
          revisionNumber: 1,
          status: "ACCEPTED",
          createdById: user.id,
        },
      });

      // Create initial revision record
      await tx.contractScopeRevision.create({
        data: {
          scopeItemId: item.id,
          projectId,
          revisionNumber: 1,
          changeType: "CREATED",
          previousQuantity: null,
          newQuantity: parsedQty,
          previousRate: null,
          newRate: parsedRate,
          previousAmount: null,
          newAmount: computedAmount,
          amendmentRef: sourceDocumentRef ? sourceDocumentRef.trim() : "Original Contract Schedule",
          reason: "Initial contract scope item recorded",
          authorizedBy: user.name || user.email || user.role,
        },
      });

      return item;
    });

    return NextResponse.json(scopeItem, { status: 201 });
  } catch (err: any) {
    console.error("POST project scope error:", err);
    return NextResponse.json({ error: err.message || "Failed to create scope item" }, { status: 500 });
  }
}

