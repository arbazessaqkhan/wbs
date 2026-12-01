import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import {
  evaluatePackageClosureGate,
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
        technicalAcceptances: { orderBy: { createdAt: "desc" }, take: 1 },
        completionCertificates: { where: { status: "ISSUED" }, take: 1 },
        handovers: { orderBy: { createdAt: "desc" }, take: 1 },
        warrantyObligations: { include: { defects: true } },
        amcObligations: { include: { serviceVisits: true } },
        payments: true,
        bankGuarantees: true,
        variations: true,
        packageClosure: true,
      },
    });

    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const gateEvaluation = evaluatePackageClosureGate({
      technicalAcceptance: project.technicalAcceptances[0] || null,
      completionCertificate: project.completionCertificates[0] || null,
      handover: project.handovers[0] || null,
      warrantyObligations: project.warrantyObligations,
      amcObligations: project.amcObligations,
      payments: project.payments,
      bankGuarantees: project.bankGuarantees,
      isDepartmental: project.contractCategory === "DEPARTMENTAL",
    });

    const activeDlpCount = project.warrantyObligations.filter((w) => w.status !== "COMPLETED").length;
    const openDefectsCount = project.warrantyObligations
      .flatMap((w) => w.defects || [])
      .filter((d) => d.status !== "CLOSED").length;

    const financialReconciliation = reconcileFinancialDischarge({
      contractValue: project.contractValue || 0,
      variations: project.variations,
      payments: project.payments,
      bankGuarantees: project.bankGuarantees,
      activeDlpObligationsCount: activeDlpCount,
      openDefectsCount,
    });

    return NextResponse.json({
      closureRecord: project.packageClosure,
      gateEvaluation,
      financialReconciliation,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch closure evaluation" }, { status: 500 });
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
        technicalAcceptances: { orderBy: { createdAt: "desc" }, take: 1 },
        completionCertificates: { where: { status: "ISSUED" }, take: 1 },
        handovers: { orderBy: { createdAt: "desc" }, take: 1 },
        warrantyObligations: { include: { defects: true } },
        amcObligations: { include: { serviceVisits: true } },
        payments: true,
        bankGuarantees: true,
        variations: true,
      },
    });

    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();

    const gateEvaluation = evaluatePackageClosureGate({
      technicalAcceptance: project.technicalAcceptances[0] || null,
      completionCertificate: project.completionCertificates[0] || null,
      handover: project.handovers[0] || null,
      warrantyObligations: project.warrantyObligations,
      amcObligations: project.amcObligations,
      payments: project.payments,
      bankGuarantees: project.bankGuarantees,
      isDepartmental: project.contractCategory === "DEPARTMENTAL",
    });

    const allowsExceptions = Boolean(body.exceptionsAllowed);
    if (!gateEvaluation.canBeClosed && !allowsExceptions) {
      return NextResponse.json(
        {
          error: `Mandatory closure obligations unresolved: ${gateEvaluation.blockingReasons.join("; ")}. An authorized exception order is required to proceed.`,
          blockingReasons: gateEvaluation.blockingReasons,
        },
        { status: 400 }
      );
    }

    if (allowsExceptions && (!body.authorizedExceptionOrderRef || !body.exceptionsJustification)) {
      return NextResponse.json(
        {
          error: "Closure with exceptions requires both 'authorizedExceptionOrderRef' and 'exceptionsJustification'.",
        },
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

    const delegation = assertCanApproveCompletionDecision(actorWithDelegation, "CLOSE_PACKAGE", {
      projectId,
      workId: project.workId,
      hasExceptions: allowsExceptions,
      exceptionOrderRef: body.authorizedExceptionOrderRef,
    });

    const activeDlpCount = project.warrantyObligations.filter((w) => w.status !== "COMPLETED").length;
    const openDefectsCount = project.warrantyObligations
      .flatMap((w) => w.defects || [])
      .filter((d) => d.status !== "CLOSED").length;

    const financialReconciliation = reconcileFinancialDischarge({
      contractValue: project.contractValue || 0,
      variations: project.variations,
      payments: project.payments,
      bankGuarantees: project.bankGuarantees,
      activeDlpObligationsCount: activeDlpCount,
      openDefectsCount,
    });

    const targetStatus = allowsExceptions ? "CLOSED_WITH_EXCEPTIONS" : "FORMALLY_CLOSED";
    const closureRef = body.closureRef || `CLOSE-${project.code}-${Date.now().toString().slice(-4)}`;

    const closure = await db.$transaction(async (tx) => {
      // Create or update Package Closure record
      const rec = await tx.contractPackageClosure.upsert({
        where: { projectId },
        create: {
          projectId,
          workId: project.workId,
          closureRef,
          status: targetStatus,
          closureDate: new Date(),
          technicalAcceptanceSatisfied: gateEvaluation.conditions.technicalAcceptance,
          completionCertificateSatisfied: gateEvaluation.conditions.completionCertificate,
          takingOverSatisfied: gateEvaluation.conditions.takingOver,
          dlpSatisfied: gateEvaluation.conditions.dlpSatisfied,
          amcSatisfied: gateEvaluation.conditions.amcSatisfied,
          finalBillSettled: gateEvaluation.conditions.finalBillSettled,
          retentionDischarged: gateEvaluation.conditions.retentionDischarged,
          securitiesDischarged: gateEvaluation.conditions.securitiesDischarged,
          disputesResolved: gateEvaluation.conditions.disputesResolved,
          asBuiltDocsArchived: gateEvaluation.conditions.asBuiltDocsArchived,
          exceptionsAllowed: allowsExceptions,
          exceptionsJustification: body.exceptionsJustification || null,
          authorizedExceptionOrderRef: body.authorizedExceptionOrderRef || null,
          finalContractValue: financialReconciliation.revisedAuthorizedValue,
          totalPaidToContractor: financialReconciliation.totalNetDisbursed,
          totalRecoveriesAndDeductions:
            financialReconciliation.totalAdvanceRecovered +
            financialReconciliation.totalLdDeducted +
            financialReconciliation.totalStatutoryTdsDeducted,
          remainingFinancialCommitment: financialReconciliation.outstandingApprovedPayable,
          closedById: user.id,
          closedByName: user.name || "Competent Authority",
          closedByRole: user.role,
          closureOrderRef: body.closureOrderRef || `ORDER/CLOSE/${project.code}/${Date.now()}`,
          delegationRef: delegation.delegationOrderRef,
          closureRemarks: body.closureRemarks || body.remarks || null,
          supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
        },
        update: {
          closureRef,
          status: targetStatus,
          closureDate: new Date(),
          technicalAcceptanceSatisfied: gateEvaluation.conditions.technicalAcceptance,
          completionCertificateSatisfied: gateEvaluation.conditions.completionCertificate,
          takingOverSatisfied: gateEvaluation.conditions.takingOver,
          dlpSatisfied: gateEvaluation.conditions.dlpSatisfied,
          amcSatisfied: gateEvaluation.conditions.amcSatisfied,
          finalBillSettled: gateEvaluation.conditions.finalBillSettled,
          retentionDischarged: gateEvaluation.conditions.retentionDischarged,
          securitiesDischarged: gateEvaluation.conditions.securitiesDischarged,
          disputesResolved: gateEvaluation.conditions.disputesResolved,
          asBuiltDocsArchived: gateEvaluation.conditions.asBuiltDocsArchived,
          exceptionsAllowed: allowsExceptions,
          exceptionsJustification: body.exceptionsJustification || null,
          authorizedExceptionOrderRef: body.authorizedExceptionOrderRef || null,
          finalContractValue: financialReconciliation.revisedAuthorizedValue,
          totalPaidToContractor: financialReconciliation.totalNetDisbursed,
          totalRecoveriesAndDeductions:
            financialReconciliation.totalAdvanceRecovered +
            financialReconciliation.totalLdDeducted +
            financialReconciliation.totalStatutoryTdsDeducted,
          remainingFinancialCommitment: financialReconciliation.outstandingApprovedPayable,
          closedById: user.id,
          closedByName: user.name || "Competent Authority",
          closedByRole: user.role,
          closureOrderRef: body.closureOrderRef || `ORDER/CLOSE/${project.code}/${Date.now()}`,
          delegationRef: delegation.delegationOrderRef,
          closureRemarks: body.closureRemarks || body.remarks || null,
        },
      });

      // Update Project status to COMPLETED / CLOSED
      await tx.project.update({
        where: { id: projectId },
        data: { status: "COMPLETED" },
      });

      return rec;
    });

    return NextResponse.json(closure, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process package closure" }, { status: 400 });
  }
}

