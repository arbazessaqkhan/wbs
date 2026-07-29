import { DelayClassification } from "@prisma/client";

export interface DelayCalculationInput {
  plannedDate: Date | string;
  actualDate: Date | string;
  contractValue: number;
  ldRatePerDay?: number; // Default 0.005 (0.5% per day or standard contractual rate)
  maxLdPercentage?: number; // Default 10%
  delayAttribution: "CONTRACTOR" | "JKSPDC" | "APPROVED_EXTENSION" | "NONE";
  reason: string;
}

export interface DelayCalculationResult {
  delayDays: number;
  classification: DelayClassification;
  ldApplied: boolean;
  ldAmount: number;
  extensionDaysGranted: number;
  summary: string;
}

/**
 * Calculates delay days, classifies responsibility, and computes financial exposure (Liquidated Damages or Extension of Time).
 */
export function calculateDelayAndLD(input: DelayCalculationInput): DelayCalculationResult {
  const planned = new Date(input.plannedDate);
  const actual = new Date(input.actualDate);
  
  // Calculate difference in days
  const diffMs = actual.getTime() - planned.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays <= 0) {
    return {
      delayDays: 0,
      classification: DelayClassification.NO_DELAY,
      ldApplied: false,
      ldAmount: 0,
      extensionDaysGranted: 0,
      summary: "Work completed on or ahead of planned baseline schedule.",
    };
  }

  const ldRate = input.ldRatePerDay ?? 0.005;
  const maxLdPct = input.maxLdPercentage ?? 10.0;
  const maxLdCap = (input.contractValue * maxLdPct) / 100;

  switch (input.delayAttribution) {
    case "CONTRACTOR": {
      const calculatedLd = Math.min(diffDays * (input.contractValue * ldRate), maxLdCap);
      return {
        delayDays: diffDays,
        classification: DelayClassification.CONTRACTOR_DELAY,
        ldApplied: true,
        ldAmount: Math.round(calculatedLd * 100) / 100,
        extensionDaysGranted: 0,
        summary: `Contractor delay of ${diffDays} day(s). Liquidated Damages (LD) of ₹${calculatedLd.toLocaleString("en-IN")} applied as per contract terms.`,
      };
    }

    case "JKSPDC": {
      return {
        delayDays: diffDays,
        classification: DelayClassification.JKSPDC_DELAY,
        ldApplied: false,
        ldAmount: 0,
        extensionDaysGranted: diffDays,
        summary: `JKSPDC-caused delay of ${diffDays} day(s). Eligible for Extension of Time (EOT) without LD penalty.`,
      };
    }

    case "APPROVED_EXTENSION": {
      return {
        delayDays: diffDays,
        classification: DelayClassification.APPROVED_EXTENSION,
        ldApplied: false,
        ldAmount: 0,
        extensionDaysGranted: diffDays,
        summary: `Approved contractual extension of ${diffDays} day(s) granted by Nodal Officer.`,
      };
    }

    default:
      return {
        delayDays: diffDays,
        classification: DelayClassification.NO_DELAY,
        ldApplied: false,
        ldAmount: 0,
        extensionDaysGranted: 0,
        summary: `Delay of ${diffDays} day(s) recorded without financial adjustment.`,
      };
  }
}
