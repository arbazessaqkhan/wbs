import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { assertCanApproveCompletionDecision } from "@/lib/completion-management";

export const dynamic = "force-dynamic";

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
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();

    if (!body.amcObligationId || !body.actualDate || !body.workPerformed) {
      return NextResponse.json(
        { error: "Missing required fields: amcObligationId, actualDate, workPerformed" },
        { status: 400 }
      );
    }

    const amc = await db.contractAmcObligation.findUnique({
      where: { id: body.amcObligationId },
    });
    if (!amc || amc.projectId !== projectId) {
      return NextResponse.json({ error: "AMC obligation not found" }, { status: 404 });
    }

    // Evaluate SLA compliance against contract commitments
    let slaCompliant = true;
    const respHours = body.responseTimeHours !== undefined ? parseFloat(body.responseTimeHours) : null;
    const resHours = body.resolutionTimeHours !== undefined ? parseFloat(body.resolutionTimeHours) : null;

    if (amc.maxResponseHours && respHours !== null && respHours > amc.maxResponseHours) {
      slaCompliant = false;
    }
    if (amc.maxResolutionHours && resHours !== null && resHours > amc.maxResolutionHours) {
      slaCompliant = false;
    }

    const count = await db.contractAmcVisit.count({ where: { projectId } });
    const visitRef = body.visitRef || `VISIT-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const visit = await db.contractAmcVisit.create({
      data: {
        amcObligationId: body.amcObligationId,
        projectId,
        workId: project.workId,
        visitRef,
        visitType: body.visitType || "SCHEDULED_PREVENTIVE",
        scheduledDate: body.scheduledDate ? new Date(body.scheduledDate) : null,
        actualDate: new Date(body.actualDate),
        incidentReportedAt: body.incidentReportedAt ? new Date(body.incidentReportedAt) : null,
        responseAt: body.responseAt ? new Date(body.responseAt) : null,
        resolvedAt: body.resolvedAt ? new Date(body.resolvedAt) : null,
        responseTimeHours: respHours,
        resolutionTimeHours: resHours,
        measuredUptimePercentage: body.measuredUptimePercentage ? parseFloat(body.measuredUptimePercentage) : amc.targetUptimePercentage,
        slaCompliant,
        workPerformed: body.workPerformed.trim(),
        serviceReportNumber: body.serviceReportNumber || null,
        serviceReportUrl: body.serviceReportUrl || null,
        contractorPersonnel: body.contractorPersonnel || null,
        status: "SUBMITTED",
        linkedPaymentId: body.linkedPaymentId || null,
        linkedBillNumber: body.linkedBillNumber || null,
        supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
      },
    });

    return NextResponse.json(visit, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to record AMC service visit" }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();
    const visitId = body.visitId;
    if (!visitId) {
      return NextResponse.json({ error: "Missing visitId" }, { status: 400 });
    }

    const visit = await db.contractAmcVisit.findUnique({
      where: { id: visitId },
    });
    if (!visit || visit.projectId !== projectId) {
      return NextResponse.json({ error: "AMC visit record not found" }, { status: 404 });
    }

    const action = body.action || "VERIFY";

    if (action === "VERIFY" || body.status === "ACCEPTED") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      assertCanApproveCompletionDecision(actorWithDelegation, "VERIFY_AMC_SERVICE", {
        projectId,
        workId: project.workId,
      });

      const updated = await db.contractAmcVisit.update({
        where: { id: visitId },
        data: {
          status: body.status || "ACCEPTED",
          verificationRemarks: body.verificationRemarks || body.remarks || "Service verified and accepted against contractual SLA.",
          verifiedById: user.id,
          verifiedByName: user.name || "Verifying Officer",
          verifiedAt: new Date(),
          linkedPaymentId: body.linkedPaymentId || visit.linkedPaymentId,
          linkedBillNumber: body.linkedBillNumber || visit.linkedBillNumber,
        },
      });

      return NextResponse.json(updated);
    }

    // Link visit to B4.2 Bill without duplicate billing system
    if (action === "LINK_TO_BILL") {
      const paymentId = body.paymentId;
      if (!paymentId) return NextResponse.json({ error: "Missing paymentId to link" }, { status: 400 });

      const payment = await db.payment.findUnique({ where: { id: paymentId } });
      if (!payment || payment.projectId !== projectId) {
        return NextResponse.json({ error: "Bill / payment not found in this project" }, { status: 404 });
      }

      const updated = await db.contractAmcVisit.update({
        where: { id: visitId },
        data: {
          linkedPaymentId: paymentId,
          linkedBillNumber: payment.raBillNumber || payment.invoiceNumber || `Bill-${paymentId.slice(-6)}`,
        },
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update AMC visit" }, { status: 400 });
  }
}

