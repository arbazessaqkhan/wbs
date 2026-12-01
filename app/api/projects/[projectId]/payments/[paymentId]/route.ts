import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";
import { toPaise, toBigIntPaise, bigIntPaiseToRupees } from "@/lib/financial-precision";
import {
  assertCanTechnicallyVerify,
  assertCanFinanceScrutinize,
  assertCanApproveBill,
  assertCanRecordDisbursement,
  BILL_STATUSES,
} from "@/lib/bill-workflow";
import { evaluateStatutoryDeductions } from "@/lib/statutory-deductions";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; paymentId: string }> }
) {
  try {
    const { paymentId } = await params;
    const payment = await db.payment.findUnique({
      where: { id: paymentId },
      include: {
        milestone: true,
        paymentTerm: true,
        project: {
          include: {
            work: true,
            company: true,
          },
        },
        billAllocations: {
          include: {
            scopeItem: true,
            mbAllocations: true,
          },
        },
        disbursements: {
          orderBy: { paymentDate: "desc" },
        },
        billAudits: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!payment) {
      return NextResponse.json({ error: "Bill / payment record not found" }, { status: 404 });
    }

    return NextResponse.json(payment);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch bill" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; paymentId: string }> }
) {
  return NextResponse.json(
    {
      error:
        "Physical deletion of financial records is prohibited by JKSPDC audit safeguards. Use controlled status transitions (e.g. RETURNED_FOR_CORRECTION or REJECTED) to release allocations while preserving historical audit evidence.",
    },
    { status: 405 }
  );
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; paymentId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated. Please log in first." }, { status: 401 });
    }

    const { projectId, paymentId } = await params;
    const body = await req.json();

    const existingPayment = await db.payment.findUnique({
      where: { id: paymentId },
      include: {
        billAllocations: true,
        disbursements: true,
        project: { include: { company: true } },
      },
    });

    if (!existingPayment) {
      return NextResponse.json({ error: "Bill record not found" }, { status: 404 });
    }

    const action = body.action || "UPDATE";

    // =================================================================
    // ACTION 1: TECHNICAL VERIFICATION (Site Engineer / Nodal Officer)
    // =================================================================
    if (action === "TECHNICAL_VERIFY") {
      assertCanTechnicallyVerify(user);

      const decision = body.technicalStatus || "VERIFIED"; // VERIFIED, PARTIALLY_VERIFIED, RETURNED_FOR_CORRECTION, REJECTED
      const technicalRemarks = body.technicalRemarks || body.remarks || "Technical verification completed.";
      const technicalEvidence = body.technicalEvidence || null;
      const acceptedAmount = body.technicalAcceptedAmount !== undefined ? parseFloat(body.technicalAcceptedAmount) : existingPayment.grossAmount;
      const acceptedPaise = toBigIntPaise(acceptedAmount);

      const isReturned = decision === "RETURNED_FOR_CORRECTION";
      const isRejected = decision === "REJECTED";
      const nextStatus = isReturned
        ? BILL_STATUSES.RETURNED_FOR_CORRECTION
        : isRejected
        ? BILL_STATUSES.REJECTED
        : BILL_STATUSES.TECHNICALLY_VERIFIED;

      const updated = await db.$transaction(async (tx) => {
        // If returned or rejected, release allocation reservations
        if (isReturned || isRejected) {
          await tx.billItemAllocation.updateMany({
            where: { paymentId },
            data: { status: isReturned ? "ADJUSTED" : "REJECTED" },
          });
        }

        const res = await tx.payment.update({
          where: { id: paymentId },
          data: {
            technicalStatus: decision,
            technicalVerifiedById: user.id,
            technicalVerifiedByName: user.name || user.email,
            technicalVerifiedAt: new Date(),
            technicalRemarks,
            technicalEvidence,
            technicalAcceptedAmount: acceptedAmount,
            technicalAcceptedPaise: acceptedPaise,
            siteVerified: !isReturned && !isRejected,
            status: nextStatus,
            pendingReason: isReturned || isRejected ? technicalRemarks : null,
          },
          include: {
            billAllocations: true,
            billAudits: true,
          },
        });

        // Audit entry
        await tx.billAllocationAudit.create({
          data: {
            paymentId,
            action: `TECHNICAL_${decision}`,
            actorId: user.id,
            actorName: user.name || user.email,
            actorRole: user.role,
            amountPaise: acceptedPaise,
            details: `Technical verification decision '${decision}' by ${user.name} (${user.role}). Remarks: ${technicalRemarks}. Evidence: ${technicalEvidence || "N/A"}.`,
          },
        });

        return res;
      });

      return NextResponse.json({ payment: updated, ...updated });
    }

    // =================================================================
    // ACTION 2: FINANCE SCRUTINY & STATUTORY RE-CALCULATION
    // =================================================================
    if (action === "FINANCE_SCRUTINIZE") {
      assertCanFinanceScrutinize(user);

      const decision = body.financeStatus || "SCRUTINIZED"; // SCRUTINIZED, RECOMMENDED, RETURNED_FOR_CORRECTION, REJECTED
      const financeRemarks = body.financeRemarks || body.remarks || "Financial scrutiny and deduction check completed.";
      const isReturned = decision === "RETURNED_FOR_CORRECTION";
      const isRejected = decision === "REJECTED";

      const nextStatus = isReturned
        ? BILL_STATUSES.RETURNED_FOR_CORRECTION
        : isRejected
        ? BILL_STATUSES.REJECTED
        : BILL_STATUSES.FINANCE_SCRUTINIZED;

      const grossBasis = existingPayment.technicalAcceptedAmount || existingPayment.grossAmount || 0;

      // Evaluate exact statutory deductions with BigInt precision
      const invoiceDateStr = existingPayment.invoiceDate
        ? existingPayment.invoiceDate.toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0];

      const statutoryResult = evaluateStatutoryDeductions(
        grossBasis,
        {
          invoiceDateStr,
          creditDateStr:
            body.creditDate ||
            (existingPayment.invoiceDate
              ? existingPayment.invoiceDate.toISOString().split("T")[0]
              : undefined),
          paymentDateStr: body.paymentDate || undefined,
        },
        {
          companyId: existingPayment.project.company?.id,
          companyName: existingPayment.project.company?.name || "Contractor",
          panNumber: existingPayment.project.company?.panNumber || null,
          panVerified: false,
          classification: "COMPANY",
          supplierStateCode: "01",
        },
        {
          projectId: existingPayment.projectId,
          totalContractValue: existingPayment.project.contractValue || 0,
          cumulativeBilledGrossRupees: 0,
          retentionPercent: body.retentionPercent
            ? parseFloat(body.retentionPercent)
            : existingPayment.retentionDeduction > 0
            ? 5
            : 0,
          retentionCeilingPercent: 5.0,
        },
        {
          gstRatePercent: existingPayment.gstRate || 18,
          ldAmountRupees: body.ldDeduction ? parseFloat(body.ldDeduction) : existingPayment.ldDeduction,
          advanceRecoveryRupees: body.advanceRecovery ? parseFloat(body.advanceRecovery) : existingPayment.advanceRecovery,
          workClassification:
            existingPayment.billType === "SUPPLY_EQUIPMENT"
              ? "EQUIPMENT_SUPPLY"
              : existingPayment.billType === "IT_CONSULTANCY"
              ? "CONSULTANCY_SERVICES"
              : "CIVIL_CONSTRUCTION",
        }
      );

      const updated = await db.$transaction(async (tx) => {
        if (isReturned || isRejected) {
          await tx.billItemAllocation.updateMany({
            where: { paymentId },
            data: { status: isReturned ? "ADJUSTED" : "REJECTED" },
          });
        } else {
          await tx.billItemAllocation.updateMany({
            where: { paymentId },
            data: { status: "AUDITED" },
          });
        }

        const res = await tx.payment.update({
          where: { id: paymentId },
          data: {
            financeStatus: decision,
            financeAudited: !isReturned && !isRejected,
            financeAuditedBy: user.name || user.email,
            financeAuditedAt: new Date(),
            financeRemarks,
            financeVerifiedAmount: statutoryResult.grossClaimRupees,
            financeVerifiedPaise: statutoryResult.grossClaimPaise,
            status: nextStatus,
            amount: statutoryResult.netDisbursableRupees,
            dueAmount: statutoryResult.netDisbursableRupees,
            grossAmount: statutoryResult.grossClaimRupees,
            gstRate: statutoryResult.gstRatePercent,
            gstAmount: statutoryResult.gstAmountRupees,
            ldDeduction: statutoryResult.deductions.liquidatedDamages.deductionAmountRupees,
            retentionDeduction: statutoryResult.deductions.retention.deductionAmountRupees,
            tdsDeduction: statutoryResult.deductions.incomeTaxTds.deductionAmountRupees,
            gstTdsDeduction: statutoryResult.deductions.gstTds.deductionAmountRupees,
            labourCessDeduction: statutoryResult.deductions.bocwCess.deductionAmountRupees,
            advanceRecovery: statutoryResult.deductions.advanceRecovery.deductionAmountRupees,
            netDisbursableAmount: statutoryResult.netDisbursableRupees,
            netDisbursablePaise: statutoryResult.netDisbursablePaise,
            statutoryDeductionsSnapshot: JSON.stringify(statutoryResult),
            pendingReason: isReturned || isRejected ? financeRemarks : null,
          },
          include: {
            billAllocations: true,
            billAudits: true,
          },
        });

        await tx.billAllocationAudit.create({
          data: {
            paymentId,
            action: `FINANCE_${decision}`,
            actorId: user.id,
            actorName: user.name || user.email,
            actorRole: user.role,
            amountPaise: statutoryResult.netDisbursablePaise,
            details: `Finance scrutiny decision '${decision}' by ${user.name} (${user.role}). Verified Net Payable: ₹${statutoryResult.netDisbursableRupees.toLocaleString("en-IN")}. Remarks: ${financeRemarks}.`,
          },
        });

        return res;
      });

      return NextResponse.json({ payment: updated, ...updated });
    }

    // =================================================================
    // ACTION 3: FORMAL BILL APPROVAL (Competent Authority / Sanction Order)
    // =================================================================
    if (action === "APPROVE_BILL") {
      const actorWithDelegation = {
        ...user,
        ...(body.delegation ? { financialDelegation: body.delegation } : {}),
      };
      const delegation = assertCanApproveBill(actorWithDelegation, existingPayment);

      const approvalReference = body.approvalReference || `SANCTION-${Date.now().toString().slice(-6)}`;
      const approvalRemarks = body.approvalRemarks || body.remarks || "Bill approved and sanctioned for disbursement.";

      const updated = await db.$transaction(async (tx) => {
        // Mark allocations as PASSED / committed
        await tx.billItemAllocation.updateMany({
          where: { paymentId },
          data: { status: "PASSED" },
        });

        const res = await tx.payment.update({
          where: { id: paymentId },
          data: {
            approvalStatus: "APPROVED",
            approvedById: user.id,
            approvedByName: user.name || user.email,
            approvedAt: new Date(),
            approvalRemarks,
            approvalReference,
            status: BILL_STATUSES.APPROVED_FOR_PAYMENT,
            milestoneApproved: true,
          },
          include: {
            billAllocations: true,
            billAudits: true,
          },
        });

        await tx.billAllocationAudit.create({
          data: {
            paymentId,
            action: "APPROVED_FOR_PAYMENT",
            actorId: user.id,
            actorName: user.name || user.email,
            actorRole: user.role,
            amountPaise: existingPayment.netDisbursablePaise || toBigIntPaise(existingPayment.netDisbursableAmount),
            details: `Sanction approval granted by ${user.name} (${user.role}). Order Ref: ${approvalReference}. Delegation Ref: ${delegation.delegationOrderRef || "Official"}. Bill ready for disbursement release.`,
          },
        });

        return res;
      });

      return NextResponse.json({ payment: updated, ...updated });
    }

    // =================================================================
    // ACTION 4: RETURN FOR CORRECTION / RESUBMISSION
    // =================================================================
    if (action === "RESUBMIT") {
      const remarks = body.remarks || "Bill resubmitted with corrections.";

      const updated = await db.$transaction(async (tx) => {
        const nextRev = (existingPayment.revisionNumber || 1) + 1;

        // Restore allocations to REQUESTED
        await tx.billItemAllocation.updateMany({
          where: { paymentId },
          data: { status: "REQUESTED" },
        });

        const res = await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: BILL_STATUSES.RESUBMITTED,
            technicalStatus: "PENDING",
            revisionNumber: nextRev,
            pendingReason: remarks,
          },
          include: {
            billAllocations: true,
            billAudits: true,
          },
        });

        await tx.billAllocationAudit.create({
          data: {
            paymentId,
            action: "RESUBMITTED",
            actorId: user.id,
            actorName: user.name || user.email,
            actorRole: user.role,
            details: `Bill resubmitted (Revision #${nextRev}) by ${user.name} (${user.role}). Remarks: ${remarks}.`,
          },
        });

        return res;
      });

      return NextResponse.json({ payment: updated, ...updated });
    }

    if (action === "RETURN_FOR_CORRECTION") {
      const reason = body.reason || body.remarks || "Returned for correction / documentation discrepancy.";

      const updated = await db.$transaction(async (tx) => {
        // Release quantity reservation while preserving allocations and history
        await tx.billItemAllocation.updateMany({
          where: { paymentId },
          data: { status: "ADJUSTED" },
        });

        const res = await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: BILL_STATUSES.RETURNED_FOR_CORRECTION,
            pendingReason: reason,
          },
          include: {
            billAllocations: true,
            billAudits: true,
          },
        });

        await tx.billAllocationAudit.create({
          data: {
            paymentId,
            action: "RETURNED_FOR_CORRECTION",
            actorId: user.id,
            actorName: user.name || user.email,
            actorRole: user.role,
            details: `Bill returned to submitter for correction by ${user.name} (${user.role}). Reason: ${reason}. Historical allocations preserved.`,
          },
        });

        return res;
      });

      return NextResponse.json({ payment: updated, ...updated });
    }

    if (action === "REJECT_BILL") {
      const reason = body.reason || body.remarks || "Bill formally rejected.";

      const updated = await db.$transaction(async (tx) => {
        await tx.billItemAllocation.updateMany({
          where: { paymentId },
          data: { status: "REJECTED" },
        });

        const res = await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: BILL_STATUSES.REJECTED,
            pendingReason: reason,
          },
          include: {
            billAllocations: true,
            billAudits: true,
          },
        });

        await tx.billAllocationAudit.create({
          data: {
            paymentId,
            action: "REJECTED",
            actorId: user.id,
            actorName: user.name || user.email,
            actorRole: user.role,
            details: `Bill formally rejected by ${user.name} (${user.role}). Reason: ${reason}. Measurement allocations released.`,
          },
        });

        return res;
      });

      return NextResponse.json(updated);
    }

    // =================================================================
    // ACTION 5: LEGACY / STANDARD UPDATE
    // =================================================================
    const updateData: any = {};
    if (body.status) updateData.status = body.status;
    if (body.raBillNumber !== undefined) updateData.raBillNumber = body.raBillNumber;
    if (body.invoiceNumber !== undefined) updateData.invoiceNumber = body.invoiceNumber;
    if (body.invoiceDate !== undefined) updateData.invoiceDate = body.invoiceDate ? new Date(body.invoiceDate) : null;
    if (body.grossAmount !== undefined) {
      updateData.grossAmount = parseFloat(body.grossAmount);
      updateData.approvedGrossPaise = toBigIntPaise(updateData.grossAmount);
    }
    if (body.netDisbursableAmount !== undefined) {
      updateData.netDisbursableAmount = parseFloat(body.netDisbursableAmount);
      updateData.netDisbursablePaise = toBigIntPaise(updateData.netDisbursableAmount);
    }
    if (body.voucherNumber !== undefined) updateData.voucherNumber = body.voucherNumber;
    if (body.bankTxnRef !== undefined) updateData.bankTxnRef = body.bankTxnRef;
    if (body.pendingReason !== undefined) updateData.pendingReason = body.pendingReason;

    const res = await db.payment.update({
      where: { id: paymentId },
      data: updateData,
      include: {
        billAllocations: true,
        disbursements: true,
        billAudits: true,
      },
    });

    return NextResponse.json(res);
  } catch (error: any) {
    const msg = error.message || "Failed to update bill record";
    const isForbidden =
      msg.toLowerCase().includes("security violation") ||
      msg.toLowerCase().includes("not authorized") ||
      msg.toLowerCase().includes("access denied") ||
      msg.toLowerCase().includes("cannot approve") ||
      msg.toLowerCase().includes("cannot technically verify") ||
      msg.toLowerCase().includes("cannot perform financial scrutiny");
    return NextResponse.json({ error: msg }, { status: isForbidden ? 403 : 500 });
  }
}
