/**
 * JKSPDC Statutory Deduction & Tax Withholding Engine (Hardened V2.3)
 *
 * Implements authoritative, date-aware statutory rules with targeted corrections:
 * 1. Restrict Income-tax Material Exclusion:
 *    - Special material-value exclusion under Section 393 applies strictly to work specified in Section 402(47)(e)
 *      (manufacturing/supplying product per customer requirement using materials purchased from customer/associate)
 *      or customer/departmentally-supplied materials with separate invoice itemisation.
 *    - Ordinary civil, EPC, SITC, E&M, equipment-supply or contractor-purchased materials are NOT excluded
 *      merely because they are separately itemised; full gross amount forms the statutory TDS base.
 *    - Stores supporting classification and evidence.
 * 2. J&K BOCW Construction Cess Applicability Model:
 *    - Implements J&K Building and Other Construction Workers Welfare Board guidance that Government departments/PSUs
 *      carrying out construction works through contractors must deduct 1% of tender-approved construction cost.
 *    - Absence of an explicit mention in the contract does NOT make the transaction exempt; JKSPDC has statutory collection responsibility.
 *    - Separates: coverage (civil vs non-construction), construction-cost basis, statutory collection responsibility,
 *      verified direct remittance adjustment against work liability, and institutional confirmation status (REVIEW_REQUIRED).
 *    - Uses notified rate (1%) and effective-date history.
 * 3. Remove Invoice-Date Fallback for Statutory TDS:
 *    - Withholding obligation under Section 393/194C arises strictly upon credit or payment, whichever is earlier.
 *    - If both credit and payment dates are absent/unestablished, returns a pending status (PENDING_TAX_TRIGGER)
 *      and does NOT finalise statutory withholding.
 *    - Retains invoice date separately in all return structures.
 * 4. PAN Higher-Deduction (Section 397(2)):
 *    - Evaluates exact Section 397(2) higher-of rule: max(provisionRate, rateInForce, thresholdFloorRate [20%]).
 *    - Evaluates statutory exceptions (Rule 37BC non-resident alternative documentation, lower deduction certificates).
 *    - Distinguishes format validation from payee verification. Valid-looking PAN is never automatically labelled VERIFIED_MATCH.
 * 5. GST TDS (Section 51 & Section 51(1) Proviso):
 *    - Notified PSU deductor status (JKSPDC Notification No. 50/2018-CT).
 *    - Threshold exceeding ₹2.5 Lakh excluding GST.
 *    - Proviso to Section 51(1): No deduction if supplier location and place of supply are outside recipient state (J&K: 01).
 * 6. Contractual Retention:
 *    - Based on actual contract terms and ceiling. Zero retention when no contractual retention clause exists.
 */

export type ContractorClassification =
  | "INDIVIDUAL_HUF"
  | "COMPANY"
  | "PARTNERSHIP_LLP"
  | "CONSORTIUM"
  | "GOVERNMENT"
  | "UNKNOWN";

export type PanVerificationStatus =
  | "VERIFIED_MATCH"
  | "FORMAT_VALID_UNVERIFIED"
  | "INVALID_FORMAT"
  | "MISSING";

export type WorkContractClassification =
  | "SECTION_402_47_E_MANUFACTURING" // Manufacturing/supplying product per customer specification using customer-purchased material
  | "CUSTOMER_SUPPLIED_MATERIAL_WORK" // Work with customer-supplied / departmentally-issued materials
  | "CIVIL_CONSTRUCTION"             // Ordinary civil works (excavation, concrete, masonry, tunneling)
  | "EPC_TURNKEY"                    // EPC / Turnkey contracts
  | "ELECTRO_MECHANICAL_SITC"        // E&M SITC (turbines, generators, transformers, switchgear)
  | "EQUIPMENT_SUPPLY"               // Equipment supply / OEM procurement
  | "CONSULTANCY_SERVICES"           // Architectural / engineering consultancy
  | "OTHER_CONTRACT";

export type BocwCoverageStatus =
  | "COVERED_CIVIL_CONSTRUCTION"      // Civil construction, dam, tunnel, powerhouse, roads, buildings
  | "COVERED_COMPOSITE_CONSTRUCTION"  // Composite contract with demarcated construction cost portion
  | "EXEMPT_NON_CONSTRUCTION"         // Pure equipment supply, offsite manufacturing, IT/consultancy
  | "REVIEW_REQUIRED_DEMARCATION";    // Composite/mixed work without certified construction cost demarcation

export type BocwDeductionAction =
  | "DEDUCT_STATUTORY_CESS"                // JKSPDC statutory deduction from bill
  | "ADJUST_VERIFIED_DIRECT_REMITTANCE"    // Net deduction after adjusting verified advance/direct remittance
  | "FULLY_SATISFIED_BY_DIRECT_REMITTANCE" // 100% satisfied by verified direct payment
  | "EXEMPT_NON_CONSTRUCTION"              // 0% - Work does not fall under BOCW Act
  | "REVIEW_REQUIRED";                     // Awaiting institutional verification / Board receipt confirmation

export interface DirectBocwRemittance {
  boardReceiptNumber: string;
  boardChallanNumber?: string | null;
  remittanceDate: string; // ISO date
  remittedAmountRupees: number;
  isVerifiedByBoard: boolean; // Institutional verification by J&K BOCW Board
  verifyingOfficerName?: string | null;
  remarks?: string | null;
}

export interface LowerTdsCertificate {
  certificateNumber: string;
  lowerRatePercent: number; // e.g. 0.5 or 0.0
  validFrom: string; // ISO date
  validTo: string; // ISO date
  issuingAuthority?: string;
  approvedBy?: string;
}

export interface GstExemptionCertificate {
  certificateNumber: string;
  exemptionType: "SEZ" | "GOVERNMENT_GRANT" | "SPECIFIC_NOTIFICATION" | "CUSTOM";
  notificationReference?: string;
  validUntil?: string;
}

export interface ContractorTaxProfile {
  companyId?: string;
  companyName?: string;
  classification?: ContractorClassification;
  panNumber?: string | null;
  panVerified?: boolean; // verified against official registry to match payee entity
  gstin?: string | null;
  gstinVerified?: boolean;
  supplierStateCode?: string; // e.g. "01" for J&K, "03" for Punjab
  lowerTdsCertificate?: LowerTdsCertificate | null;
  gstExemptionCertificate?: GstExemptionCertificate | null;
  isBocwCessExempt?: boolean;
  bocwExemptionReason?: string | null;
  isDirectBocwRemitter?: boolean; // contractor remits directly to Welfare Board
  directBocwRemittance?: DirectBocwRemittance | null;
  isNonResidentWithRule37BcDocs?: boolean; // Non-resident furnishing Rule 37BC documents
}

export interface ContractFinancialContext {
  projectId: string;
  totalContractValue: number; // in Rupees
  cumulativeBilledGrossRupees?: number;
  payeeFiscalYearCumulativeGrossRupees?: number; // across all contracts to same payee in FY
  cumulativeRetentionDeductedRupees?: number;
  retentionPercent?: number; // actual contractual retention % (e.g. 5.0, 10.0, or 0/null if no clause)
  retentionCeilingPercent?: number; // ceiling % of contract value
  hasContractualRetentionClause?: boolean; // explicitly confirms contractual retention provision
  isCivilWork?: boolean; // civil construction vs equipment supply / consultancy
  workClassification?: WorkContractClassification;
  constructionCostBasisRupees?: number; // Tender-approved construction cost portion for composite contracts
  isCessDeductibleByDepartment?: boolean; // contractual clause indicator (non-mandatory for J&K Board deduction)
  directBocwRemittance?: DirectBocwRemittance | null;
  placeOfSupplyStateCode?: string; // defaults to "01" (J&K)
  recipientStateCode?: string; // JKSPDC registration state code (defaults to "01")
}

export interface DeductionBreakdownItem {
  name: string;
  code: string;
  applicable: boolean;
  statutoryReference: string;
  ratePercent: number;
  baseAmountRupees: number;
  baseAmountPaise: bigint;
  deductionAmountRupees: number;
  deductionAmountPaise: bigint;
  exemptionReason?: string | null;
  notes?: string;
}

export interface MaterialExclusionAudit {
  qualifies: boolean;
  claimedMaterialValueRupees: number;
  excludedMaterialValueRupees: number;
  taxableWorkPortionRupees: number;
  workClassification: WorkContractClassification;
  isCustomerOrAssociateSupplied: boolean;
  isMaterialSeparatelySpecifiedInInvoice: boolean;
  customerMaterialRef?: string | null;
  statutoryBaseRupees: number;
  reason: string;
}

export interface EffectiveTaxDateResolution {
  isTriggered: boolean;
  effectiveDate: Date | null;
  effectiveDateStr: string | null;
  source: "CREDIT_DATE" | "PAYMENT_DATE" | "DEEMED_CREDIT" | "NOT_TRIGGERED";
  status: "CREDIT_TRIGGERED" | "PAYMENT_TRIGGERED" | "DEEMED_CREDIT_TRIGGERED" | "PENDING_TAX_TRIGGER";
  invoiceDateStr: string;
  notes: string;
}

export interface BocwAssessmentDetails {
  coverageStatus: BocwCoverageStatus;
  action: BocwDeductionAction;
  ratePercent: number;
  constructionCostBasisRupees: number;
  statutoryGrossCessRupees: number;
  statutoryGrossCessPaise: bigint;
  adjustedDirectRemittanceRupees: number;
  adjustedDirectRemittancePaise: bigint;
  netDeductionRupees: number;
  netDeductionPaise: bigint;
  statutoryReference: string;
  employerCollectionResponsibility: string;
  directRemittanceDetails?: DirectBocwRemittance | null;
  notes: string;
}

export interface PanHigherDeductionEvaluation {
  applicableRatePercent: number;
  isHigherDeductionApplied: boolean;
  provisionRatePercent: number;
  rateInForcePercent: number;
  thresholdFloorRatePercent: number;
  exceptionApplied?: string | null;
  statutoryCitation: string;
  auditNotes: string;
}

export interface StatutoryDeductionResult {
  // Timing context
  invoiceDate: string;
  creditDate: string | null;
  paymentDate: string | null;
  effectiveTaxDate: string | null;
  isTaxTriggered: boolean;
  isPost2026TaxAct: boolean;
  incomeTaxSectionCitation: string;

  contractorClassification: ContractorClassification;
  panStatus: PanVerificationStatus;

  // Claim figures
  grossClaimPaise: bigint;
  grossClaimRupees: number;
  materialsExcludedRupees: number;
  taxableWorkPortionRupees: number;
  materialsExclusionAudit: MaterialExclusionAudit;

  gstRatePercent: number;
  gstType: "CGST_SGST" | "IGST" | "EXEMPT" | "NONE";
  gstAmountPaise: bigint;
  gstAmountRupees: number;

  totalClaimWithGstPaise: bigint;
  totalClaimWithGstRupees: number;

  deductions: {
    incomeTaxTds: DeductionBreakdownItem;
    gstTds: DeductionBreakdownItem;
    bocwCess: DeductionBreakdownItem;
    retention: DeductionBreakdownItem;
    liquidatedDamages: DeductionBreakdownItem;
    advanceRecovery: DeductionBreakdownItem;
  };

  totalDeductionsPaise: bigint;
  totalDeductionsRupees: number;

  netDisbursablePaise: bigint;
  netDisbursableRupees: number;

  bocwAssessmentDetails: BocwAssessmentDetails;

  auditSummary: {
    appliedAt: string;
    rulesEngineVersion: string;
    pendingValidationDiscrepancyNotes?: string[];
  };
}

export const INCOME_TAX_2025_ACT_EFFECTIVE_DATE = new Date("2026-04-01T00:00:00.000Z");
export const BOCW_CODE_ON_SOCIAL_SECURITY_EFFECTIVE_DATE = new Date("2026-05-08T00:00:00.000Z");
export const TDS_SINGLE_BILL_THRESHOLD = 30000; // ₹30,000
export const TDS_AGGREGATE_THRESHOLD = 100000; // ₹1,00,000 across tax year
export const GST_TDS_CONTRACT_THRESHOLD = 250000; // ₹2,50,000
export const JKSPDC_RECIPIENT_STATE_CODE = "01"; // Jammu & Kashmir

export const PENDING_FINANCE_VALIDATION_ITEMS = [
  "Section 393(1) Table Serial No. 6(i) vs Budget 2026 FAQ: Statutory table prescribes 1% Indiv/HUF and 2% other persons. Budget 2026 FAQ contains contradictory wording. The legislative table rate is provisionally retained pending formal written instruction from JKSPDC Finance/Tax wing.",
];

/**
 * Derives contractor classification from PAN 4th character if not explicitly set.
 */
export function resolveContractorClassification(
  explicitClassification?: ContractorClassification,
  pan?: string | null
): ContractorClassification {
  if (explicitClassification && explicitClassification !== "UNKNOWN") {
    return explicitClassification;
  }
  if (!pan || pan.length < 4) {
    return "UNKNOWN";
  }
  const char4 = pan.charAt(3).toUpperCase();
  switch (char4) {
    case "P":
    case "H":
      return "INDIVIDUAL_HUF";
    case "C":
      return "COMPANY";
    case "F":
      return "PARTNERSHIP_LLP";
    case "A":
    case "T":
    case "B":
      return "CONSORTIUM";
    case "G":
      return "GOVERNMENT";
    default:
      return "COMPANY";
  }
}

/**
 * Validates format of Indian PAN (Permanent Account Number).
 */
export function isValidPanFormat(pan?: string | null): boolean {
  if (!pan) return false;
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
  return panRegex.test(pan.trim().toUpperCase());
}

/**
 * Evaluates PAN status distinguishing format validity from payee entity verification.
 * A valid-looking PAN is never automatically labelled VERIFIED_MATCH without official registry confirmation.
 */
export function evaluatePanStatus(
  pan?: string | null,
  isVerifiedToPayee?: boolean
): PanVerificationStatus {
  if (!pan || pan.trim().length === 0) return "MISSING";
  if (!isValidPanFormat(pan)) return "INVALID_FORMAT";
  if (isVerifiedToPayee === true) return "VERIFIED_MATCH";
  return "FORMAT_VALID_UNVERIFIED";
}

/**
 * Half-up rounded BigInt percentage calculation.
 */
export function computePercentagePaise(basePaise: bigint, ratePercent: number): bigint {
  if (basePaise <= 0n || ratePercent <= 0) return 0n;
  const rateScaled = BigInt(Math.round(ratePercent * 10000));
  const product = basePaise * rateScaled;
  const divisor = 1000000n;
  return (product + divisor / 2n) / divisor;
}

export function paiseToRupees(paise: bigint): number {
  return Number(paise) / 100;
}

export function rupeesToPaise(rupees: number): bigint {
  return BigInt(Math.round(rupees * 100));
}

/**
 * Resolves the statutory triggering date for Income-tax withholding under Section 393/194C.
 * Withholding arises upon the earlier of credit to the contractor's account or payment.
 *
 * CRITICAL RULE:
 * Must NOT silently fall back to invoice date when both credit and payment dates are absent.
 * If neither has occurred or been established, returns a pending status and does not trigger tax.
 */
export function resolveEffectiveTaxDate(
  invoiceDateStr: string,
  creditDateStr?: string | null,
  paymentDateStr?: string | null,
  deemedCreditDateStr?: string | null
): EffectiveTaxDateResolution {
  const credit = creditDateStr ? new Date(creditDateStr) : null;
  const payment = paymentDateStr ? new Date(paymentDateStr) : null;
  const deemed = deemedCreditDateStr ? new Date(deemedCreditDateStr) : null;

  const validEvents: Array<{
    date: Date;
    dateStr: string;
    source: "CREDIT_DATE" | "PAYMENT_DATE" | "DEEMED_CREDIT";
    status: "CREDIT_TRIGGERED" | "PAYMENT_TRIGGERED" | "DEEMED_CREDIT_TRIGGERED";
  }> = [];

  if (credit && !isNaN(credit.getTime())) {
    validEvents.push({ date: credit, dateStr: creditDateStr!, source: "CREDIT_DATE", status: "CREDIT_TRIGGERED" });
  }
  if (payment && !isNaN(payment.getTime())) {
    validEvents.push({ date: payment, dateStr: paymentDateStr!, source: "PAYMENT_DATE", status: "PAYMENT_TRIGGERED" });
  }
  if (deemed && !isNaN(deemed.getTime())) {
    validEvents.push({ date: deemed, dateStr: deemedCreditDateStr!, source: "DEEMED_CREDIT", status: "DEEMED_CREDIT_TRIGGERED" });
  }

  if (validEvents.length > 0) {
    validEvents.sort((a, b) => a.date.getTime() - b.date.getTime());
    const earliest = validEvents[0];
    return {
      isTriggered: true,
      effectiveDate: earliest.date,
      effectiveDateStr: earliest.dateStr,
      source: earliest.source,
      status: earliest.status,
      invoiceDateStr,
      notes: `Tax withholding triggered upon earliest statutory event: ${earliest.source} (${earliest.dateStr}). Invoice date (${invoiceDateStr}) retained separately.`,
    };
  }

  // Statutory triggering event has not occurred
  return {
    isTriggered: false,
    effectiveDate: null,
    effectiveDateStr: null,
    source: "NOT_TRIGGERED",
    status: "PENDING_TAX_TRIGGER",
    invoiceDateStr,
    notes: `Tax withholding not triggered: Under Section 393/194C, deduction arises upon credit to contractor account or payment, whichever is earlier. Neither event has occurred or been established. Invoice date (${invoiceDateStr}) recorded for documentation.`,
  };
}

/**
 * Evaluates the special material-value exclusion under Section 393 / Section 402(47)(e).
 *
 * STATUTORY CRITERIA:
 * 1. Exclusion applies strictly to work specified in Section 402(47)(e) of the Income-tax Act, 2025
 *    (manufacturing/supplying a product according to requirement/specification of customer using material
 *    purchased from such customer or qualifying associate) or departmentally-issued materials where the
 *    material value is separately specified in the invoice.
 * 2. Materials are NOT excluded generally from civil, EPC, SITC, E&M, equipment-supply or other contractor bills
 *    merely because they are separately itemised.
 * 3. Otherwise calculates using the full applicable statutory base.
 */
export function evaluateMaterialExclusion(
  grossClaimRupees: number,
  options?: {
    materialsValueRupees?: number;
    isMaterialSeparatelySpecifiedInInvoice?: boolean;
    workClassification?: WorkContractClassification;
    isCustomerOrAssociateSupplied?: boolean;
    customerMaterialChallanOrRef?: string | null;
    customerMaterialDescription?: string | null;
  },
  contractContext?: ContractFinancialContext
): MaterialExclusionAudit {
  const claimedMaterialValueRupees = Math.max(0, Math.min(options?.materialsValueRupees || 0, grossClaimRupees));
  const workClassification: WorkContractClassification =
    options?.workClassification ||
    contractContext?.workClassification ||
    (contractContext?.isCivilWork ? "CIVIL_CONSTRUCTION" : "OTHER_CONTRACT");

  const isSeparatelySpecified = options?.isMaterialSeparatelySpecifiedInInvoice ?? (claimedMaterialValueRupees > 0);
  const isCustomerSupplied = Boolean(options?.isCustomerOrAssociateSupplied);
  const customerMaterialRef = options?.customerMaterialChallanOrRef || null;

  // Check qualifying Section 402(47)(e) conditions
  const isSection402Qualifying =
    (workClassification === "SECTION_402_47_E_MANUFACTURING" && isCustomerSupplied) ||
    (workClassification === "CUSTOMER_SUPPLIED_MATERIAL_WORK" && isCustomerSupplied) ||
    (isCustomerSupplied && Boolean(customerMaterialRef));

  let qualifies = false;
  let excludedMaterialValueRupees = 0;
  let reason = "";

  if (claimedMaterialValueRupees <= 0) {
    reason = "No separate material value claimed in invoice.";
  } else if (!isSeparatelySpecified) {
    reason = "Material value is not separately itemised in invoice. Statutory Section 402(47)(e) exclusion disallowed.";
  } else if (isSection402Qualifying) {
    qualifies = true;
    excludedMaterialValueRupees = claimedMaterialValueRupees;
    reason = `Qualifying Section 402(47)(e) exclusion: ₹${excludedMaterialValueRupees.toLocaleString("en-IN")} excluded for materials purchased from or supplied by customer/associate (Ref: ${customerMaterialRef || "Contract Clause"}).`;
  } else {
    qualifies = false;
    excludedMaterialValueRupees = 0;
    if (workClassification === "CIVIL_CONSTRUCTION" || workClassification === "EPC_TURNKEY") {
      reason = `Material exclusion disallowed: Ordinary civil/EPC works with contractor-procured materials do not satisfy Section 402(47)(e). Full gross amount (₹${grossClaimRupees.toLocaleString("en-IN")}) retained in statutory TDS base.`;
    } else if (workClassification === "ELECTRO_MECHANICAL_SITC" || workClassification === "EQUIPMENT_SUPPLY") {
      reason = `Material exclusion disallowed: Contractor-purchased OEM equipment does not qualify under Section 402(47)(e) as materials were not purchased from or supplied by customer/associate. Full invoice value (₹${grossClaimRupees.toLocaleString("en-IN")}) forms statutory TDS base.`;
    } else {
      reason = `Material exclusion disallowed: Transaction does not satisfy statutory Section 402(47)(e) criteria (requires material purchased from or supplied by customer/associate). Full gross amount retained in statutory TDS base.`;
    }
  }

  const taxableWorkPortionRupees = Math.max(0, grossClaimRupees - excludedMaterialValueRupees);

  return {
    qualifies,
    claimedMaterialValueRupees,
    excludedMaterialValueRupees,
    taxableWorkPortionRupees,
    workClassification,
    isCustomerOrAssociateSupplied: isCustomerSupplied,
    isMaterialSeparatelySpecifiedInInvoice: isSeparatelySpecified,
    customerMaterialRef,
    statutoryBaseRupees: taxableWorkPortionRupees,
    reason,
  };
}

/**
 * Evaluates the exact Section 397(2) higher-of rule for PAN non-furnishing / invalidity.
 *
 * STATUTORY RULE:
 * Tax shall be deducted at the higher of:
 * (i) Rate specified in the relevant provision of this Act (provisionRate); or
 * (ii) Rate or rates in force (rateInForce); or
 * (iii) Twenty per cent (thresholdFloorRate).
 *
 * EVALUATES:
 * - Applicable statutory exceptions (Rule 37BC non-resident alternative documentation, lower deduction certificates).
 * - Distinguishes format validity from payee verification.
 */
export function evaluateSection397HigherDeduction(params: {
  classification: ContractorClassification;
  panStatus: PanVerificationStatus;
  isPost2026TaxAct: boolean;
  rateInForceOverride?: number;
  isNonResidentWithRule37BcDocs?: boolean;
  lowerTdsCertificate?: LowerTdsCertificate | null;
  effectiveDate?: Date | null;
}): PanHigherDeductionEvaluation {
  const { classification, panStatus, isPost2026TaxAct, rateInForceOverride, isNonResidentWithRule37BcDocs, lowerTdsCertificate, effectiveDate } = params;

  const provisionRate = classification === "INDIVIDUAL_HUF" ? 1.0 : 2.0;
  const rateInForce = rateInForceOverride ?? provisionRate;
  const thresholdFloorRate = 20.0;

  const statutoryCitation = isPost2026TaxAct
    ? "Section 397(2) of the Income-tax Act, 2025"
    : "Section 206AA of the Income-tax Act, 1961";

  // Check Exception 1: Lower Deduction Certificate
  if (lowerTdsCertificate && effectiveDate) {
    const from = new Date(lowerTdsCertificate.validFrom);
    const to = new Date(lowerTdsCertificate.validTo);
    if (effectiveDate >= from && effectiveDate <= to) {
      return {
        applicableRatePercent: lowerTdsCertificate.lowerRatePercent,
        isHigherDeductionApplied: false,
        provisionRatePercent: provisionRate,
        rateInForcePercent: rateInForce,
        thresholdFloorRatePercent: thresholdFloorRate,
        exceptionApplied: `Lower Deduction Certificate ${lowerTdsCertificate.certificateNumber}`,
        statutoryCitation: `${statutoryCitation} read with Lower Deduction Certificate ${lowerTdsCertificate.certificateNumber}`,
        auditNotes: `Certified lower deduction rate of ${lowerTdsCertificate.lowerRatePercent}% applied per certificate.`,
      };
    }
  }

  // Check Exception 2: Non-resident payee with Rule 37BC prescribed documents
  if ((panStatus === "MISSING" || panStatus === "INVALID_FORMAT") && isNonResidentWithRule37BcDocs) {
    return {
      applicableRatePercent: rateInForce,
      isHigherDeductionApplied: false,
      provisionRatePercent: provisionRate,
      rateInForcePercent: rateInForce,
      thresholdFloorRatePercent: thresholdFloorRate,
      exceptionApplied: "Rule 37BC non-resident alternative documentation exception",
      statutoryCitation: `${statutoryCitation} (Exempted under Rule 37BC alternative documentation)`,
      auditNotes: "Payee is a non-resident who furnished prescribed TRC and TIN documentation under Rule 37BC; higher deduction under Section 397(2) not applicable.",
    };
  }

  // Standard case: Valid PAN
  if (panStatus === "VERIFIED_MATCH") {
    return {
      applicableRatePercent: provisionRate,
      isHigherDeductionApplied: false,
      provisionRatePercent: provisionRate,
      rateInForcePercent: rateInForce,
      thresholdFloorRatePercent: thresholdFloorRate,
      statutoryCitation,
      auditNotes: "Standard rate applied: PAN syntax valid and confirmed to match payee entity.",
    };
  }

  if (panStatus === "FORMAT_VALID_UNVERIFIED") {
    return {
      applicableRatePercent: provisionRate,
      isHigherDeductionApplied: false,
      provisionRatePercent: provisionRate,
      rateInForcePercent: rateInForce,
      thresholdFloorRatePercent: thresholdFloorRate,
      statutoryCitation,
      auditNotes: "Standard rate applied: PAN syntax is valid; official registry matching against payee entity identity is pending.",
    };
  }

  // Missing or Invalid PAN -> Apply Section 397(2) higher-of rule
  const applicableRate = Math.max(provisionRate, rateInForce, thresholdFloorRate);
  return {
    applicableRatePercent: applicableRate,
    isHigherDeductionApplied: true,
    provisionRatePercent: provisionRate,
    rateInForcePercent: rateInForce,
    thresholdFloorRatePercent: thresholdFloorRate,
    statutoryCitation: `${statutoryCitation} (Higher-of provision rate [${provisionRate}%], rate in force [${rateInForce}%], or 20% floor applied)`,
    auditNotes: `Higher deduction applied under Section 397(2): PAN is ${panStatus}. Rate assessed as max(${provisionRate}%, ${rateInForce}%, ${thresholdFloorRate}%) = ${applicableRate}%.`,
  };
}

/**
 * Evaluates the J&K Building and Other Construction Workers Welfare Cess applicability model.
 *
 * RULES & PRINCIPLES:
 * 1. J&K BOCW Board publishes guidance that Government departments, PSUs and agencies carrying out
 *    construction works through contractors must deduct 1% of tender-approved construction cost from bills.
 * 2. JKSPDC has statutory collection responsibility as a PSU agency; absence of explicit mention in the
 *    contract does NOT make the work exempt.
 * 3. Separates:
 *    - Applicable construction-cess coverage (civil construction vs non-construction).
 *    - Construction cost basis (tender-approved civil portion).
 *    - Statutory collection responsibility (JKSPDC).
 *    - Documented advance/direct remittance adjustment against work liability.
 *    - Institutional confirmation status (REVIEW_REQUIRED when unverified or demarcation pending).
 */
export function evaluateBocwCess(
  grossClaimRupees: number,
  effectiveDate: Date | null,
  taxProfile: ContractorTaxProfile,
  contractContext: ContractFinancialContext,
  options?: {
    workClassification?: WorkContractClassification;
    constructionCostBasisRupees?: number;
    directBocwRemittance?: DirectBocwRemittance | null;
  }
): BocwAssessmentDetails {
  const isPostCodeNotification = Boolean(effectiveDate && effectiveDate >= BOCW_CODE_ON_SOCIAL_SECURITY_EFFECTIVE_DATE);

  const statutoryRef = isPostCodeNotification
    ? "Section 100 of the Code on Social Security, 2020 read with Notification S.O. 2322(E), dated 8 May 2026 and J&K BOCW Board Guidance"
    : "Section 3 of the Building and Other Construction Workers' Welfare Cess Act, 1996 read with J&K BOCW Board Guidance";

  const employerResp = "JKSPDC statutory collection responsibility as principal employer / PSU agency under J&K BOCW Welfare Board directions";

  const workClassification: WorkContractClassification =
    options?.workClassification ||
    contractContext.workClassification ||
    (contractContext.isCivilWork === false ? "EQUIPMENT_SUPPLY" : "CIVIL_CONSTRUCTION");

  // 1. Coverage Check
  const isPureNonConstruction =
    contractContext.isCivilWork === false ||
    workClassification === "CONSULTANCY_SERVICES" ||
    workClassification === "EQUIPMENT_SUPPLY";

  if (isPureNonConstruction || taxProfile.isBocwCessExempt) {
    const reason = taxProfile.isBocwCessExempt
      ? (taxProfile.bocwExemptionReason || "Statutory Board exemption certificate")
      : "Work does not fall within construction-cess coverage (pure offsite equipment supply / consultancy / non-civil)";

    return {
      coverageStatus: "EXEMPT_NON_CONSTRUCTION",
      action: "EXEMPT_NON_CONSTRUCTION",
      ratePercent: 0.0,
      constructionCostBasisRupees: 0,
      statutoryGrossCessRupees: 0,
      statutoryGrossCessPaise: 0n,
      adjustedDirectRemittanceRupees: 0,
      adjustedDirectRemittancePaise: 0n,
      netDeductionRupees: 0,
      netDeductionPaise: 0n,
      statutoryReference: statutoryRef,
      employerCollectionResponsibility: employerResp,
      directRemittanceDetails: null,
      notes: `Exempt: ${reason}`,
    };
  }

  // 2. Construction-cost Basis Determination
  const isCompositeWork = workClassification === "EPC_TURNKEY" || workClassification === "ELECTRO_MECHANICAL_SITC";
  let coverageStatus: BocwCoverageStatus = "COVERED_CIVIL_CONSTRUCTION";
  let constructionCostBasisRupees = grossClaimRupees;
  let isDemarcationPending = false;

  if (isCompositeWork) {
    if (options?.constructionCostBasisRupees && options.constructionCostBasisRupees > 0) {
      constructionCostBasisRupees = Math.min(options.constructionCostBasisRupees, grossClaimRupees);
      coverageStatus = "COVERED_COMPOSITE_CONSTRUCTION";
    } else {
      isDemarcationPending = true;
      coverageStatus = "REVIEW_REQUIRED_DEMARCATION";
      constructionCostBasisRupees = grossClaimRupees; // Provisionally full claim
    }
  }

  const basePaise = rupeesToPaise(constructionCostBasisRupees);
  const statutoryGrossCessPaise = computePercentagePaise(basePaise, 1.0);
  const statutoryGrossCessRupees = paiseToRupees(statutoryGrossCessPaise);

  // 3. Direct / Advance Remittance Evaluation
  const directRemittance = options?.directBocwRemittance || taxProfile.directBocwRemittance || contractContext.directBocwRemittance || null;

  if (directRemittance) {
    const remittedPaise = rupeesToPaise(directRemittance.remittedAmountRupees);

    if (directRemittance.isVerifiedByBoard === true) {
      // Verified direct payment: Can be adjusted against the same work's liability
      const adjustedPaise = remittedPaise > statutoryGrossCessPaise ? statutoryGrossCessPaise : remittedPaise;
      const adjustedRupees = paiseToRupees(adjustedPaise);
      const netPaise = statutoryGrossCessPaise > adjustedPaise ? statutoryGrossCessPaise - adjustedPaise : 0n;
      const netRupees = paiseToRupees(netPaise);

      const action: BocwDeductionAction = netPaise === 0n
        ? "FULLY_SATISFIED_BY_DIRECT_REMITTANCE"
        : "ADJUST_VERIFIED_DIRECT_REMITTANCE";

      return {
        coverageStatus,
        action,
        ratePercent: 1.0,
        constructionCostBasisRupees,
        statutoryGrossCessRupees,
        statutoryGrossCessPaise,
        adjustedDirectRemittanceRupees: adjustedRupees,
        adjustedDirectRemittancePaise: adjustedPaise,
        netDeductionRupees: netRupees,
        netDeductionPaise: netPaise,
        statutoryReference: statutoryRef,
        employerCollectionResponsibility: employerResp,
        directRemittanceDetails: directRemittance,
        notes: `Verified advance payment of ₹${directRemittance.remittedAmountRupees.toLocaleString("en-IN")} to J&K BOCW Board (Receipt: ${directRemittance.boardReceiptNumber}, Date: ${directRemittance.remittanceDate}) adjusted against work liability. Net JKSPDC deduction: ₹${netRupees.toLocaleString("en-IN")}.`,
      };
    }

    // Unverified claimed remittance -> Must NOT automatically exempt or zero!
    return {
      coverageStatus,
      action: "REVIEW_REQUIRED",
      ratePercent: 1.0,
      constructionCostBasisRupees,
      statutoryGrossCessRupees,
      statutoryGrossCessPaise,
      adjustedDirectRemittanceRupees: 0,
      adjustedDirectRemittancePaise: 0n,
      netDeductionRupees: statutoryGrossCessRupees,
      netDeductionPaise: statutoryGrossCessPaise,
      statutoryReference: statutoryRef,
      employerCollectionResponsibility: employerResp,
      directRemittanceDetails: directRemittance,
      notes: `REVIEW_REQUIRED: Contractor claimed direct remittance of ₹${directRemittance.remittedAmountRupees.toLocaleString("en-IN")} (Receipt: ${directRemittance.boardReceiptNumber}) awaiting institutional verification from J&K BOCW Welfare Board. 1% deduction retained provisionally.`,
    };
  }

  // 4. Contractor flagged as direct remitter without verified receipt
  if (taxProfile.isDirectBocwRemitter) {
    return {
      coverageStatus,
      action: "REVIEW_REQUIRED",
      ratePercent: 1.0,
      constructionCostBasisRupees,
      statutoryGrossCessRupees,
      statutoryGrossCessPaise,
      adjustedDirectRemittanceRupees: 0,
      adjustedDirectRemittancePaise: 0n,
      netDeductionRupees: statutoryGrossCessRupees,
      netDeductionPaise: statutoryGrossCessPaise,
      statutoryReference: statutoryRef,
      employerCollectionResponsibility: employerResp,
      directRemittanceDetails: null,
      notes: "REVIEW_REQUIRED: Contractor registered as direct remitter but no verified J&K BOCW Board payment receipt provided for this contract package. 1% deduction retained provisionally.",
    };
  }

  // 5. Demarcation pending for composite contract
  if (isDemarcationPending) {
    return {
      coverageStatus: "REVIEW_REQUIRED_DEMARCATION",
      action: "REVIEW_REQUIRED",
      ratePercent: 1.0,
      constructionCostBasisRupees,
      statutoryGrossCessRupees,
      statutoryGrossCessPaise,
      adjustedDirectRemittanceRupees: 0,
      adjustedDirectRemittancePaise: 0n,
      netDeductionRupees: statutoryGrossCessRupees,
      netDeductionPaise: statutoryGrossCessPaise,
      statutoryReference: statutoryRef,
      employerCollectionResponsibility: employerResp,
      directRemittanceDetails: null,
      notes: "REVIEW_REQUIRED: Composite contract requires institutional confirmation of tender-approved civil construction cost breakdown from JKSPDC Engineering wing.",
    };
  }

  // 6. Standard JKSPDC Statutory Deduction
  return {
    coverageStatus: "COVERED_CIVIL_CONSTRUCTION",
    action: "DEDUCT_STATUTORY_CESS",
    ratePercent: 1.0,
    constructionCostBasisRupees,
    statutoryGrossCessRupees,
    statutoryGrossCessPaise,
    adjustedDirectRemittanceRupees: 0,
    adjustedDirectRemittancePaise: 0n,
    netDeductionRupees: statutoryGrossCessRupees,
    netDeductionPaise: statutoryGrossCessPaise,
    statutoryReference: statutoryRef,
    employerCollectionResponsibility: employerResp,
    directRemittanceDetails: null,
    notes: "1% cess deducted by JKSPDC per J&K BOCW Welfare Board guidance for direct remittance to the Welfare Board.",
  };
}

/**
 * Authoritative Statutory Deduction Evaluator (Hardened V2.3)
 */
export function evaluateStatutoryDeductions(
  grossClaimRupees: number,
  timing: {
    invoiceDateStr: string;
    creditDateStr?: string | null;
    paymentDateStr?: string | null;
    deemedCreditDateStr?: string | null;
  },
  taxProfile: ContractorTaxProfile,
  contractContext: ContractFinancialContext,
  options?: {
    gstRatePercent?: number;
    ldAmountRupees?: number;
    advanceRecoveryRupees?: number;
    customRetentionPercent?: number;

    // Material exclusion criteria (Section 402(47)(e))
    materialsValueRupees?: number;
    isMaterialSeparatelySpecifiedInInvoice?: boolean;
    workClassification?: WorkContractClassification;
    isCustomerOrAssociateSupplied?: boolean;
    customerMaterialChallanOrRef?: string | null;
    customerMaterialDescription?: string | null;

    // BOCW Cess parameters
    constructionCostBasisRupees?: number;
    directBocwRemittance?: DirectBocwRemittance | null;

    // Rate in force / non-resident overrides
    rateInForcePercent?: number;
    isNonResidentWithRule37BcDocs?: boolean;
  }
): StatutoryDeductionResult {
  // 1. Resolve Effective Income-tax Triggering Date (Section 393 / 194C)
  const timingResolution = resolveEffectiveTaxDate(
    timing.invoiceDateStr,
    timing.creditDateStr,
    timing.paymentDateStr,
    timing.deemedCreditDateStr
  );

  const isTaxTriggered = timingResolution.isTriggered;
  const effectiveDate = timingResolution.effectiveDate;
  const effectiveDateStr = timingResolution.effectiveDateStr;

  const isPost2026TaxAct = Boolean(effectiveDate && effectiveDate >= INCOME_TAX_2025_ACT_EFFECTIVE_DATE);
  const incomeTaxSectionCitation = isTaxTriggered
    ? (isPost2026TaxAct ? "Section 393 of the Income-tax Act, 2025" : "Section 194C of the Income-tax Act, 1961")
    : "Section 393/194C: Withholding Trigger Pending (Neither Credit nor Payment Established)";

  const grossClaimPaise = rupeesToPaise(grossClaimRupees);
  const classification = resolveContractorClassification(taxProfile.classification, taxProfile.panNumber);
  const panStatus = evaluatePanStatus(taxProfile.panNumber, taxProfile.panVerified);

  // 2. GST Calculation
  let gstRate = options?.gstRatePercent ?? 18.0;
  let gstExemptionReason: string | null = null;
  let gstType: StatutoryDeductionResult["gstType"] = "CGST_SGST";

  const invoiceDate = new Date(timing.invoiceDateStr);
  if (taxProfile.gstExemptionCertificate) {
    const cert = taxProfile.gstExemptionCertificate;
    const isCertValid = !cert.validUntil || new Date(cert.validUntil) >= invoiceDate;
    if (isCertValid) {
      gstRate = 0.0;
      gstType = "EXEMPT";
      gstExemptionReason = `Exempted via Certificate ${cert.certificateNumber} (${cert.exemptionType})`;
    }
  }

  const supplierState = taxProfile.supplierStateCode || (taxProfile.gstin ? taxProfile.gstin.slice(0, 2) : "01");
  const posState = contractContext.placeOfSupplyStateCode || "01";
  const recipientState = contractContext.recipientStateCode || JKSPDC_RECIPIENT_STATE_CODE;

  if (gstRate > 0) {
    gstType = supplierState === posState ? "CGST_SGST" : "IGST";
  }

  const gstAmountPaise = computePercentagePaise(grossClaimPaise, gstRate);
  const gstAmountRupees = paiseToRupees(gstAmountPaise);
  const totalClaimWithGstPaise = grossClaimPaise + gstAmountPaise;
  const totalClaimWithGstRupees = paiseToRupees(totalClaimWithGstPaise);

  // 3. Section 402(47)(e) Material Value Exclusion Evaluation
  const materialExclusionAudit = evaluateMaterialExclusion(grossClaimRupees, options, contractContext);
  const materialsExcludedRupees = materialExclusionAudit.excludedMaterialValueRupees;
  const taxableWorkPortionRupees = materialExclusionAudit.taxableWorkPortionRupees;
  const taxableWorkPortionPaise = rupeesToPaise(taxableWorkPortionRupees);

  // 4. Income-tax TDS Evaluation
  let itTdsItem: DeductionBreakdownItem;

  if (!isTaxTriggered) {
    // Under Section 393/194C: Tax withholding is not triggered until credit or payment occurs
    itTdsItem = {
      name: "Income-tax TDS",
      code: "IT_TDS",
      applicable: false,
      statutoryReference: incomeTaxSectionCitation,
      ratePercent: 0.0,
      baseAmountRupees: 0,
      baseAmountPaise: 0n,
      deductionAmountRupees: 0,
      deductionAmountPaise: 0n,
      exemptionReason: "TDS not triggered: Neither credit to contractor account nor payment has occurred or been established. Withholding is assessed upon credit or payment, whichever is earlier.",
      notes: `Statutory triggering event pending. Invoice date (${timing.invoiceDateStr}) recorded for documentation.`,
    };
  } else {
    // Payee tax-year cumulative gross calculation
    const payeeTaxYearCumulative = (contractContext.payeeFiscalYearCumulativeGrossRupees ?? contractContext.cumulativeBilledGrossRupees ?? 0) + grossClaimRupees;
    const totalContractVal = contractContext.totalContractValue || 0;

    // Evaluate PAN and Higher Deduction
    const panEvaluation = evaluateSection397HigherDeduction({
      classification,
      panStatus,
      isPost2026TaxAct,
      rateInForceOverride: options?.rateInForcePercent,
      isNonResidentWithRule37BcDocs: options?.isNonResidentWithRule37BcDocs ?? taxProfile.isNonResidentWithRule37BcDocs,
      lowerTdsCertificate: taxProfile.lowerTdsCertificate,
      effectiveDate,
    });

    let tdsRate = panEvaluation.applicableRatePercent;
    let tdsApplicable = tdsRate > 0;
    let tdsExemptionReason: string | null = null;
    let tdsStatutoryRef = `${incomeTaxSectionCitation} read with ${panEvaluation.statutoryCitation}`;

    // Threshold check: Single bill < ₹30,000 AND payee tax-year aggregate < ₹1,00,000 AND total contract < ₹1,00,000
    if (
      grossClaimRupees < TDS_SINGLE_BILL_THRESHOLD &&
      payeeTaxYearCumulative < TDS_AGGREGATE_THRESHOLD &&
      totalContractVal < TDS_AGGREGATE_THRESHOLD
    ) {
      tdsRate = 0.0;
      tdsApplicable = false;
      tdsExemptionReason = `Threshold exemption: Bill amount ₹${grossClaimRupees.toLocaleString("en-IN")} < ₹${TDS_SINGLE_BILL_THRESHOLD.toLocaleString("en-IN")} and payee fiscal year aggregate < ₹${TDS_AGGREGATE_THRESHOLD.toLocaleString("en-IN")}`;
    }

    const tdsAmountPaise = tdsApplicable ? computePercentagePaise(taxableWorkPortionPaise, tdsRate) : 0n;
    const tdsAmountRupees = paiseToRupees(tdsAmountPaise);

    let tdsNotes = panEvaluation.auditNotes;
    if (materialsExcludedRupees > 0) {
      tdsNotes += ` • ${materialExclusionAudit.reason}`;
    }

    itTdsItem = {
      name: "Income-tax TDS",
      code: "IT_TDS",
      applicable: tdsApplicable,
      statutoryReference: tdsStatutoryRef,
      ratePercent: tdsRate,
      baseAmountRupees: taxableWorkPortionRupees,
      baseAmountPaise: taxableWorkPortionPaise,
      deductionAmountRupees: tdsAmountRupees,
      deductionAmountPaise: tdsAmountPaise,
      exemptionReason: tdsExemptionReason,
      notes: tdsNotes,
    };
  }

  // 5. GST TDS (Section 51 of CGST Act, 2017 & Section 51(1) Proviso)
  let gstTdsRate = 2.0;
  let gstTdsApplicable = true;
  let gstTdsReason: string | null = null;
  let gstTdsRef = "Section 51 of the CGST/SGST Act, 2017 (Notified PSU Deductor Notification No. 50/2018-CT)";
  const totalContractVal = contractContext.totalContractValue || 0;

  if (totalContractVal <= GST_TDS_CONTRACT_THRESHOLD) {
    gstTdsRate = 0.0;
    gstTdsApplicable = false;
    gstTdsReason = `Exempt: Total contract value (₹${totalContractVal.toLocaleString("en-IN")}) <= ₹${GST_TDS_CONTRACT_THRESHOLD.toLocaleString("en-IN")}`;
  } else if (supplierState !== recipientState && posState !== recipientState && supplierState === posState) {
    // Proviso to Section 51(1): No deduction if location of supplier and place of supply are in a State/UT
    // different from recipient's State of registration (e.g. Supplier in Punjab, POS in Punjab, JKSPDC in J&K).
    gstTdsRate = 0.0;
    gstTdsApplicable = false;
    gstTdsReason = `Exempt under Proviso to Section 51(1): Supplier location (${supplierState}) and place of supply (${posState}) are outside recipient state (${recipientState})`;
    gstTdsRef += " [Proviso to Section 51(1) Applied - Outside State Exemption]";
  } else if (supplierState !== posState) {
    gstTdsRef += " [Inter-State Supply: 2% IGST TDS]";
  } else {
    gstTdsRef += " [Intra-State Supply: 1% CGST + 1% SGST TDS]";
  }

  const gstTdsAmountPaise = gstTdsApplicable ? computePercentagePaise(grossClaimPaise, gstTdsRate) : 0n;
  const gstTdsAmountRupees = paiseToRupees(gstTdsAmountPaise);

  const gstTdsItem: DeductionBreakdownItem = {
    name: "GST TDS",
    code: "GST_TDS",
    applicable: gstTdsApplicable,
    statutoryReference: gstTdsRef,
    ratePercent: gstTdsRate,
    baseAmountRupees: grossClaimRupees,
    baseAmountPaise: grossClaimPaise,
    deductionAmountRupees: gstTdsAmountRupees,
    deductionAmountPaise: gstTdsAmountPaise,
    exemptionReason: gstTdsReason,
    notes: gstTdsApplicable
      ? `Deducted by JKSPDC as notified PSU deductor on taxable value (₹${grossClaimRupees.toLocaleString("en-IN")})`
      : gstTdsReason || "Exempt",
  };

  // 6. Construction Welfare Cess (J&K BOCW Board Model)
  const bocwAssessment = evaluateBocwCess(grossClaimRupees, effectiveDate, taxProfile, contractContext, options);
  const cessItem: DeductionBreakdownItem = {
    name: "Construction Welfare Cess",
    code: "BOCW_CESS",
    applicable: bocwAssessment.netDeductionPaise > 0n,
    statutoryReference: bocwAssessment.statutoryReference,
    ratePercent: bocwAssessment.ratePercent,
    baseAmountRupees: bocwAssessment.constructionCostBasisRupees,
    baseAmountPaise: rupeesToPaise(bocwAssessment.constructionCostBasisRupees),
    deductionAmountRupees: bocwAssessment.netDeductionRupees,
    deductionAmountPaise: bocwAssessment.netDeductionPaise,
    exemptionReason: bocwAssessment.action === "EXEMPT_NON_CONSTRUCTION"
      ? "Exempt: Work does not fall within construction-cess coverage"
      : bocwAssessment.action === "FULLY_SATISFIED_BY_DIRECT_REMITTANCE"
      ? "Satisfied: 100% covered by verified direct remittance to J&K BOCW Board"
      : null,
    notes: bocwAssessment.notes,
  };

  // 7. Contractual Retention
  const hasRetentionClause = contractContext.hasContractualRetentionClause ?? (contractContext.retentionPercent != null && contractContext.retentionPercent > 0);
  const retentionPercent = hasRetentionClause ? (options?.customRetentionPercent ?? contractContext.retentionPercent ?? 5.0) : 0.0;
  const ceilingPercent = contractContext.retentionCeilingPercent ?? (hasRetentionClause ? 5.0 : 0.0);
  const retentionCeilingRupees = (totalContractVal * ceilingPercent) / 100;
  const retentionCeilingPaise = rupeesToPaise(retentionCeilingRupees);

  let retentionPaise = 0n;
  let retentionReason: string | null = null;

  if (!hasRetentionClause || retentionPercent <= 0) {
    retentionReason = "No contractual retention clause in package contract agreement";
  } else {
    const pastRetentionPaise = rupeesToPaise(contractContext.cumulativeRetentionDeductedRupees || 0);
    retentionPaise = computePercentagePaise(grossClaimPaise, retentionPercent);

    if (pastRetentionPaise + retentionPaise > retentionCeilingPaise) {
      const availableUnderCeiling = retentionCeilingPaise > pastRetentionPaise
        ? retentionCeilingPaise - pastRetentionPaise
        : 0n;
      if (availableUnderCeiling < retentionPaise) {
        retentionPaise = availableUnderCeiling;
        retentionReason = `Retention capped at ${ceilingPercent}% contractual ceiling (₹${retentionCeilingRupees.toLocaleString("en-IN")})`;
      }
    }
  }
  const retentionRupees = paiseToRupees(retentionPaise);

  const retentionItem: DeductionBreakdownItem = {
    name: "Contractual Retention Money",
    code: "RETENTION",
    applicable: retentionPaise > 0n,
    statutoryReference: hasRetentionClause
      ? `Contract Agreement Clause: Security Deposit / Retention Deductions (${retentionPercent}%)`
      : "Contract Agreement: No Retention Clause",
    ratePercent: retentionPercent,
    baseAmountRupees: grossClaimRupees,
    baseAmountPaise: grossClaimPaise,
    deductionAmountRupees: retentionRupees,
    deductionAmountPaise: retentionPaise,
    exemptionReason: retentionReason,
    notes: hasRetentionClause
      ? `Deducted @ ${retentionPercent}% up to max ceiling of ₹${retentionCeilingRupees.toLocaleString("en-IN")}`
      : "Exempt: No retention clause in contract terms",
  };

  // 8. Liquidated Damages & Mobilization Advance Recovery
  const ldRupees = options?.ldAmountRupees || 0;
  const ldPaise = rupeesToPaise(ldRupees);
  const ldItem: DeductionBreakdownItem = {
    name: "Liquidated Damages (LD)",
    code: "LD",
    applicable: ldPaise > 0n,
    statutoryReference: "Contract Delay Penalty / Liquidated Damages Clause",
    ratePercent: 0,
    baseAmountRupees: ldRupees,
    baseAmountPaise: ldPaise,
    deductionAmountRupees: ldRupees,
    deductionAmountPaise: ldPaise,
    notes: ldPaise > 0n ? "Deducted per contractual delay assessment" : "No delay penalties applicable",
  };

  const advRupees = options?.advanceRecoveryRupees || 0;
  const advPaise = rupeesToPaise(advRupees);
  const advItem: DeductionBreakdownItem = {
    name: "Mobilization Advance Recovery",
    code: "ADV_RECOVERY",
    applicable: advPaise > 0n,
    statutoryReference: "Contract Clause: Pro-rata Mobilization Advance Recovery",
    ratePercent: 0,
    baseAmountRupees: advRupees,
    baseAmountPaise: advPaise,
    deductionAmountRupees: advRupees,
    deductionAmountPaise: advPaise,
    notes: advPaise > 0n ? "Deducted pro-rata from running account bill" : "No advance recovery due",
  };

  // Total Deductions & Net Disbursable
  const totalDeductionsPaise =
    itTdsItem.deductionAmountPaise +
    gstTdsAmountPaise +
    bocwAssessment.netDeductionPaise +
    retentionPaise +
    ldPaise +
    advPaise;
  const totalDeductionsRupees = paiseToRupees(totalDeductionsPaise);

  const netDisbursablePaise = totalClaimWithGstPaise > totalDeductionsPaise
    ? totalClaimWithGstPaise - totalDeductionsPaise
    : 0n;
  const netDisbursableRupees = paiseToRupees(netDisbursablePaise);

  return {
    invoiceDate: timing.invoiceDateStr,
    creditDate: timing.creditDateStr || null,
    paymentDate: timing.paymentDateStr || null,
    effectiveTaxDate: effectiveDateStr || null,
    isTaxTriggered,
    isPost2026TaxAct,
    incomeTaxSectionCitation,
    contractorClassification: classification,
    panStatus,

    grossClaimPaise,
    grossClaimRupees,
    materialsExcludedRupees,
    taxableWorkPortionRupees,
    materialsExclusionAudit: materialExclusionAudit,

    gstRatePercent: gstRate,
    gstType,
    gstAmountPaise,
    gstAmountRupees,

    totalClaimWithGstPaise,
    totalClaimWithGstRupees,

    deductions: {
      incomeTaxTds: itTdsItem,
      gstTds: gstTdsItem,
      bocwCess: cessItem,
      retention: retentionItem,
      liquidatedDamages: ldItem,
      advanceRecovery: advItem,
    },

    totalDeductionsPaise,
    totalDeductionsRupees,

    netDisbursablePaise,
    netDisbursableRupees,

    bocwAssessmentDetails: bocwAssessment,

    auditSummary: {
      appliedAt: new Date().toISOString(),
      rulesEngineVersion: "JKSPDC-FIN-V2.3-AUTHORITATIVE",
      pendingValidationDiscrepancyNotes: PENDING_FINANCE_VALIDATION_ITEMS,
    },
  };
}
