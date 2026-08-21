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

export interface JkspdcExtensionInput {
  causeType: "FORCE_MAJEURE" | "JKSPDC_NO_LD" | "JKSPDC_WITH_LD" | "CONTRACTOR_LD_ONLY";
  scope: "ENTIRE_PROJECT" | "SPECIFIC_PHASE";
  extensionDays: number;
  contractValue: number;
  phaseValue?: number;
  ldPercentagePerWeek?: number; // e.g. 0.5% per week
  customLdAmount?: number;
  maxLdPercentage?: number; // default 10%
  ldCalculationBasis?: "TOTAL_CONTRACT_VALUE" | "PHASE_VALUE";
  reason: string;
}

export interface JkspdcExtensionResult {
  extensionDaysGranted: number;
  ldApplied: boolean;
  ldAmount: number;
  baseValueUsed: number;
  isCapped: boolean;
  maxCapAmount: number;
  classification: string;
  summary: string;
}

/**
 * Calculates JKSPDC extension and liquidated damages based on contractual rules,
 * supporting Force Majeure (extension only), JKSPDC without LD, and JKSPDC with LD
 * on either a particular phase or the entire project.
 */
export function calculateJkspdcExtension(input: JkspdcExtensionInput): JkspdcExtensionResult {
  const extDays = Math.max(0, parseInt(String(input.extensionDays || 0), 10));
  const maxLdPct = input.maxLdPercentage ?? 10.0;
  
  // Determine base value for LD calculation (Phase Value vs Total Contract Value)
  const isPhaseBasis = input.scope === "SPECIFIC_PHASE" && input.ldCalculationBasis === "PHASE_VALUE";
  const baseValue = isPhaseBasis && (input.phaseValue || 0) > 0 ? (input.phaseValue || 0) : input.contractValue;
  const maxCapAmount = (baseValue * maxLdPct) / 100;

  // 1. Force Majeure: Extension ONLY (No LD)
  if (input.causeType === "FORCE_MAJEURE") {
    return {
      extensionDaysGranted: extDays,
      ldApplied: false,
      ldAmount: 0,
      baseValueUsed: baseValue,
      isCapped: false,
      maxCapAmount,
      classification: "FORCE_MAJEURE_OR_EMPLOYER_DELAY_EOT",
      summary: `Force Majeure Extension granted: +${extDays} day(s). No Liquidated Damages (LD) applied.`,
    };
  }

  // 2. JKSPDC Departmental Delay: Extension WITHOUT LD
  if (input.causeType === "JKSPDC_NO_LD") {
    return {
      extensionDaysGranted: extDays,
      ldApplied: false,
      ldAmount: 0,
      baseValueUsed: baseValue,
      isCapped: false,
      maxCapAmount,
      classification: "JKSPDC_DEPARTMENT_DELAY_EOT",
      summary: `JKSPDC Departmental Extension granted: +${extDays} day(s) without LD penalty.`,
    };
  }

  // 3. JKSPDC Extension WITH LD
  if (input.causeType === "JKSPDC_WITH_LD") {
    let rawLd = 0;
    if (input.customLdAmount && input.customLdAmount > 0) {
      rawLd = input.customLdAmount;
    } else {
      const ratePerWeek = input.ldPercentagePerWeek ?? 0.5;
      const weeks = Math.max(1, Math.ceil(extDays / 7));
      rawLd = weeks * ((baseValue * ratePerWeek) / 100);
    }

    const isCapped = rawLd > maxCapAmount;
    const finalLd = isCapped ? maxCapAmount : rawLd;
    const roundedLd = Math.round(finalLd * 100) / 100;

    return {
      extensionDaysGranted: extDays,
      ldApplied: true,
      ldAmount: roundedLd,
      baseValueUsed: baseValue,
      isCapped,
      maxCapAmount,
      classification: "JKSPDC_EXTENSION_WITH_LD",
      summary: `JKSPDC Extension of +${extDays} day(s) granted with LD penalty of ₹${roundedLd.toLocaleString("en-IN")}${
        isCapped ? ` (Capped at ${maxLdPct}% ceiling)` : ""
      } calculated on ${isPhaseBasis ? "Phase Value" : "Total Contract Value"}.`,
    };
  }

  // 4. Pure LD Imposition (No Extension)
  let rawLd = 0;
  if (input.customLdAmount && input.customLdAmount > 0) {
    rawLd = input.customLdAmount;
  } else {
    const ratePerWeek = input.ldPercentagePerWeek ?? 0.5;
    const weeks = Math.max(1, Math.ceil((extDays || 7) / 7));
    rawLd = weeks * ((baseValue * ratePerWeek) / 100);
  }

  const isCapped = rawLd > maxCapAmount;
  const finalLd = isCapped ? maxCapAmount : rawLd;
  const roundedLd = Math.round(finalLd * 100) / 100;

  return {
    extensionDaysGranted: 0,
    ldApplied: true,
    ldAmount: roundedLd,
    baseValueUsed: baseValue,
    isCapped,
    maxCapAmount,
    classification: "CONTRACTOR_DELAY_LD_IMPOSED",
    summary: `Liquidated Damages (LD) of ₹${roundedLd.toLocaleString("en-IN")}${
      isCapped ? ` (Capped at ${maxLdPct}% ceiling)` : ""
    } imposed on ${isPhaseBasis ? "Phase Value" : "Total Contract Value"}.`,
  };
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

