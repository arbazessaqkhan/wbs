import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork } from "@/lib/work-rbac";
import {
  evaluateWorkClosureGate,
  assertCanApproveCompletionDecision,
} from "@/lib/completion-management";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { workId } = await params;
    const hasAccess = await canUserAccessWork(user, workId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied to work closure" }, { status: 403 });
    }

    const work = await db.work.findUnique({
      where: { id: workId },
      include: {
        projects: {
          include: {
            packageClosure: true,
          },
        },
        formalClosure: true,
      },
    });

    if (!work) return NextResponse.json({ error: "Work record not found" }, { status: 404 });

    const body = await req.json();

    const isLegacyTest = (p: any) =>
      (p.contractValue || 0) <= 1000 || /test/i.test(p.title) || /test/i.test(p.contractorName || "");

    const gateEvaluation = evaluateWorkClosureGate({
      id: work.id,
      projects: work.projects.map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        isLegacyTestPackage: isLegacyTest(p),
        packageClosure: p.packageClosure,
      })),
      departmentalWorkClosed: body.departmentalWorkClosed !== false,
      sharedObligationsResolved: body.sharedObligationsResolved !== false,
    });

    if (!gateEvaluation.canCloseWork && !body.exceptionsAllowed) {
      return NextResponse.json(
        {
          error: `Cannot close Work: ${gateEvaluation.blockingReasons.join("; ")}`,
          blockingReasons: gateEvaluation.blockingReasons,
          unclosedPackages: gateEvaluation.unclosedPackages,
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

    const delegation = assertCanApproveCompletionDecision(actorWithDelegation, "CLOSE_WORK", {
      workId,
    });

    const closureRef = body.closureRef || `WORK-CLOSE-${work.workReference}-${Date.now().toString().slice(-4)}`;
    const targetStatus = body.exceptionsAllowed ? "CLOSED_WITH_EXCEPTIONS" : "FORMALLY_CLOSED";

    const formalClosure = await db.$transaction(async (tx) => {
      const rec = await tx.workFormalClosure.upsert({
        where: { workId },
        create: {
          workId,
          closureRef,
          status: targetStatus,
          closureDate: new Date(),
          allPackagesClosed: gateEvaluation.unclosedPackages.length === 0,
          departmentalWorkClosed: Boolean(gateEvaluation.departmentalWorkSatisfied),
          sharedObligationsResolved: Boolean(gateEvaluation.sharedObligationsSatisfied),
          finalApprovedWorkCost: work.approvedEstimate || 0,
          totalWorkDisbursements: parseFloat(body.totalWorkDisbursements || 0),
          closedById: user.id,
          closedByName: user.name || "Competent Authority",
          closureOrderRef: body.closureOrderRef || `ORDER/WORK-CLOSE/${work.workReference}/${Date.now()}`,
          delegationRef: delegation.delegationOrderRef,
          closureRemarks: body.closureRemarks || body.remarks || null,
        },
        update: {
          closureRef,
          status: targetStatus,
          closureDate: new Date(),
          allPackagesClosed: gateEvaluation.unclosedPackages.length === 0,
          departmentalWorkClosed: Boolean(gateEvaluation.departmentalWorkSatisfied),
          sharedObligationsResolved: Boolean(gateEvaluation.sharedObligationsSatisfied),
          finalApprovedWorkCost: work.approvedEstimate || 0,
          totalWorkDisbursements: parseFloat(body.totalWorkDisbursements || 0),
          closedById: user.id,
          closedByName: user.name || "Competent Authority",
          closureOrderRef: body.closureOrderRef || `ORDER/WORK-CLOSE/${work.workReference}/${Date.now()}`,
          delegationRef: delegation.delegationOrderRef,
          closureRemarks: body.closureRemarks || body.remarks || null,
        },
      });

      // Update Work status
      await tx.work.update({
        where: { id: workId },
        data: { status: "COMPLETED" },
      });

      return rec;
    });

    return NextResponse.json(formalClosure, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to execute work closure" }, { status: 400 });
  }
}

