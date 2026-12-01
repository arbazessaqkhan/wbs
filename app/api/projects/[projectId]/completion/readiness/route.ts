import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import {
  evaluateCompletionReadiness,
  assertCanApproveCompletionDecision,
} from "@/lib/completion-management";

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
      include: {
        assignedUsers: true,
        consortiumCompanies: true,
        phases: { include: { milestones: true } },
        siteInspections: true,
        technicalEquipmentRecords: true,
        measurementBookEntries: true,
        payments: true,
        bankGuarantees: true,
        completionReadiness: { orderBy: { updatedAt: "desc" }, take: 1 },
      },
    });

    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied to project completion readiness" }, { status: 403 });
    }

    const readinessRecord = project.completionReadiness[0] || null;
    const liveEvaluation = evaluateCompletionReadiness({
      ...project,
      readinessRecord,
    });

    return NextResponse.json({
      readinessRecord,
      liveEvaluation,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch readiness assessment" }, { status: 500 });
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
      include: {
        assignedUsers: true,
        consortiumCompanies: true,
        phases: { include: { milestones: true } },
        siteInspections: true,
        technicalEquipmentRecords: true,
        measurementBookEntries: true,
        payments: true,
        bankGuarantees: true,
      },
    });

    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();
    const action = body.action || "UPDATE_READINESS";

    const liveEvaluation = evaluateCompletionReadiness(project);

    // If accepting completion readiness, require server-side delegation
    if (body.status === "ACCEPTED_FOR_COMPLETION" || action === "ACCEPT_READINESS") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      assertCanApproveCompletionDecision(actorWithDelegation, "APPROVE_READINESS", {
        projectId,
        workId: project.workId,
      });

      // Strict check: Cannot accept if mandatory items or critical NCRs remain open
      if (liveEvaluation.mandatoryFailedCount > 0 || liveEvaluation.openCriticalNcrsCount > 0) {
        return NextResponse.json(
          {
            error: `Cannot accept completion readiness: ${liveEvaluation.blockingReasons.join("; ")}`,
          },
          { status: 400 }
        );
      }
    }

    const checklistToSave = body.checklist || liveEvaluation.checklist;
    const statusToSave =
      body.status ||
      (liveEvaluation.readinessStatus === "ACCEPTED_FOR_COMPLETION" && body.status !== "ACCEPTED_FOR_COMPLETION"
        ? "READY_FOR_REVIEW"
        : liveEvaluation.readinessStatus);

    const record = await db.contractCompletionReadiness.create({
      data: {
        projectId,
        workId: project.workId,
        status: statusToSave,
        targetCompletionDate: body.targetCompletionDate ? new Date(body.targetCompletionDate) : project.contractualCompletionDate,
        assessmentDate: new Date(),
        assessedById: user.id,
        assessedByName: user.name || "Officer",
        assessedByRole: user.role,
        overallScorePercent: liveEvaluation.overallScorePercent,
        checklistJson: JSON.stringify(checklistToSave),
        isDepartmentalWork: project.contractCategory === "DEPARTMENTAL",
        reviewRemarks: body.reviewRemarks || body.remarks || null,
        actionRequiredRemarks: body.actionRequiredRemarks || null,
        acceptedAt: statusToSave === "ACCEPTED_FOR_COMPLETION" ? new Date() : null,
        acceptedById: statusToSave === "ACCEPTED_FOR_COMPLETION" ? user.id : null,
        acceptedByName: statusToSave === "ACCEPTED_FOR_COMPLETION" ? user.name || "Officer" : null,
      },
    });

    return NextResponse.json(record, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update completion readiness" }, { status: 400 });
  }
}

