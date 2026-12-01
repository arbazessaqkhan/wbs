/**
 * JKSPDC Work-Level Execution Progress Aggregation
 *
 * Implements authoritative weighted progress aggregation across awarded contract packages.
 * Strictly prevents using unexplained arithmetic averages as authoritative figures.
 * Formally discloses the approved weighting basis, formula, and package-level breakdown.
 */

export interface PackageProgressItem {
  id: string;
  code: string;
  title: string;
  contractorName?: string | null;
  contractValue: number;
  averageProgressPercent: number;
  verifiedProgressPercent?: number;
  reportedProgressPercent?: number;
  openNcrsCount: number;
  totalMbEntries?: number;
}

export interface PackageProgressBreakdownItem extends PackageProgressItem {
  relativeWeightPercent: number; // e.g., 68.5%
  weightedContributionPercent: number; // e.g., 68.5% * 40% = 27.4%
}

export interface WorkExecutionProgressAggregation {
  authoritativeProgressPercent: number;
  weightingBasis: "CONTRACT_VALUE_WEIGHTED_INDICATOR" | "SINGLE_PACKAGE" | "NO_PACKAGES";
  calculationMethod: string;
  arithmeticMeanReference: number;
  totalPackagesCount: number;
  totalWorkPackagesValue: number;
  packageBreakdown: PackageProgressBreakdownItem[];
  totalOpenNcrs: number;
  totalMbEntries: number;
  totalInspections: number;
  totalTechnicalRecords: number;
  auditDisclosure: string;
  isManagementIndicatorOnly: boolean;
  legalDisclaimer: string;
}

export function calculateWorkExecutionProgress(
  packages: PackageProgressItem[],
  counts?: {
    totalInspections?: number;
    totalTechnicalRecords?: number;
  }
): WorkExecutionProgressAggregation {
  const totalPackages = packages.length;
  const legalDisclaimer =
    "Disclosed management indicator for executive tracking only. Not an automatic bill valuation formula and not an official physical progress certification. Methodology under departmental review; not a formally confirmed JKSPDC standard.";

  if (totalPackages === 0) {
    return {
      authoritativeProgressPercent: 0,
      weightingBasis: "NO_PACKAGES",
      calculationMethod: "No awarded packages linked to this Work",
      arithmeticMeanReference: 0,
      totalPackagesCount: 0,
      totalWorkPackagesValue: 0,
      packageBreakdown: [],
      totalOpenNcrs: 0,
      totalMbEntries: 0,
      totalInspections: counts?.totalInspections || 0,
      totalTechnicalRecords: counts?.totalTechnicalRecords || 0,
      auditDisclosure: "No active awarded contract packages to aggregate.",
      isManagementIndicatorOnly: true,
      legalDisclaimer,
    };
  }

  const totalValue = packages.reduce((sum, p) => sum + (p.contractValue || 0), 0);
  const totalOpenNcrs = packages.reduce((sum, p) => sum + (p.openNcrsCount || 0), 0);
  const totalMbEntries = packages.reduce((sum, p) => sum + (p.totalMbEntries || 0), 0);

  // Unweighted arithmetic average (provided only as a statistical reference)
  const arithmeticMean =
    Math.round(
      (packages.reduce((sum, p) => sum + (p.averageProgressPercent || 0), 0) / totalPackages) * 10
    ) / 10;

  // If only one package, its progress is authoritative directly
  if (totalPackages === 1) {
    const single = packages[0];
    return {
      authoritativeProgressPercent: single.averageProgressPercent,
      weightingBasis: "SINGLE_PACKAGE",
      calculationMethod: "Direct progress of sole awarded package (Management Indicator)",
      arithmeticMeanReference: single.averageProgressPercent,
      totalPackagesCount: 1,
      totalWorkPackagesValue: single.contractValue || 0,
      packageBreakdown: [
        {
          ...single,
          relativeWeightPercent: 100,
          weightedContributionPercent: single.averageProgressPercent,
        },
      ],
      totalOpenNcrs,
      totalMbEntries,
      totalInspections: counts?.totalInspections || 0,
      totalTechnicalRecords: counts?.totalTechnicalRecords || 0,
      auditDisclosure: `Sole package ${single.code} (${single.title}) represents 100% of awarded Work scope.`,
      isManagementIndicatorOnly: true,
      legalDisclaimer,
    };
  }

  // Multi-package: If contract values exist, weight by package contract value
  if (totalValue > 0) {
    let weightedSum = 0;
    const breakdown: PackageProgressBreakdownItem[] = packages.map((pkg) => {
      const val = pkg.contractValue || 0;
      const weightRatio = val / totalValue;
      const relativeWeightPercent = Math.round(weightRatio * 1000) / 10;
      const contribution = Math.round(pkg.averageProgressPercent * weightRatio * 10) / 10;
      weightedSum += pkg.averageProgressPercent * weightRatio;

      return {
        ...pkg,
        relativeWeightPercent,
        weightedContributionPercent: contribution,
      };
    });

    const authoritative = Math.round(weightedSum * 10) / 10;

    return {
      authoritativeProgressPercent: authoritative,
      weightingBasis: "CONTRACT_VALUE_WEIGHTED_INDICATOR",
      calculationMethod:
      "Contract-Value-Weighted Management Indicator: Sum of (Package Progress % × Package Award Value) / Total Awarded Packages Value. Disclosed management indicator for executive tracking only; not an automatic bill valuation formula or official physical progress certification. Methodology under departmental review; not a formally confirmed JKSPDC standard.",
      arithmeticMeanReference: arithmeticMean,
      totalPackagesCount: totalPackages,
      totalWorkPackagesValue: totalValue,
      packageBreakdown: breakdown,
      totalOpenNcrs,
      totalMbEntries,
      totalInspections: counts?.totalInspections || 0,
      totalTechnicalRecords: counts?.totalTechnicalRecords || 0,
      auditDisclosure: `Contract-value-weighted progress is ${authoritative}% across ${totalPackages} packages (Total: ₹${totalValue.toLocaleString("en-IN")}). Disclosed management indicator only; not an approved methodology or billing basis.`,
      isManagementIndicatorOnly: true,
      legalDisclaimer,
    };
  }

  // Fallback if packages have zero contract value
  const equalWeightPercent = Math.round((100 / totalPackages) * 10) / 10;
  const breakdown: PackageProgressBreakdownItem[] = packages.map((pkg) => ({
    ...pkg,
    relativeWeightPercent: equalWeightPercent,
    weightedContributionPercent: Math.round((pkg.averageProgressPercent / totalPackages) * 10) / 10,
  }));

  return {
    authoritativeProgressPercent: arithmeticMean,
    weightingBasis: "CONTRACT_VALUE_WEIGHTED_INDICATOR",
    calculationMethod: "Equal Weighting Management Indicator (Contract values not recorded)",
    arithmeticMeanReference: arithmeticMean,
    totalPackagesCount: totalPackages,
    totalWorkPackagesValue: 0,
    packageBreakdown: breakdown,
    totalOpenNcrs,
    totalMbEntries,
    totalInspections: counts?.totalInspections || 0,
    totalTechnicalRecords: counts?.totalTechnicalRecords || 0,
    auditDisclosure: `Arithmetic average across ${totalPackages} packages (Contract values not recorded).`,
    isManagementIndicatorOnly: true,
    legalDisclaimer,
  };
}

