import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { evaluateBankGuaranteeStatus } from "@/lib/contract-administration";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ workId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { workId } = await params;
    const work = await db.work.findUnique({
      where: { id: workId },
      include: {
        projects: {
          include: {
            delayEvents: true,
            eotRequests: true,
            ldAssessments: true,
            variations: { include: { items: true } },
            bankGuarantees: true,
            phases: true,
          },
        },
      },
    });

    if (!work) return NextResponse.json({ error: "Work not found" }, { status: 404 });

    // Package-level contract administration summaries
    const packageSummaries = work.projects.map((pkg) => {
      // Delays breakdown
      const delays = pkg.delayEvents || [];
      const delayAttribution = {
        total: delays.length,
        contractor: delays.filter((d) => d.delayClassification === "CONTRACTOR_ATTRIBUTABLE").length,
        jkspdc: delays.filter((d) => d.delayClassification === "JKSPDC_ATTRIBUTABLE").length,
        forceMajeure: delays.filter((d) => d.delayClassification === "FORCE_MAJEURE").length,
        concurrent: delays.filter((d) => d.delayClassification === "CONCURRENT_DELAY").length,
        undetermined: delays.filter((d) => d.delayClassification === "UNDETERMINED_DISPUTED").length,
      };

      // EOT breakdown
      const eots = pkg.eotRequests || [];
      const approvedEots = eots.filter((e) => e.decision === "APPROVED" || e.decision === "PARTLY_APPROVED");
      const totalApprovedEotDays = approvedEots.reduce((sum, e) => sum + (e.approvedExtensionDays || 0), 0);

      // LD breakdown
      const lds = pkg.ldAssessments || [];
      const totalPotentialLd = lds.reduce((sum, l) => sum + (l.calculatedPotentialLdAmount || 0), 0);
      const approvedLds = lds.filter((l) => l.decisionStatus === "APPROVED");
      const totalApprovedLd = approvedLds.reduce((sum, l) => sum + (l.approvedLdAmount || 0), 0);
      const totalRecoveredLd = lds.reduce((sum, l) => sum + (l.recoveredAmount || 0), 0);

      // Variations breakdown
      const variations = pkg.variations || [];
      const approvedVariations = variations.filter((v) => v.status === "APPROVED" || v.status === "RATIFIED");
      const netApprovedVariationFinancialImpact = approvedVariations.reduce(
        (sum, v) => sum + (v.financialImpact || 0),
        0
      );

      // Securities breakdown
      const bgs = (pkg.bankGuarantees || []).map((b) => ({
        ...b,
        eval: evaluateBankGuaranteeStatus(b),
      }));

      const activeBgs = bgs.filter((b) => b.eval.status === "ACTIVE" || b.eval.status === "EXTENDED" || b.eval.status === "AMENDED");
      const totalActiveSecuredAmount = activeBgs.reduce((sum, b) => sum + b.eval.activeAmountRupees, 0);
      const expiringSoonCount = activeBgs.filter((b) => b.eval.isExpiringSoon30Days).length;
      const claimPeriodCount = bgs.filter((b) => b.eval.isClaimPeriodActive).length;

      const isLegacyTest = pkg.contractValue <= 1000 || /test/i.test(pkg.title) || /test/i.test(pkg.contractorName || "");

      return {
        packageId: pkg.id,
        packageCode: pkg.code,
        packageTitle: pkg.title,
        contractorName: pkg.contractorName,
        contractCategory: pkg.contractCategory || "CIVIL",
        status: pkg.status,
        contractValue: pkg.contractValue,
        revisedAuthorizedValue: pkg.contractValue,
        originalCompletionDate: pkg.contractualCompletionDate,
        totalApprovedEotDays,
        delayAttribution,
        isLegacyTestPackage: isLegacyTest,
        isOperationalPackage: !isLegacyTest,
        eot: {
          totalSubmitted: eots.length,
          totalApproved: approvedEots.length,
          totalDays: totalApprovedEotDays,
        },
        ld: {
          totalAssessments: lds.length,
          potentialExposureRupees: totalPotentialLd,
          approvedLdRupees: totalApprovedLd,
          recoveredRupees: totalRecoveredLd,
        },
        variations: {
          totalVariations: variations.length,
          approvedCount: approvedVariations.length,
          netApprovedFinancialImpact: netApprovedVariationFinancialImpact,
        },
        securities: {
          totalCount: bgs.length,
          activeCount: activeBgs.length,
          totalActiveAmount: totalActiveSecuredAmount,
          expiringSoon30DaysCount: expiringSoonCount,
          claimPeriodActiveCount: claimPeriodCount,
          releasedCount: bgs.filter((b) => b.status === "RELEASED").length,
          invokedCount: bgs.filter((b) => b.status === "INVOKED").length,
        },
      };
    });

    // SAFEGUARD: Separate operational packages from legacy test projects (such as PDC-38)
    // to strictly prevent test projects from contaminating operational financial totals & dashboards
    const operationalPackages = packageSummaries.filter((p) => !p.isLegacyTestPackage);
    const testPackages = packageSummaries.filter((p) => p.isLegacyTestPackage);

    // Work-level aggregate
    const workAggregate = {
      workId: work.id,
      workReference: work.workReference,
      workTitle: work.title,
      packagesCount: operationalPackages.length,
      totalPackagesCountIncludingTest: packageSummaries.length,
      legacyTestPackagesCount: testPackages.length,
      totalAuthorizedValue: operationalPackages.reduce((acc, p) => acc + p.contractValue, 0),
      grossAuthorizedValueIncludingTest: packageSummaries.reduce((acc, p) => acc + p.contractValue, 0),
      totalDelaysCount: operationalPackages.reduce((acc, p) => acc + p.delayAttribution.total, 0),
      totalEotDaysGranted: operationalPackages.reduce((acc, p) => acc + p.totalApprovedEotDays, 0),
      totalPotentialLdExposure: operationalPackages.reduce((acc, p) => acc + p.ld.potentialExposureRupees, 0),
      totalApprovedLdRecoveries: operationalPackages.reduce((acc, p) => acc + p.ld.approvedLdRupees, 0),
      totalNetVariationImpact: operationalPackages.reduce((acc, p) => acc + p.variations.netApprovedFinancialImpact, 0),
      totalActiveSecuritiesAmount: operationalPackages.reduce((acc, p) => acc + p.securities.totalActiveAmount, 0),
      totalSecuritiesExpiringSoon: operationalPackages.reduce((acc, p) => acc + p.securities.expiringSoon30DaysCount, 0),
    };

    return NextResponse.json({
      workAggregate,
      packages: packageSummaries,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch work contract administration" }, { status: 500 });
  }
}

