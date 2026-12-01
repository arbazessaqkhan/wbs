import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork } from "@/lib/work-rbac";
import { evaluateWorkClosureGate } from "@/lib/completion-management";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ workId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { workId } = await params;
    const hasAccess = await canUserAccessWork(user, workId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied to work completion" }, { status: 403 });
    }

    const work = await db.work.findUnique({
      where: { id: workId },
      include: {
        projects: {
          include: {
            completionReadiness: { orderBy: { updatedAt: "desc" }, take: 1 },
            technicalAcceptances: { orderBy: { createdAt: "desc" }, take: 1 },
            completionCertificates: { where: { status: "ISSUED" }, take: 1 },
            handovers: { orderBy: { createdAt: "desc" }, take: 1 },
            warrantyObligations: { include: { defects: true } },
            amcObligations: { include: { serviceVisits: true } },
            packageClosure: true,
            payments: { select: { isFinalBill: true, status: true } },
          },
        },
        formalClosure: true,
      },
    });

    if (!work) return NextResponse.json({ error: "Work record not found" }, { status: 404 });

    // SAFEGUARD (Matter 1 & 2): Strictly isolate legacy test packages (PDC-38) from operational counts and summaries
    const isLegacyTest = (p: any) =>
      (p.contractValue || 0) <= 1000 ||
      /test/i.test(p.title) ||
      /test/i.test(p.contractorName || "") ||
      p.code === "PDC-38";

    const packageSummaries = work.projects.map((pkg) => {
      const isTest = isLegacyTest(pkg);
      const readiness = pkg.completionReadiness[0] || null;
      const techAccept = pkg.technicalAcceptances[0] || null;
      const cert = pkg.completionCertificates[0] || null;
      const handover = pkg.handovers[0] || null;
      const warranties = pkg.warrantyObligations || [];
      const openDefects = warranties.flatMap((w) => w.defects || []).filter((d) => d.status !== "CLOSED");
      const activeAmcs = (pkg.amcObligations || []).filter((a) => a.status === "ACTIVE");
      const closure = pkg.packageClosure || null;

      return {
        id: pkg.id,
        code: pkg.code,
        title: pkg.title,
        contractorName: pkg.contractorName,
        contractValue: pkg.contractValue,
        status: pkg.status,
        isLegacyTestPackage: isTest,
        isOperationalPackage: !isTest,
        readinessStatus: readiness ? readiness.status : "NOT_STARTED",
        technicalAcceptanceStatus: techAccept ? techAccept.decisionStatus : "NOT_SUBMITTED",
        completionCertificateNumber: cert ? cert.certificateNumber : null,
        isCompletionCertified: Boolean(cert && cert.status === "ISSUED"),
        handoverStatus: handover ? handover.status : "NOT_INITIATED",
        activeWarrantiesCount: warranties.filter((w) => w.status !== "COMPLETED").length,
        openDefectsCount: openDefects.length,
        activeAmcCount: activeAmcs.length,
        isPackageClosed: Boolean(closure && (closure.status === "FORMALLY_CLOSED" || closure.status === "CLOSED_WITH_EXCEPTIONS")),
        closureStatus: closure ? closure.status : "OPEN",
      };
    });

    const operationalPackages = packageSummaries.filter((p) => !p.isLegacyTestPackage);
    const testPackages = packageSummaries.filter((p) => p.isLegacyTestPackage);

    const gateEvaluation = evaluateWorkClosureGate({
      id: work.id,
      projects: work.projects.map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        isLegacyTestPackage: isLegacyTest(p),
        packageClosure: p.packageClosure,
      })),
      departmentalWorkClosed: true,
      sharedObligationsResolved: true,
    });

    const closureGate = {
      readyForClosure: gateEvaluation.canCloseWork,
      canCloseWork: gateEvaluation.canCloseWork,
      allOperationalPackagesClosed:
        operationalPackages.length > 0 &&
        gateEvaluation.closedPackagesCount === operationalPackages.length,
      operationalPackagesCount: operationalPackages.length,
      closedOperationalPackagesCount: gateEvaluation.closedPackagesCount,
      legacyTestPackagesCount: testPackages.length,
      blockers: gateEvaluation.blockingReasons,
      unclosedPackages: gateEvaluation.unclosedPackages,
    };

    return NextResponse.json({
      work: {
        id: work.id,
        workReference: work.workReference,
        title: work.title,
        status: work.status,
        approvedEstimate: work.approvedEstimate,
        formalClosure: work.formalClosure,
      },
      workId: work.id,
      workReference: work.workReference,
      workTitle: work.title,
      approvedEstimate: work.approvedEstimate,
      operationalPackagesCount: operationalPackages.length,
      legacyTestPackagesCount: testPackages.length,
      closedOperationalPackagesCount: gateEvaluation.closedPackagesCount,
      allPackagesClosed: closureGate.allOperationalPackagesClosed,
      closureGate,
      gateEvaluation,
      formalClosure: work.formalClosure,
      packages: packageSummaries,
      packageSummaries: packageSummaries,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch work completion summary" }, { status: 500 });
  }
}

