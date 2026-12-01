import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import {
  evaluateTechnicalAcceptance,
  assertCanApproveCompletionDecision,
} from "@/lib/completion-management";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; acceptanceId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, acceptanceId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        assignedUsers: true,
        consortiumCompanies: true,
        siteInspections: true,
      },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const existing = await db.contractTechnicalAcceptance.findUnique({
      where: { id: acceptanceId },
    });
    if (!existing || existing.projectId !== projectId) {
      return NextResponse.json({ error: "Technical acceptance record not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = body.action || "APPROVE_DECISION";

    const actorWithDelegation = {
      id: user.id,
      name: user.name || "Officer",
      role: user.role,
      email: user.email,
      companyId: user.companyId,
      financialDelegation: body.delegation,
    };

    // Segregation of Duties check
    const delegation = assertCanApproveCompletionDecision(actorWithDelegation, "APPROVE_TECHNICAL_ACCEPTANCE", {
      projectId,
      workId: project.workId,
      createdById: existing.createdById,
    });

    const targetDecision = body.decisionStatus || "ACCEPTED";

    // Evaluate open defects & trial run compliance
    const openCriticalCount = (project.siteInspections || []).filter((i) => i.isNcrIssued && !i.isClosed).length;
    const evalResult = evaluateTechnicalAcceptance({
      acceptanceType: existing.acceptanceType,
      trialRunHours: existing.trialRunHours,
      uninterruptedHoursTarget: existing.uninterruptedHoursTarget,
      uninterruptedHoursAchieved: existing.uninterruptedHoursAchieved,
      isConditional: targetDecision === "CONDITIONAL_ACCEPTED" || Boolean(body.isConditional),
      conditionsJson: body.conditionsJson || existing.conditionsJson,
      resolutionDueDate: body.resolutionDueDate || existing.resolutionDueDate,
      openCriticalDefectsCount: openCriticalCount,
    });

    if (targetDecision === "ACCEPTED" && !evalResult.canBeFormallyAccepted) {
      return NextResponse.json(
        { error: `Cannot unconditionally accept: ${evalResult.blockReason}` },
        { status: 400 }
      );
    }

    const updated = await db.contractTechnicalAcceptance.update({
      where: { id: acceptanceId },
      data: {
        decisionStatus: targetDecision,
        decisionReference: body.decisionReference || `TA-DEC-${Date.now()}`,
        decisionIssuedBy: user.name || "Competent Technical Authority",
        decisionIssuedAt: new Date(),
        decisionRemarks: body.decisionRemarks || body.remarks || null,
        delegationRef: delegation.delegationOrderRef,
        isConditional: targetDecision === "CONDITIONAL_ACCEPTED",
        conditionsJson: body.conditions ? JSON.stringify(body.conditions) : existing.conditionsJson,
        resolutionDueDate: body.resolutionDueDate ? new Date(body.resolutionDueDate) : existing.resolutionDueDate,
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process technical acceptance decision" }, { status: 400 });
  }
}

