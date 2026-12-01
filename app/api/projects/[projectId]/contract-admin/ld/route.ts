import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { calculatePotentialLd } from "@/lib/contract-administration";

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
      include: { assignedUsers: true, consortiumCompanies: true, phases: true, payments: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied to project LD assessments" }, { status: 403 });
    }

    const assessments = await db.contractLdAssessment.findMany({
      where: { projectId },
      include: { recoveryPayment: { select: { id: true, raBillNumber: true, invoiceNumber: true } } },
      orderBy: { assessmentDate: "desc" },
    });

    // Compute live potential exposure alert for display
    const originalDate = project.contractualCompletionDate ||
      (project.phases && project.phases.length > 0 && project.phases[project.phases.length - 1]?.plannedEnd
        ? project.phases[project.phases.length - 1].plannedEnd!
        : new Date());

    const liveExposure = calculatePotentialLd({
      contractOriginalCompletionDate: originalDate,
      approvedEotDays: 0,
      assessmentDate: new Date(),
      excludedExcusedDays: 0,
      concurrentDelayDays: 0,
      applicableLdRateDaily: project.ldRatePerDay || 0.005,
      contractualCapPercentage: project.maxLdPercentage || 10.0,
      contractAuthorisedValueRupees: project.contractValue || 0,
    });

    return NextResponse.json({
      assessments,
      liveExposureAlert: liveExposure,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch LD assessments" }, { status: 500 });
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
      include: { assignedUsers: true, consortiumCompanies: true, phases: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Contractors cannot initiate LD assessments against themselves
    if (user.role === "CONTRACTOR") {
      return NextResponse.json({ error: "Contractors cannot initiate Liquidated Damages assessments." }, { status: 403 });
    }

    const body = await req.json();

    const originalCompletionDate = body.contractOriginalCompletionDate
      ? new Date(body.contractOriginalCompletionDate)
      : (project.contractualCompletionDate || new Date());

    const assessmentDate = body.assessmentDate ? new Date(body.assessmentDate) : new Date();
    const approvedEotDays = parseInt(body.approvedEotDays || 0, 10);
    const excludedExcusedDays = parseInt(body.excludedExcusedDays || 0, 10);
    const concurrentDelayDays = parseInt(body.concurrentDelayDays || 0, 10);
    const applicableLdRateDaily = parseFloat(body.applicableLdRateDaily || project.ldRatePerDay || 0.005);
    const contractualCapPercentage = parseFloat(body.contractualCapPercentage || project.maxLdPercentage || 10.0);
    const contractAuthorisedValue = parseFloat(body.contractAuthorisedValue || project.contractValue || 0);

    // Calculate potential exposure using financial engine with concurrency evaluation
    const calc = calculatePotentialLd({
      contractOriginalCompletionDate: originalCompletionDate,
      approvedEotDays,
      assessmentDate,
      excludedExcusedDays,
      concurrentDelayDays,
      concurrencyTreatment: body.concurrencyTreatment,
      concurrencyApportionmentPercent: body.concurrencyApportionmentPercent !== undefined ? parseFloat(body.concurrencyApportionmentPercent) : undefined,
      concurrencyContractBasis: body.concurrencyContractBasis,
      concurrencyReasoning: body.concurrencyReasoning,
      applicableLdRateDaily,
      contractualCapPercentage,
      contractAuthorisedValueRupees: contractAuthorisedValue,
    });

    const count = await db.contractLdAssessment.count({ where: { projectId } });
    const assessmentRef = body.assessmentRef || `LD-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const concurrencyAuditNote = concurrentDelayDays > 0
      ? `[Concurrency Treatment: ${calc.concurrencyTreatment} (${calc.concurrencyDeductedDays} days deducted). Basis: ${calc.concurrencyContractBasis}. Note: ${calc.concurrencyReasoning}]`
      : null;

    const combinedRemarks = [body.officerRecommendationRemarks, concurrencyAuditNote].filter(Boolean).join(" ");

    const assessment = await db.contractLdAssessment.create({
      data: {
        projectId,
        workId: project.workId,
        assessmentRef,
        relevantContractClause: body.relevantContractClause || "GCC Clause 32.1 / Liquidated Damages for Delay",
        contractOriginalCompletionDate: originalCompletionDate,
        approvedEotDays,
        effectiveCompletionDate: calc.effectiveCompletionDate,
        assessmentDate,
        delayDaysTotal: calc.delayDaysTotal,
        excludedExcusedDays,
        concurrentDelayDays,
        netLdDelayDays: calc.netLdDelayDays,
        applicableLdRateDaily,
        contractualCapPercentage,
        contractAuthorisedValue,
        calculatedPotentialLdAmount: calc.calculatedPotentialLdAmount,
        noticeReference: body.noticeReference ? body.noticeReference.trim() : null,
        noticeIssuedDate: body.noticeIssuedDate ? new Date(body.noticeIssuedDate) : null,
        officerRecommendationRemarks: combinedRemarks || null,
        decisionStatus: "PROPOSED", // CRITICAL SAFEGUARD: Never automatically approved!
        recoveryStatus: "PENDING_RECOVERY",
        createdById: user.id,
        createdByName: user.name || "Officer",
      },
    });

    return NextResponse.json(assessment, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create LD assessment" }, { status: 500 });
  }
}

