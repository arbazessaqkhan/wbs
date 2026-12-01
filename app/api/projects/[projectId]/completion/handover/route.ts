import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";

export const dynamic = "force-dynamic";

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
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const handovers = await db.contractHandover.findMany({
      where: { projectId },
      orderBy: { handoverDate: "desc" },
    });

    return NextResponse.json(handovers);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch handover records" }, { status: 500 });
  }
}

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
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();

    if (!body.handoverDate || !body.receivingDepartmentName || !body.receivingOfficerName) {
      return NextResponse.json(
        { error: "Missing required fields: handoverDate, receivingDepartmentName, receivingOfficerName" },
        { status: 400 }
      );
    }

    // SAFEGUARD (Matter 3): Strictly prevent plaintext credentials, passwords, tokens, or private keys
    const sensitiveRegex = /(password|passwd|pwd|secret|private[_\s-]?key|bearer\s+[a-z0-9_-]+)\s*[:=]\s*\S+/i;
    const bodyStr = JSON.stringify(body);
    if (sensitiveRegex.test(bodyStr)) {
      return NextResponse.json(
        {
          error:
            "Security violation: Plaintext passwords, tokens, or private keys must never be stored in handover metadata. Record only secure vault custody references, transfer receipts, or sealed packet identifiers.",
        },
        { status: 400 }
      );
    }

    const count = await db.contractHandover.count({ where: { projectId } });
    const handoverRef = body.handoverRef || `TOC-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const record = await db.contractHandover.create({
      data: {
        projectId,
        workId: project.workId,
        handoverRef,
        handoverType: body.handoverType || "FULL_HANDOVER",
        status: "INITIATED",
        handoverDate: new Date(body.handoverDate),
        facilityLocation: body.facilityLocation || null,
        assetReference: body.assetReference || null,
        receivingDepartmentUnitId: body.receivingDepartmentUnitId || null,
        receivingDepartmentName: body.receivingDepartmentName.trim(),
        receivingOfficerId: body.receivingOfficerId || null,
        receivingOfficerName: body.receivingOfficerName.trim(),
        receivingOfficerDesignation: body.receivingOfficerDesignation || null,
        handedOverEquipmentJson: JSON.stringify(body.equipmentList || []),
        asBuiltDrawingsHanded: Boolean(body.asBuiltDrawingsHanded),
        asBuiltDrawingsRef: body.asBuiltDrawingsRef || null,
        omManualsHanded: Boolean(body.omManualsHanded),
        omManualsRef: body.omManualsRef || null,
        sparePartsHanded: Boolean(body.sparePartsHanded),
        sparePartsListRef: body.sparePartsListRef || null,
        keysAccessCardsHanded: Boolean(body.keysAccessCardsHanded),
        softwareCredentialsHanded: Boolean(body.softwareCredentialsHanded),
        credentialCategoryRef: body.credentialCategoryRef || null,
        credentialVaultRef: body.credentialVaultRef || null,
        credentialTransferDate: body.credentialTransferDate ? new Date(body.credentialTransferDate) : null,
        releasingOfficerName: body.releasingOfficerName || null,
        trainingCompleted: Boolean(body.trainingCompleted),
        trainingDetails: body.trainingDetails || null,
        openDefectsList: body.openDefectsList || null,
        handoverRemarks: body.handoverRemarks || body.remarks || null,
        supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
      },
    });

    return NextResponse.json(record, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create handover record" }, { status: 400 });
  }
}

