import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import {
  reconcileFinancialDischarge,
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
        variations: true,
        payments: true,
        bankGuarantees: true,
        warrantyObligations: { include: { defects: true } },
      },
    });

    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const activeDlpCount = project.warrantyObligations.filter((w) => w.status !== "COMPLETED").length;
    const openDefectsCount = project.warrantyObligations
      .flatMap((w) => w.defects || [])
      .filter((d) => d.status !== "CLOSED").length;

    const reconciliation = reconcileFinancialDischarge({
      contractValue: project.contractValue || 0,
      variations: project.variations,
      payments: project.payments,
      bankGuarantees: project.bankGuarantees,
      activeDlpObligationsCount: activeDlpCount,
      openDefectsCount,
    });

    return NextResponse.json({
      projectId,
      projectCode: project.code,
      projectTitle: project.title,
      contractorName: project.contractorName,
      reconciliation,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch discharge reconciliation" }, { status: 500 });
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
        variations: true,
        payments: true,
        bankGuarantees: true,
        warrantyObligations: { include: { defects: true } },
      },
    });

    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();
    const action = body.action;

    // AUTHORIZE RETENTION DISCHARGE
    if (action === "DISCHARGE_RETENTION") {
      const activeDlpCount = project.warrantyObligations.filter((w) => w.status !== "COMPLETED").length;
      const openDefectsCount = project.warrantyObligations
        .flatMap((w) => w.defects || [])
        .filter((d) => d.status !== "CLOSED").length;

      const rec = reconcileFinancialDischarge({
        contractValue: project.contractValue || 0,
        variations: project.variations,
        payments: project.payments,
        bankGuarantees: project.bankGuarantees,
        activeDlpObligationsCount: activeDlpCount,
        openDefectsCount,
      });

      if (!rec.isEligibleForRetentionRelease) {
        return NextResponse.json(
          { error: `Ineligible for retention release: ${rec.retentionReleaseIneligibilityReason}` },
          { status: 400 }
        );
      }

      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      const releaseAmt = parseFloat(body.releaseAmount || rec.netRetentionHeld);
      const delegation = assertCanApproveCompletionDecision(actorWithDelegation, "DISCHARGE_RETENTION", {
        projectId,
        workId: project.workId,
        amountRupees: releaseAmt,
      });

      return NextResponse.json({
        success: true,
        message: `Retention discharge of ₹${releaseAmt.toLocaleString("en-IN")} authorized under Delegation Order ${delegation.delegationOrderRef}. Reusable in B4.2 payment disbursement.`,
        authorizedAmount: releaseAmt,
        delegationRef: delegation.delegationOrderRef,
      });
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process discharge action" }, { status: 400 });
  }
}

