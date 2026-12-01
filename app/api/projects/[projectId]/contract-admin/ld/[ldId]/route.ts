import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { assertCanApproveContractDecision } from "@/lib/contract-administration";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; ldId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, ldId } = await params;
    const ld = await db.contractLdAssessment.findUnique({
      where: { id: ldId },
      include: { project: true, recoveryPayment: true },
    });

    if (!ld || ld.projectId !== projectId) {
      return NextResponse.json({ error: "LD assessment not found" }, { status: 404 });
    }

    if (!canUserAccessPackage(user, ld.project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    return NextResponse.json(ld);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch LD assessment" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; ldId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, ldId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const ld = await db.contractLdAssessment.findUnique({
      where: { id: ldId },
    });
    if (!ld || ld.projectId !== projectId) {
      return NextResponse.json({ error: "LD assessment not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = body.action || "UPDATE";

    if (action === "CONTRACTOR_REPRESENTATION") {
      const updated = await db.contractLdAssessment.update({
        where: { id: ldId },
        data: {
          decisionStatus: "HEARING_REPRESENTATION",
          contractorRepresentationDate: new Date(),
          contractorRepresentationRemarks: body.contractorRepresentationRemarks || body.remarks,
          contractorRepresentationDocUrls: JSON.stringify(body.supportingDocUrls || []),
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "OFFICER_RECOMMENDATION") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot submit officer recommendations on LD." }, { status: 403 });
      }

      const recAmount = body.recommendedLdAmount !== undefined ? parseFloat(body.recommendedLdAmount) : ld.calculatedPotentialLdAmount;
      const updated = await db.contractLdAssessment.update({
        where: { id: ldId },
        data: {
          decisionStatus: "UNDER_SCRUTINY",
          recommendedLdAmount: recAmount,
          officerRecommendationRemarks: body.officerRecommendationRemarks || body.remarks,
          recommendedBy: user.name || "Nodal Officer",
          recommendedAt: new Date(),
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "APPROVE_LD") {
      const approvedAmount = parseFloat(body.approvedLdAmount ?? ld.recommendedLdAmount ?? ld.calculatedPotentialLdAmount);
      if (isNaN(approvedAmount) || approvedAmount <= 0) {
        return NextResponse.json({ error: "Approved LD amount must be a positive number" }, { status: 400 });
      }

      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      const delegation = assertCanApproveContractDecision(actorWithDelegation, "APPROVE_LD", {
        projectId,
        workId: project.workId,
        createdById: ld.createdById,
        approvedLdRupees: approvedAmount,
      });

      const updated = await db.contractLdAssessment.update({
        where: { id: ldId },
        data: {
          decisionStatus: "APPROVED",
          approvedLdAmount: approvedAmount,
          decisionReference: body.decisionReference || `LD-SANCTION-${Date.now()}`,
          decisionIssuedBy: user.name || "Sanctioning Authority",
          decisionIssuedAt: new Date(),
          decisionRemarks: body.decisionRemarks || body.remarks || "Liquidated Damages recovery formally sanctioned.",
          delegationRef: delegation.delegationOrderRef,
          recoveryStatus: "PENDING_RECOVERY",
        },
      });

      return NextResponse.json(updated);
    }

    if (action === "WAIVE_LD") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      const delegation = assertCanApproveContractDecision(actorWithDelegation, "APPROVE_LD", {
        projectId,
        workId: project.workId,
        createdById: ld.createdById,
      });

      const updated = await db.contractLdAssessment.update({
        where: { id: ldId },
        data: {
          decisionStatus: "WAIVED",
          approvedLdAmount: 0,
          decisionReference: body.decisionReference || `LD-WAIVER-${Date.now()}`,
          decisionIssuedBy: user.name || "Competent Authority",
          decisionIssuedAt: new Date(),
          decisionRemarks: body.decisionRemarks || body.remarks || "Liquidated damages waived by competent authority based on contractor representation.",
          delegationRef: delegation.delegationOrderRef,
          recoveryStatus: "WAIVED",
        },
      });

      return NextResponse.json(updated);
    }

    if (action === "ATTACH_TO_BILL") {
      // SAFEGUARD: Only an approved LD decision can enter bill deductions
      if (ld.decisionStatus !== "APPROVED" || !ld.approvedLdAmount || ld.approvedLdAmount <= 0) {
        return NextResponse.json(
          { error: "Only a formally approved LD sanction can be recovered from a bill. Proposed or unapproved LD cannot enter bill deductions." },
          { status: 400 }
        );
      }

      const currentRecovered = ld.recoveredAmount || 0;
      const remainingBalance = ld.approvedLdAmount - currentRecovered;
      if (ld.recoveryStatus === "FULLY_RECOVERED" || remainingBalance <= 0) {
        return NextResponse.json(
          { error: `This LD assessment has already been fully recovered (₹${currentRecovered.toLocaleString("en-IN")}).` },
          { status: 400 }
        );
      }

      const paymentId = body.paymentId;
      if (!paymentId) {
        return NextResponse.json({ error: "Missing paymentId to attach recovery to" }, { status: 400 });
      }

      const payment = await db.payment.findUnique({
        where: { id: paymentId },
      });
      if (!payment || payment.projectId !== projectId) {
        return NextResponse.json({ error: "Target bill/payment not found in this project" }, { status: 404 });
      }

      const requestedDeduct = body.recoveryAmount !== undefined && body.recoveryAmount !== null
        ? parseFloat(body.recoveryAmount)
        : remainingBalance;

      if (isNaN(requestedDeduct) || requestedDeduct <= 0) {
        return NextResponse.json({ error: "Recovery amount must be a positive number." }, { status: 400 });
      }

      // SAFEGUARD: Cumulative recovery cannot exceed approvedLdAmount
      const deductAmt = Math.min(remainingBalance, requestedDeduct);
      const newRecovered = currentRecovered + deductAmt;
      const newStatus = newRecovered >= ld.approvedLdAmount ? "FULLY_RECOVERED" : "PARTIALLY_RECOVERED";

      // SAFEGUARD: Historical recoveries remain traceable to their respective bill references
      const billLabel = payment.raBillNumber || payment.invoiceNumber || `Bill-${payment.id.slice(-6)}`;
      const recoveryEntry = `Bill ${billLabel}: ₹${deductAmt.toLocaleString("en-IN")}`;
      const existingRefs = ld.recoveryRef ? ld.recoveryRef.split("; ") : [];
      const updatedRecoveryRef = [...existingRefs, recoveryEntry].join("; ");

      const updated = await db.$transaction(async (tx) => {
        // Update Payment record deduction and recalculate net disbursable amount
        const updatedLdDeduction = (payment.ldDeduction || 0) + deductAmt;
        const totalDeductions =
          updatedLdDeduction +
          (payment.retentionDeduction || 0) +
          (payment.tdsDeduction || 0) +
          (payment.gstTdsDeduction || 0) +
          (payment.labourCessDeduction || 0) +
          (payment.advanceRecovery || 0);
        const grossWithGst = (payment.grossAmount || 0) + (payment.gstAmount || 0);
        const newNetDisbursable = Math.max(0, grossWithGst - totalDeductions);

        await tx.payment.update({
          where: { id: paymentId },
          data: {
            ldDeduction: updatedLdDeduction,
            netDisbursableAmount: newNetDisbursable,
          },
        });

        // Update LD record recovery: preserve approvedLdAmount, update cumulative recoveredAmount & status, append recovery history
        return await tx.contractLdAssessment.update({
          where: { id: ldId },
          data: {
            recoveryPaymentId: paymentId,
            recoveredAmount: newRecovered,
            recoveryStatus: newStatus,
            recoveryRef: updatedRecoveryRef,
          },
        });
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update LD assessment" }, { status: 400 });
  }
}

