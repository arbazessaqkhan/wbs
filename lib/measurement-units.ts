/**
 * JKSPDC Measurement Book Unit & Calculation Methods
 *
 * Implements unit-aware measurement logic for public works BOQ scope items.
 * Ensures Area, Length, Volume, Weight, and Count items use appropriate
 * dimensional formulas rather than inappropriately forcing L x B x D.
 */

export type MeasurementMethod = "VOLUME" | "AREA" | "LINEAR" | "WEIGHT" | "COUNT" | "CUSTOM";

export interface UnitMethodDefinition {
  method: MeasurementMethod;
  name: string;
  formulaLabel: string;
  formulaDescription: string;
  requiredDimensions: Array<"length" | "breadth" | "depth" | "count" | "weight">;
  optionalDimensions: Array<"length" | "breadth" | "depth" | "count" | "weight">;
  defaultParticularsHint: string;
  calculateQuantity: (dims: {
    length?: number | null;
    breadth?: number | null;
    depth?: number | null;
    count?: number | null;
    weight?: number | null;
    directQty?: number | null;
  }) => number | null;
}

export const UNIT_METHOD_DEFINITIONS: Record<MeasurementMethod, UnitMethodDefinition> = {
  VOLUME: {
    method: "VOLUME",
    name: "Volumetric Measurement",
    formulaLabel: "L × B × D",
    formulaDescription: "Length × Breadth × Depth/Thickness",
    requiredDimensions: ["length", "breadth", "depth"],
    optionalDimensions: ["count"],
    defaultParticularsHint: "Chainage from/to, section dimensions, overbreak deduction",
    calculateQuantity: ({ length, breadth, depth, count = 1 }) => {
      if (length != null && breadth != null && depth != null && length > 0 && breadth > 0 && depth > 0) {
        return Math.round(length * breadth * depth * (count || 1) * 1000) / 1000;
      }
      return null;
    },
  },
  AREA: {
    method: "AREA",
    name: "Areal Measurement",
    formulaLabel: "L × B",
    formulaDescription: "Length × Breadth (or Length × Developed Perimeter)",
    requiredDimensions: ["length", "breadth"],
    optionalDimensions: ["count"],
    defaultParticularsHint: "Shell segment, circumference × height, surface sector",
    calculateQuantity: ({ length, breadth, count = 1 }) => {
      if (length != null && breadth != null && length > 0 && breadth > 0) {
        return Math.round(length * breadth * (count || 1) * 1000) / 1000;
      }
      return null;
    },
  },
  LINEAR: {
    method: "LINEAR",
    name: "Linear / Running Length",
    formulaLabel: "L (Length)",
    formulaDescription: "Linear distance between chainages or running length",
    requiredDimensions: ["length"],
    optionalDimensions: ["count"],
    defaultParticularsHint: "Chainage from Xm to Ym, cable run length, pipeline run",
    calculateQuantity: ({ length, count = 1 }) => {
      if (length != null && length > 0) {
        return Math.round(length * (count || 1) * 1000) / 1000;
      }
      return null;
    },
  },
  WEIGHT: {
    method: "WEIGHT",
    name: "Gravimetric / Weight-based",
    formulaLabel: "Weight (Weighment / Standard Weight)",
    formulaDescription: "Direct weighbridge slip weight or length × unit weight",
    requiredDimensions: ["weight"],
    optionalDimensions: ["count", "length"],
    defaultParticularsHint: "Weighbridge slip no, gross/tare/net weighment or rebar standard wt/m",
    calculateQuantity: ({ weight, directQty }) => {
      if (weight != null && weight > 0) return Math.round(weight * 1000) / 1000;
      if (directQty != null && directQty > 0) return Math.round(directQty * 1000) / 1000;
      return null;
    },
  },
  COUNT: {
    method: "COUNT",
    name: "Itemized Count / Numerical Sets",
    formulaLabel: "Count (Nos / Sets / Units)",
    formulaDescription: "Direct quantity of completed units or assemblies",
    requiredDimensions: ["count"],
    optionalDimensions: [],
    defaultParticularsHint: "Equipment identification tag, serial number list, assembly test count",
    calculateQuantity: ({ count, directQty }) => {
      if (count != null && count > 0) return count;
      if (directQty != null && directQty > 0) return directQty;
      return null;
    },
  },
  CUSTOM: {
    method: "CUSTOM",
    name: "Custom / Composite Measurement",
    formulaLabel: "Particulars Formula",
    formulaDescription: "Calculated via documented custom engineering formula",
    requiredDimensions: [],
    optionalDimensions: ["length", "breadth", "depth", "count", "weight"],
    defaultParticularsHint: "Document mathematical formula and variables in particulars",
    calculateQuantity: ({ directQty }) => {
      return directQty != null && directQty > 0 ? directQty : null;
    },
  },
};

/**
 * Normalizes a unit string and maps it to the standard measurement method.
 */
export function determineMeasurementMethod(unitStr?: string | null): UnitMethodDefinition {
  if (!unitStr) return UNIT_METHOD_DEFINITIONS.CUSTOM;

  const u = unitStr.toLowerCase().trim();

  // Volume: cum, cu.m, m3, cubic meter, cubic metre
  if (
    u === "cum" ||
    u === "cu.m" ||
    u === "cu.m." ||
    u === "m3" ||
    u === "m^3" ||
    u.includes("cubic") ||
    u.includes("cu meter") ||
    u.includes("cu metre")
  ) {
    return UNIT_METHOD_DEFINITIONS.VOLUME;
  }

  // Area: sqm, sq.m, m2, square meter, square metre, sq.ft, sqft, sq.yard
  if (
    u === "sqm" ||
    u === "sq.m" ||
    u === "sq.m." ||
    u === "m2" ||
    u === "m^2" ||
    u === "sqft" ||
    u === "sq.ft" ||
    u.includes("square") ||
    u.includes("sq meter") ||
    u.includes("sq metre")
  ) {
    return UNIT_METHOD_DEFINITIONS.AREA;
  }

  // Linear: m, rmt, meter, metre, running meter, running metre, km, ft, feet
  if (
    u === "m" ||
    u === "rmt" ||
    u === "rm" ||
    u === "r.m." ||
    u === "meter" ||
    u === "metre" ||
    u === "km" ||
    u === "ft" ||
    u.includes("running") ||
    u.includes("linear")
  ) {
    return UNIT_METHOD_DEFINITIONS.LINEAR;
  }

  // Weight: mt, ton, tonne, metric ton, metric tonne, kg, quintal, lbs
  if (
    u === "mt" ||
    u === "m.t." ||
    u === "ton" ||
    u === "tonne" ||
    u === "kg" ||
    u === "quintal" ||
    u.includes("metric ton") ||
    u.includes("ton")
  ) {
    return UNIT_METHOD_DEFINITIONS.WEIGHT;
  }

  // Count: nos, no, sets, set, units, unit, each, lot, job, item
  if (
    u === "nos" ||
    u === "no" ||
    u === "no." ||
    u === "sets" ||
    u === "set" ||
    u === "units" ||
    u === "unit" ||
    u === "each" ||
    u === "lot" ||
    u === "job" ||
    u === "item" ||
    u === "lumpsum" ||
    u === "ls"
  ) {
    return UNIT_METHOD_DEFINITIONS.COUNT;
  }

  return UNIT_METHOD_DEFINITIONS.CUSTOM;
}

/**
 * Determines eligibility of an MB entry for bill valuations.
 *
 * Rules:
 * 1. Must be verified/checked by an authorized inspecting officer (checkedByName or status === 'CHECKED' | 'VERIFIED').
 * 2. Unverified measurements (status === 'RECORDED' without officer check) are INELIGIBLE.
 * 3. Superseded entries are strictly INELIGIBLE (0).
 * 4. Unauthorised excess quantities (isExcessAuthorized !== true) are strictly INELIGIBLE.
 *    Only the non-excess quantity portion is billable.
 */
export interface BillableEligibilityResult {
  isEligibleForBilling: boolean;
  eligibleQuantity: number;
  ineligibleQuantity: number;
  ineligibilityReason?: string;
  statusCategory: "BILLABLE_VERIFIED" | "UNVERIFIED_PENDING" | "UNAUTHORIZED_EXCESS" | "SUPERSEDED_CORRECTED";
}

export function evaluateMeasurementBillingEligibility(entry: {
  measuredQuantity: number;
  status: string;
  checkedByName?: string | null;
  isExcessAuthorized?: boolean | null;
  excessQuantity?: number | null;
  contractualQuantity?: number | null;
  cumulativeQuantity?: number | null;
}): BillableEligibilityResult {
  const measured = entry.measuredQuantity || 0;

  // 1. Superseded entries
  if (entry.status === "SUPERSEDED") {
    return {
      isEligibleForBilling: false,
      eligibleQuantity: 0,
      ineligibleQuantity: measured,
      ineligibilityReason: "Entry superseded by subsequent measurement revision",
      statusCategory: "SUPERSEDED_CORRECTED",
    };
  }

  // 2. Unverified measurements
  const isVerified = Boolean(
    entry.status === "CHECKED" || entry.status === "VERIFIED" || entry.checkedByName
  );
  if (!isVerified) {
    return {
      isEligibleForBilling: false,
      eligibleQuantity: 0,
      ineligibleQuantity: measured,
      ineligibilityReason: "Pending verification and sign-off by authorized JKSPDC Site Engineer / AEE",
      statusCategory: "UNVERIFIED_PENDING",
    };
  }

  // 3. Excess handling
  const hasUnauthorizedExcess =
    entry.isExcessAuthorized !== true && (entry.excessQuantity || 0) > 0;

  if (hasUnauthorizedExcess) {
    const excess = entry.excessQuantity || 0;
    const eligible = Math.max(0, Math.round((measured - excess) * 1000) / 1000);
    return {
      isEligibleForBilling: eligible > 0,
      eligibleQuantity: eligible,
      ineligibleQuantity: excess,
      ineligibilityReason: `Unauthorized excess quantity of ${excess} exceeds sanctioned BOQ without approved Variation Order`,
      statusCategory: "UNAUTHORIZED_EXCESS",
    };
  }

  // 4. Fully eligible
  return {
    isEligibleForBilling: true,
    eligibleQuantity: measured,
    ineligibleQuantity: 0,
    statusCategory: "BILLABLE_VERIFIED",
  };
}

