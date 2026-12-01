import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessExecution, canUserManageTechnicalEquipment } from "@/lib/execution-rbac";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/execution/technical/[recordId]
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; recordId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, recordId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessExecution(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const record = await db.technicalEquipmentRecord.findFirst({
      where: { id: recordId, projectId },
      include: { scopeItem: true },
    });

    if (!record) return NextResponse.json({ error: "Technical record not found" }, { status: 404 });

    return NextResponse.json(record);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch technical record" }, { status: 500 });
  }
}

// PUT /api/projects/[projectId]/execution/technical/[recordId] - Update, attach clearance, or resolve defect
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; recordId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, recordId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserManageTechnicalEquipment(user, project)) {
      return NextResponse.json({ error: "Unauthorized to update technical record" }, { status: 403 });
    }

    const currentRecord = await db.technicalEquipmentRecord.findFirst({
      where: { id: recordId, projectId },
    });
    if (!currentRecord) return NextResponse.json({ error: "Technical record not found" }, { status: 404 });

    const body = await req.json();
    const {
      certificateReference,
      outcomeResult,
      isResolved,
      defectsIdentified,
      correctiveAction,
      remarks,
    } = body;

    const actor = user.name || user.email || "Technical Officer";

    const updated = await db.technicalEquipmentRecord.update({
      where: { id: recordId },
      data: {
        certificateReference: certificateReference !== undefined ? (certificateReference ? certificateReference.trim() : null) : currentRecord.certificateReference,
        outcomeResult: outcomeResult || currentRecord.outcomeResult,
        isResolved: isResolved !== undefined ? Boolean(isResolved) : currentRecord.isResolved,
        resolvedAt: isResolved === true ? new Date() : currentRecord.resolvedAt,
        defectsIdentified: defectsIdentified !== undefined ? (defectsIdentified ? defectsIdentified.trim() : null) : currentRecord.defectsIdentified,
        correctiveAction: correctiveAction !== undefined ? (correctiveAction ? correctiveAction.trim() : null) : currentRecord.correctiveAction,
        verifiedById: user.id,
        verifiedByName: actor,
        remarks: remarks !== undefined ? (remarks ? remarks.trim() : null) : currentRecord.remarks,
      },
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("PUT technical record error:", err);
    return NextResponse.json({ error: err.message || "Failed to update technical record" }, { status: 500 });
  }
}

