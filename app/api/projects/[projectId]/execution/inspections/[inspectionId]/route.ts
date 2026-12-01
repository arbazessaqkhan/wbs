import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessExecution, canUserInspect } from "@/lib/execution-rbac";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/execution/inspections/[inspectionId] - Details and audit history
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; inspectionId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, inspectionId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessExecution(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const inspection = await db.siteInspection.findFirst({
      where: { id: inspectionId, projectId },
      include: {
        auditLogs: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!inspection) return NextResponse.json({ error: "Inspection not found" }, { status: 404 });

    return NextResponse.json(inspection);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch inspection" }, { status: 500 });
  }
}

// PUT /api/projects/[projectId]/execution/inspections/[inspectionId] - Update, reinspect, or close NCR
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; inspectionId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, inspectionId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    // Internal technical officer permission check
    if (!canUserInspect(user, project)) {
      return NextResponse.json(
        { error: "Unauthorized: Only authorized technical staff can update inspections or close NCRs" },
        { status: 403 }
      );
    }

    const currentInspection = await db.siteInspection.findFirst({
      where: { id: inspectionId, projectId },
    });
    if (!currentInspection) return NextResponse.json({ error: "Inspection not found" }, { status: 404 });

    const body = await req.json();
    const {
      reinspectionDate,
      reinspectionNotes,
      closureEvidenceUrl,
      isClosed,
      correctiveActionTaken,
      remarks,
    } = body;

    const actor = user.name || user.email || "Officer";
    const now = new Date();

    const updated = await db.$transaction(async (tx) => {
      const updateData: any = {};
      let auditAction = "UPDATED";
      let auditDetails = "Inspection record updated";

      if (reinspectionNotes || reinspectionDate) {
        updateData.reinspectionDate = reinspectionDate ? new Date(reinspectionDate) : now;
        updateData.reinspectionNotes = reinspectionNotes ? reinspectionNotes.trim() : currentInspection.reinspectionNotes;
        auditAction = "REINSPECTED";
        auditDetails = `Re-inspection conducted on ${now.toISOString().split("T")[0]}: ${reinspectionNotes}`;
      }

      if (isClosed === true) {
        updateData.isClosed = true;
        updateData.closedAt = now;
        updateData.closedById = user.id;
        updateData.closedByName = actor;
        if (closureEvidenceUrl) updateData.closureEvidenceUrl = closureEvidenceUrl.trim();
        auditAction = "CLOSED";
        auditDetails = `NCR #${currentInspection.ncrNumber || currentInspection.inspectionRef} formally verified and closed by ${actor}. Evidence attached.`;
      }

      if (remarks) updateData.remarks = remarks.trim();

      const result = await tx.siteInspection.update({
        where: { id: inspectionId },
        data: updateData,
        include: {
          auditLogs: { orderBy: { createdAt: "desc" } },
        },
      });

      // Append durable audit log
      await tx.inspectionAuditLog.create({
        data: {
          inspectionId,
          action: auditAction,
          actorName: actor,
          actorRole: user.role,
          details: auditDetails,
        },
      });

      return result;
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("PUT inspection error:", err);
    return NextResponse.json({ error: err.message || "Failed to update inspection" }, { status: 500 });
  }
}

