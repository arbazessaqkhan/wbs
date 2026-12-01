import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  canUserAccessExecution,
  canUserManageTechnicalEquipment,
  TECHNICAL_RECORD_TYPES,
  SUBMISSION_CHANNELS,
} from "@/lib/execution-rbac";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/execution/technical - List E&M, FAT/SAT, and IT execution records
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

    if (!canUserAccessExecution(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const recordType = searchParams.get("recordType");
    const scopeItemId = searchParams.get("scopeItemId");

    const whereClause: any = { projectId };
    if (recordType) whereClause.recordType = recordType;
    if (scopeItemId) whereClause.scopeItemId = scopeItemId;

    const records = await db.technicalEquipmentRecord.findMany({
      where: whereClause,
      orderBy: { eventDate: "desc" },
      include: {
        scopeItem: {
          select: {
            id: true,
            itemNumber: true,
            description: true,
            itemType: true,
            oemManufacturer: true,
          },
        },
      },
    });

    const countsByType = {
      MATERIAL_RECEIPT: records.filter((r) => r.recordType === "MATERIAL_RECEIPT").length,
      FAT: records.filter((r) => r.recordType === "FAT").length,
      SAT: records.filter((r) => r.recordType === "SAT").length,
      IT_CONFIGURATION: records.filter((r) => r.recordType === "IT_CONFIGURATION").length,
      COMMISSIONING: records.filter((r) => r.recordType === "COMMISSIONING").length,
    };

    return NextResponse.json({
      records,
      countsByType,
      totalRecords: records.length,
    });
  } catch (err: any) {
    console.error("GET technical records error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch technical records" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/execution/technical - Create an E&M, FAT/SAT, or IT execution record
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

    if (!canUserManageTechnicalEquipment(user, project)) {
      return NextResponse.json({ error: "Unauthorized to manage technical equipment records" }, { status: 403 });
    }

    const body = await req.json();
    const {
      recordType = "MATERIAL_RECEIPT",
      equipmentReference,
      scopeItemId,
      serialNumber,
      supplierOem,
      location,
      eventDate,
      quantity,
      unit,
      procedureReference,
      observations,
      outcomeResult = "ACCEPTED",
      certificateReference,
      witnesses,
      responsibleOfficer,
      defectsIdentified,
      correctiveAction,
      documentUrls = [],
      submissionChannel = "OFFICIAL_LETTER",
      remarks,
    } = body;

    if (!equipmentReference || !equipmentReference.trim()) {
      return NextResponse.json({ error: "Equipment or item reference is required (e.g. 'EQ-01: Runner Assembly')" }, { status: 400 });
    }

    if (!observations || !observations.trim()) {
      return NextResponse.json({ error: "Technical observations / test results are required" }, { status: 400 });
    }

    const type = TECHNICAL_RECORD_TYPES.includes(recordType) ? recordType : "MATERIAL_RECEIPT";
    const channel = SUBMISSION_CHANNELS.includes(submissionChannel) ? submissionChannel : "OFFICIAL_LETTER";
    const actor = user.name || user.email || "Technical Officer";

    const record = await db.technicalEquipmentRecord.create({
      data: {
        projectId,
        workId: project.workId,
        scopeItemId: scopeItemId || null,
        recordType: type,
        equipmentReference: equipmentReference.trim(),
        serialNumber: serialNumber ? serialNumber.trim() : null,
        supplierOem: supplierOem ? supplierOem.trim() : null,
        location: location ? location.trim() : "Project Site",
        eventDate: eventDate ? new Date(eventDate) : new Date(),
        quantity: quantity !== undefined && quantity !== null && quantity !== "" ? parseFloat(quantity) : null,
        unit: unit ? unit.trim() : null,
        procedureReference: procedureReference ? procedureReference.trim() : null,
        observations: observations.trim(),
        outcomeResult: outcomeResult || "ACCEPTED",
        certificateReference: certificateReference ? certificateReference.trim() : null,
        witnesses: witnesses ? (typeof witnesses === "string" ? witnesses.trim() : JSON.stringify(witnesses)) : null,
        responsibleOfficer: responsibleOfficer ? responsibleOfficer.trim() : actor,
        defectsIdentified: defectsIdentified ? defectsIdentified.trim() : null,
        correctiveAction: correctiveAction ? correctiveAction.trim() : null,
        documentUrls: Array.isArray(documentUrls) ? JSON.stringify(documentUrls) : typeof documentUrls === "string" ? documentUrls : "[]",
        isResolved: !defectsIdentified || outcomeResult === "ACCEPTED",
        resolvedAt: outcomeResult === "ACCEPTED" ? new Date() : null,
        submissionChannel: channel,
        enteredById: user.id,
        verifiedById: user.id,
        verifiedByName: actor,
        verificationStatus: "VERIFIED",
        remarks: remarks ? remarks.trim() : null,
      },
    });

    return NextResponse.json(record, { status: 201 });
  } catch (err: any) {
    console.error("POST technical record error:", err);
    return NextResponse.json({ error: err.message || "Failed to create technical record" }, { status: 500 });
  }
}

