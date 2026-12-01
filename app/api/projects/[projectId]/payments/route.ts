import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireProjectAccess } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";
import { validateAndAllocateBillQuantities } from "@/lib/bill-reconciliation";
import { toPaise, toBigIntPaise, bigIntPaiseToRupees } from "@/lib/financial-precision";
import {
  assertCanSubmitBill,
  validateNonCivilBillLineItems,
  BILL_TYPES,
  BILL_STATUSES,
  BillType,
} from "@/lib/bill-workflow";
import { evaluateStatutoryDeductions } from "@/lib/statutory-deductions";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const { user, forbidden } = await requireProjectAccess(req, projectId);
    if (forbidden) return forbidden;

    const url = new URL(req.url);
    const billType = url.searchParams.get("billType");
    const status = url.searchParams.get("status");
    const excludeDemo = url.searchParams.get("excludeDemo") === "true";

    const whereClause: any = { projectId };
    if (billType) whereClause.billType = billType;
    if (status) whereClause.status = status;
    if (excludeDemo) {
      whereClause.projectId = { not: { startsWith: "pkg-demo-" } };
    }

    const payments = await db.payment.findMany({
      where: whereClause,
      include: {
        milestone: true,
        paymentTerm: true,
        project: {
          select: {
            id: true,
            title: true,
            code: true,
            contractValue: true,
            workId: true,
            work: {
              select: {
                id: true,
                workReference: true,
                title: true,
                approvedEstimate: true,
              },
            },
          },
        },
        billAllocations: {
          include: {
            scopeItem: {
              select: {
                id: true,
                itemNumber: true,
                description: true,
                unit: true,
                acceptedRate: true,
                itemType: true,
              },
            },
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
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(payments);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch bills" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const { user, forbidden } = await requireProjectAccess(req, projectId, "canAdd", "PAYMENTS");
    if (forbidden) return forbidden;

    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { company: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project package not found" }, { status: 404 });
    }

    // 1. Server-side permission check (including contractor package assignment isolation)
    assertCanSubmitBill(user, project);

    const body = await req.json();

    const billType: BillType = (body.billType && BILL_TYPES[body.billType as BillType]) || BILL_TYPES.RA_BILL;
    const isCivilQuantityBill = billType === BILL_TYPES.RA_BILL;
    const isFinalBill = billType === BILL_TYPES.FINAL_BILL;

    // Check line items or civil allocations
    const civilAllocationsInput = Array.isArray(body.allocations) && body.allocations.length > 0 ? body.allocations : null;
    const nonCivilItemsInput = Array.isArray(body.lineItems) && body.lineItems.length > 0 ? body.lineItems : null;

    // 2. Prevent accidental duplicate registration
    const invoiceNumber = body.invoiceNumber ? body.invoiceNumber.trim() : null;
    const raBillNumber = body.raBillNumber ? body.raBillNumber.trim() : `BILL-${Date.now().toString().slice(-6)}`;

    if (invoiceNumber && !body.isResubmission) {
      const existing = await db.payment.findFirst({
        where: {
          projectId,
          invoiceNumber,
          status: { notIn: ["REJECTED", "CANCELLED"] },
        },
      });
      if (existing) {
        return NextResponse.json(
          {
            error: `Duplicate bill submission rejected: Invoice number '${invoiceNumber}' is already registered under this package (Bill #${existing.raBillNumber || existing.id}).`,
          },
          { status: 409 }
        );
      }
    }

    // Final Bill Gatekeeper: Ensure all prior bills are settled
    if (isFinalBill) {
      const openBills = await db.payment.findMany({
        where: {
          projectId,
          status: { notIn: ["PAID", "RELEASED", "REJECTED", "CANCELLED"] },
        },
      });
      if (openBills.length > 0) {
        return NextResponse.json(
          {
            error: `Cannot submit Final Bill: There are ${openBills.length} unsettled bills still in progress. All prior running bills must be fully paid and settled before submitting the Final Bill.`,
            openBillsCount: openBills.length,
          },
          { status: 400 }
        );
      }
    }

    // Determine submission channel and party
    const isInternalEntry = user.role !== "CONTRACTOR";
    const submissionChannel = body.submissionChannel || (isInternalEntry ? "PHYSICAL_ENTRY" : "PORTAL");
    const submittingParty = body.submittingParty || (user.role === "CONTRACTOR" ? (project.company?.name || user.name) : "Contractor Official Submission");
    const submittingPartyRole = body.submittingPartyRole || (user.role === "CONTRACTOR" ? "CONTRACTOR_AUTHORIZED_REP" : "EXTERNAL_SUBMITTER");

    // Execute atomic creation & allocation inside transaction
    const result = await db.$transaction(async (tx) => {
      // Create initial bill record
      const payment = await tx.payment.create({
        data: {
          projectId,
          milestoneId: body.milestoneId || null,
          paymentTermId: body.paymentTermId || null,
          title: body.title || `${billType.replace(/_/g, " ")} Submission - ${raBillNumber}`,
          amount: 0,
          dueAmount: 0,
          grossAmount: 0,
          gstRate: body.gstRate ? parseFloat(body.gstRate) : 18,
          gstAmount: 0,
          raBillNumber,
          invoiceNumber,
          invoiceDate: body.invoiceDate ? new Date(body.invoiceDate) : null,
          billingPeriodStart: body.billingPeriodStart ? new Date(body.billingPeriodStart) : null,
          billingPeriodEnd: body.billingPeriodEnd ? new Date(body.billingPeriodEnd) : null,
          receivedDate: body.receivedDate ? new Date(body.receivedDate) : new Date(),
          claimPurpose: body.claimPurpose || body.description || null,
          submittingParty,
          submittingPartyRole,
          submissionChannel,
          receivingOfficerId: isInternalEntry ? user.id : null,
          receivingOfficerName: isInternalEntry ? (user.name || user.email) : null,
          enteredById: user.id,
          enteredByName: user.name || user.email,
          supportingDocuments: body.supportingDocuments ? JSON.stringify(body.supportingDocuments) : null,
          revisionNumber: body.revisionNumber || 1,
          parentBillId: body.parentBillId || null,
          billType,
          isFinalBill,
          status: BILL_STATUSES.SUBMITTED,
          technicalStatus: "PENDING",
          financeStatus: "PENDING",
          approvalStatus: "PENDING",
          milestoneApproved: false,
          siteVerified: false,
          docsComplete: true,
          pendingReason: body.remarks || null,
        },
      });

      // Audit entry for submission
      await tx.billAllocationAudit.create({
        data: {
          paymentId: payment.id,
          action: "SUBMITTED",
          actorId: user.id,
          actorName: user.name || user.email,
          actorRole: user.role,
          details: `Bill #${raBillNumber} (${billType}) registered via ${submissionChannel} by ${user.name} (${user.role}). Submitting party: ${submittingParty}.`,
        },
      });

      // A) Civil Quantity Bill with exact Measurement Book traceability
      if (civilAllocationsInput) {
        const { financialBreakdown, statutoryResult, allocations } = await validateAndAllocateBillQuantities(
          tx,
          projectId,
          payment.id,
          civilAllocationsInput,
          {
            id: user.id,
            name: user.name || user.email,
            role: user.role,
          },
          {
            invoiceDateStr: body.invoiceDate ? new Date(body.invoiceDate).toISOString().split("T")[0] : undefined,
            creditDateStr: body.creditDate ? new Date(body.creditDate).toISOString().split("T")[0] : undefined,
            paymentDateStr: body.paymentDate ? new Date(body.paymentDate).toISOString().split("T")[0] : undefined,
            materialsValueRupees: body.materialsValue ? parseFloat(body.materialsValue) : undefined,
            isMaterialSeparatelySpecifiedInInvoice: body.isMaterialSeparatelySpecifiedInInvoice ?? (Boolean(body.materialsValue) && parseFloat(body.materialsValue) > 0),
            workClassification: body.workClassification,
            isCustomerOrAssociateSupplied: body.isCustomerOrAssociateSupplied,
            customerMaterialChallanOrRef: body.customerMaterialChallanOrRef,
            constructionCostBasisRupees: body.constructionCostBasisRupees ? parseFloat(body.constructionCostBasisRupees) : undefined,
            directBocwRemittance: body.directBocwRemittance,
            ratesOverride: {
              gstRatePercent: body.gstRate ? parseFloat(body.gstRate) : undefined,
              ldAmountRupees: body.ldDeduction ? parseFloat(body.ldDeduction) : undefined,
              advanceRecoveryRupees: body.advanceRecovery ? parseFloat(body.advanceRecovery) : undefined,
              customRetentionPercent: body.retentionPercent ? parseFloat(body.retentionPercent) : undefined,
            },
          }
        );

        return await tx.payment.update({
          where: { id: payment.id },
          data: {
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
            claimedGrossPaise: statutoryResult.grossClaimPaise,
            verifiedGrossPaise: statutoryResult.grossClaimPaise,
            approvedGrossPaise: statutoryResult.grossClaimPaise,
            netDisbursablePaise: statutoryResult.netDisbursablePaise,
            calculationBreakdown: JSON.stringify(financialBreakdown),
            statutoryDeductionsSnapshot: JSON.stringify(statutoryResult),
          },
          include: {
            billAllocations: {
              include: {
                scopeItem: true,
                mbAllocations: true,
              },
            },
            billAudits: true,
            project: true,
          },
        });
      }

      // B) Non-Civil Bill (Supply / Milestone / IT / Service / Advance / Final)
      if (nonCivilItemsInput) {
        const { allocations, totalGrossClaimRupees, totalGrossClaimPaise } = await validateNonCivilBillLineItems(
          tx,
          projectId,
          payment.id,
          billType,
          nonCivilItemsInput,
          {
            id: user.id,
            name: user.name || user.email,
            role: user.role,
          }
        );

        // Evaluate statutory deductions without forcing civil MB
        const invoiceDateStr = body.invoiceDate
          ? new Date(body.invoiceDate).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0];

        const statutoryResult = evaluateStatutoryDeductions(
          totalGrossClaimRupees,
          {
            invoiceDateStr,
            creditDateStr: body.creditDate ? new Date(body.creditDate).toISOString().split("T")[0] : undefined,
            paymentDateStr: body.paymentDate ? new Date(body.paymentDate).toISOString().split("T")[0] : undefined,
          },
          {
            companyId: project.company?.id,
            companyName: project.company?.name || "Contractor",
            panNumber: project.company?.panNumber || null,
            panVerified: false,
            classification: "COMPANY",
            supplierStateCode: "01",
          },
          {
            projectId,
            totalContractValue: project.contractValue || 0,
            cumulativeBilledGrossRupees: 0,
            retentionPercent: body.retentionPercent ? parseFloat(body.retentionPercent) : (billType === "SUPPLY_EQUIPMENT" ? 5 : 0),
            retentionCeilingPercent: 5.0,
          },
          {
            gstRatePercent: body.gstRate ? parseFloat(body.gstRate) : 18,
            ldAmountRupees: body.ldDeduction ? parseFloat(body.ldDeduction) : 0,
            advanceRecoveryRupees: body.advanceRecovery ? parseFloat(body.advanceRecovery) : 0,
            workClassification:
              billType === "SUPPLY_EQUIPMENT"
                ? "EQUIPMENT_SUPPLY"
                : billType === "CONSULTANCY_SERVICES"
                ? "CONSULTANCY_SERVICES"
                : "OTHER_CONTRACT",
          }
        );

        return await tx.payment.update({
          where: { id: payment.id },
          data: {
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
            claimedGrossPaise: statutoryResult.grossClaimPaise,
            verifiedGrossPaise: statutoryResult.grossClaimPaise,
            approvedGrossPaise: statutoryResult.grossClaimPaise,
            netDisbursablePaise: statutoryResult.netDisbursablePaise,
            statutoryDeductionsSnapshot: JSON.stringify(statutoryResult),
          },
          include: {
            billAllocations: {
              include: {
                scopeItem: true,
              },
            },
            billAudits: true,
            project: true,
          },
        });
      }

      // C) Fallback: Lump-sum or single-claim entry
      const grossAmount = parseFloat(body.grossAmount || body.amount || 0);
      const gstRate = parseFloat(body.gstRate || 18);
      const gstAmount = parseFloat(body.gstAmount || (grossAmount * gstRate) / 100);
      const totalClaim = grossAmount + gstAmount;

      const grossPaise = toBigIntPaise(grossAmount);
      const netPaise = toBigIntPaise(totalClaim);

      return await tx.payment.update({
        where: { id: payment.id },
        data: {
          amount: totalClaim,
          dueAmount: totalClaim,
          grossAmount,
          gstRate,
          gstAmount,
          claimedGrossPaise: grossPaise,
          verifiedGrossPaise: grossPaise,
          approvedGrossPaise: grossPaise,
          netDisbursableAmount: totalClaim,
          netDisbursablePaise: netPaise,
        },
        include: {
          billAllocations: true,
          billAudits: true,
          project: true,
        },
      });
    });

    // Send notifications to Finance Officers and Site Engineers
    try {
      const projTitle = project.title || projectId;
      const billNo = result.raBillNumber || "Bill";
      const amtStr = `₹${result.amount.toLocaleString("en-IN")}`;

      await notifyByRoles(
        ["SITE_ENGINEER", "NODAL_OFFICER"],
        {
          title: `🔔 New Bill Submitted — Technical Verification Required`,
          message: `${billType.replace(/_/g, " ")} #${billNo} (${amtStr}) submitted for package '${projTitle}'. Technical inspection & verification required.`,
          projectId,
        },
        user.id
      );

      await notifyByRoles(
        ["FINANCE_OFFICER"],
        {
          title: `🔔 New Bill Registered`,
          message: `${billType.replace(/_/g, " ")} #${billNo} (${amtStr}) logged for '${projTitle}'.`,
          projectId,
        },
        user.id
      );
    } catch (_) {}

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    const isConflict =
      error.message &&
      (error.message.includes("Concurrency conflict") ||
        error.message.includes("exceeds remaining") ||
        error.message.includes("Double billing prevented") ||
        error.message.includes("Duplicate bill"));

    return NextResponse.json(
      { error: error.message || "Failed to register bill submission" },
      { status: isConflict ? 409 : 500 }
    );
  }
}
