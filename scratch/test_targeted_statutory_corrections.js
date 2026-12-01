const Database = require("better-sqlite3");
const {
  evaluateStatutoryDeductions,
  resolveEffectiveTaxDate,
  evaluateMaterialExclusion,
  evaluateSection397HigherDeduction,
  evaluateBocwCess,
  resolveContractorClassification,
  isValidPanFormat,
  evaluatePanStatus,
  computePercentagePaise,
  paiseToRupees,
  rupeesToPaise,
  PENDING_FINANCE_VALIDATION_ITEMS,
} = require("../lib/statutory-deductions");
const {
  determineMeasurementMethod,
  evaluateMeasurementBillingEligibility,
  UNIT_METHOD_DEFINITIONS,
} = require("../lib/measurement-units");
const {
  calculateLineItemGross,
  calculateBillFinancials,
} = require("../lib/financial-precision");

// Initialize isolated test database via better-sqlite3
const isolatedDb = new Database("scratch/isolated_test_b4_1.db");
isolatedDb.pragma("journal_mode = WAL");
isolatedDb.pragma("foreign_keys = ON");

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  passedTests++;
  console.log(`  ✓ PASS: ${message}`);
}

async function runTestSuite() {
  console.log("\n=====================================================================");
  console.log("JKSPDC DELIVERY B4.1 — FINAL STATUTORY CALCULATION CORRECTIONS TEST");
  console.log("=====================================================================\n");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 1: REMOVAL OF INVOICE-DATE FALLBACK & STATUTORY TRIGGERING (REQ 3)
  // ---------------------------------------------------------------------------------
  console.log("--- 1. Removal of Invoice-Date Fallback & Statutory TDS Triggering ---");

  // 1a. Pre-April invoice, Post-April credit date -> Earliest credit triggers Section 393
  const test1a = resolveEffectiveTaxDate("2026-03-15", "2026-04-10", "2026-04-15");
  assert(test1a.isTriggered === true, "Triggered when credit date is present");
  assert(test1a.effectiveDateStr === "2026-04-10", "Resolves earlier credit date (2026-04-10) over payment date (2026-04-15)");
  assert(test1a.source === "CREDIT_DATE", "Source identified as CREDIT_DATE");
  assert(test1a.invoiceDateStr === "2026-03-15", "Retains invoice date (2026-03-15) separately");

  const res1a = evaluateStatutoryDeductions(
    100000,
    { invoiceDateStr: "2026-03-15", creditDateStr: "2026-04-10", paymentDateStr: "2026-04-15" },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 5000000 }
  );
  assert(res1a.isTaxTriggered === true, "TDS is triggered when credit date exists");
  assert(res1a.invoiceDate === "2026-03-15", "Retains invoice date (2026-03-15) separately in result");
  assert(res1a.effectiveTaxDate === "2026-04-10", "Effective tax date set to credit date (2026-04-10)");
  assert(res1a.isPost2026TaxAct === true, "Evaluated as post-1 April 2026 transaction");
  assert(res1a.incomeTaxSectionCitation.includes("Section 393 of the Income-tax Act, 2025"), "Cites Section 393 of Income-tax Act, 2025");
  assert(res1a.deductions.incomeTaxTds.applicable === true, "TDS deduction is active when triggered");

  // 1b. Post-April invoice, Pre-April credit date (Advance / Pre-credit) -> Pre-April credit triggers Section 194C
  const test1b = resolveEffectiveTaxDate("2026-04-10", "2026-03-25", null);
  assert(test1b.isTriggered === true, "Triggered when credit date is present");
  assert(test1b.effectiveDateStr === "2026-03-25", "Resolves pre-April credit date (2026-03-25)");

  const res1b = evaluateStatutoryDeductions(
    100000,
    { invoiceDateStr: "2026-04-10", creditDateStr: "2026-03-25", paymentDateStr: null },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 5000000 }
  );
  assert(res1b.invoiceDate === "2026-04-10", "Retains invoice date (2026-04-10) separately");
  assert(res1b.effectiveTaxDate === "2026-03-25", "Effective tax date set to earlier credit date (2026-03-25)");
  assert(res1b.isPost2026TaxAct === false, "Evaluated as pre-1 April 2026 transaction");
  assert(res1b.incomeTaxSectionCitation.includes("Section 194C of the Income-tax Act, 1961"), "Cites Section 194C of Income-tax Act, 1961");

  // 1c. Payment date earlier than credit date
  const test1c = resolveEffectiveTaxDate("2026-05-10", "2026-05-20", "2026-05-05");
  assert(test1c.effectiveDateStr === "2026-05-05" && test1c.source === "PAYMENT_DATE", "Resolves earlier payment date over credit date");

  // 1d. CRITICAL REQUIREMENT: NO silent invoice-date fallback when both credit and payment dates absent
  const test1d = resolveEffectiveTaxDate("2026-03-20", null, null);
  assert(test1d.isTriggered === false, "Tax is NOT triggered when neither credit nor payment date provided");
  assert(test1d.source === "NOT_TRIGGERED", "Source is NOT_TRIGGERED");
  assert(test1d.status === "PENDING_TAX_TRIGGER", "Status is PENDING_TAX_TRIGGER");
  assert(test1d.effectiveDate === null, "Effective date is null (no silent invoice-date fallback)");
  assert(test1d.invoiceDateStr === "2026-03-20", "Invoice date retained separately for documentation");

  const res1d = evaluateStatutoryDeductions(
    100000,
    { invoiceDateStr: "2026-03-20", creditDateStr: null, paymentDateStr: null },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 5000000 }
  );
  assert(res1d.isTaxTriggered === false, "isTaxTriggered is false when neither credit nor payment established");
  assert(res1d.effectiveTaxDate === null, "effectiveTaxDate is null");
  assert(res1d.deductions.incomeTaxTds.applicable === false, "TDS deduction not finalised when trigger event absent");
  assert(res1d.deductions.incomeTaxTds.deductionAmountRupees === 0, "TDS deduction amount is ₹0 while pending trigger");
  assert(res1d.deductions.incomeTaxTds.exemptionReason.includes("TDS not triggered"), "Exemption reason explains pending statutory trigger");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 2: SECTION 402(47)(e) MATERIAL-VALUE EXCLUSION RESTRICTION (REQ 1)
  // ---------------------------------------------------------------------------------
  console.log("\n--- 2. Section 402(47)(e) Material-Value Exclusion Restriction ---");

  // Case 2a: Qualifying Section 402(47)(e) manufacturing work with customer-supplied material
  const matQualifying = evaluateMaterialExclusion(
    500000,
    {
      materialsValueRupees: 200000,
      isMaterialSeparatelySpecifiedInInvoice: true,
      workClassification: "SECTION_402_47_E_MANUFACTURING",
      isCustomerOrAssociateSupplied: true,
      customerMaterialChallanOrRef: "JKSPDC/FAB/CH-2026/04",
    }
  );
  assert(matQualifying.qualifies === true, "Section 402(47)(e) manufacturing work with customer material qualifies");
  assert(matQualifying.excludedMaterialValueRupees === 200000, "₹2,00,000 excluded from TDS base");
  assert(matQualifying.taxableWorkPortionRupees === 300000, "Taxable work portion is ₹3,00,000");

  const resQualifyingBill = evaluateStatutoryDeductions(
    500000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "AAACP1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 5000000 },
    {
      materialsValueRupees: 200000,
      isMaterialSeparatelySpecifiedInInvoice: true,
      workClassification: "SECTION_402_47_E_MANUFACTURING",
      isCustomerOrAssociateSupplied: true,
      customerMaterialChallanOrRef: "JKSPDC/FAB/CH-2026/04",
    }
  );
  assert(resQualifyingBill.materialsExcludedRupees === 200000, "Bill reflects ₹2,00,000 excluded material");
  assert(resQualifyingBill.taxableWorkPortionRupees === 300000, "Taxable work portion is ₹3,00,000");
  assert(resQualifyingBill.deductions.incomeTaxTds.deductionAmountRupees === 6000, "2% on ₹3,00,000 = ₹6,000 (not on gross ₹5,00,000)");

  // Case 2b: Customer-supplied material separately itemised on contract
  const matCustomerSupplied = evaluateMaterialExclusion(
    500000,
    {
      materialsValueRupees: 150000,
      isMaterialSeparatelySpecifiedInInvoice: true,
      workClassification: "CUSTOMER_SUPPLIED_MATERIAL_WORK",
      isCustomerOrAssociateSupplied: true,
      customerMaterialChallanOrRef: "JKSPDC/STORE/ISSUE-884",
    }
  );
  assert(matCustomerSupplied.qualifies === true, "Customer-supplied material with issue challan qualifies");
  assert(matCustomerSupplied.excludedMaterialValueRupees === 150000, "₹1,50,000 excluded from TDS base");
  assert(matCustomerSupplied.taxableWorkPortionRupees === 350000, "Taxable work portion is ₹3,50,000");

  // Case 2c: Contractor-purchased OEM equipment separately itemised -> DISALLOWED!
  const matOemEquipment = evaluateMaterialExclusion(
    5000000, // ₹50 Lakh bill
    {
      materialsValueRupees: 4000000, // ₹40 Lakh turbine/transformer
      isMaterialSeparatelySpecifiedInInvoice: true,
      workClassification: "ELECTRO_MECHANICAL_SITC",
      isCustomerOrAssociateSupplied: false, // Bought from third-party OEM, NOT customer-supplied!
    }
  );
  assert(matOemEquipment.qualifies === false, "Contractor-purchased OEM equipment does NOT qualify for material exclusion");
  assert(matOemEquipment.excludedMaterialValueRupees === 0, "₹0 excluded for contractor-purchased OEM equipment");
  assert(matOemEquipment.taxableWorkPortionRupees === 5000000, "Full gross bill (₹50 Lakh) remains in statutory TDS base");
  assert(matOemEquipment.reason.includes("Contractor-purchased OEM equipment does not qualify"), "Reason explains OEM contractor purchase restriction");

  const resOemBill = evaluateStatutoryDeductions(
    5000000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "AAACP1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 50000000 },
    {
      materialsValueRupees: 4000000,
      isMaterialSeparatelySpecifiedInInvoice: true,
      workClassification: "ELECTRO_MECHANICAL_SITC",
      isCustomerOrAssociateSupplied: false,
    }
  );
  assert(resOemBill.materialsExcludedRupees === 0, "Bill excludes ₹0 for contractor-purchased OEM equipment");
  assert(resOemBill.deductions.incomeTaxTds.deductionAmountRupees === 100000, "2% on full ₹50,00,000 = ₹1,00,000");

  // Case 2d: Ordinary civil works with separately itemised materials -> DISALLOWED!
  const matOrdinaryCivil = evaluateMaterialExclusion(
    1000000,
    {
      materialsValueRupees: 600000, // Cement, sand, aggregate itemised by contractor
      isMaterialSeparatelySpecifiedInInvoice: true,
      workClassification: "CIVIL_CONSTRUCTION",
      isCustomerOrAssociateSupplied: false, // Contractor-purchased
    }
  );
  assert(matOrdinaryCivil.qualifies === false, "Ordinary civil works with contractor-procured materials do NOT qualify");
  assert(matOrdinaryCivil.excludedMaterialValueRupees === 0, "₹0 excluded for ordinary civil contractor materials");
  assert(matOrdinaryCivil.taxableWorkPortionRupees === 1000000, "Full gross bill (₹10 Lakh) forms statutory TDS base");

  const resCivilBill = evaluateStatutoryDeductions(
    1000000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "AAACP1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 10000000, isCivilWork: true },
    {
      materialsValueRupees: 600000,
      isMaterialSeparatelySpecifiedInInvoice: true,
      workClassification: "CIVIL_CONSTRUCTION",
      isCustomerOrAssociateSupplied: false,
    }
  );
  assert(resCivilBill.materialsExcludedRupees === 0, "Civil bill excludes ₹0 for contractor materials");
  assert(resCivilBill.deductions.incomeTaxTds.deductionAmountRupees === 20000, "2% on full ₹10,00,000 = ₹20,000");

  // Case 2e: Cases with no separate material value
  const matNoSeparate = evaluateMaterialExclusion(1000000, {});
  assert(matNoSeparate.qualifies === false, "No separate material value claimed");
  assert(matNoSeparate.excludedMaterialValueRupees === 0, "Excluded material is ₹0");
  assert(matNoSeparate.taxableWorkPortionRupees === 1000000, "Taxable portion is full gross ₹10 Lakh");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 3: J&K BOCW CONSTRUCTION CESS APPLICABILITY MODEL (REQ 2)
  // ---------------------------------------------------------------------------------
  console.log("\n--- 3. J&K BOCW Construction Cess Applicability Model ---");

  // 3a. Civil construction under J&K BOCW Board Guidance -> JKSPDC deducts 1% even if contract is silent
  const bocwCivilStandard = evaluateBocwCess(
    1000000,
    new Date("2026-05-15"),
    { panNumber: "ABCDE1234F" },
    { projectId: "p1", totalContractValue: 10000000, isCivilWork: true, isCessDeductibleByDepartment: false } // contract silent
  );
  assert(bocwCivilStandard.coverageStatus === "COVERED_CIVIL_CONSTRUCTION", "Identified as COVERED_CIVIL_CONSTRUCTION");
  assert(bocwCivilStandard.action === "DEDUCT_STATUTORY_CESS", "Action is DEDUCT_STATUTORY_CESS per J&K Board statutory guidance");
  assert(bocwCivilStandard.netDeductionRupees === 10000, "1% on ₹10,00,000 = ₹10,000");
  assert(bocwCivilStandard.employerCollectionResponsibility.includes("JKSPDC"), "Identifies JKSPDC collection responsibility");
  assert(bocwCivilStandard.statutoryReference.includes("Section 100 of the Code on Social Security, 2020"), "Cites Section 100 of Code on Social Security, 2020");

  // 3b. Pure non-construction work (consultancy / equipment supply) -> EXEMPT
  const bocwNonCivil = evaluateBocwCess(
    1000000,
    new Date("2026-05-15"),
    { panNumber: "ABCDE1234F" },
    { projectId: "p1", totalContractValue: 10000000, isCivilWork: false },
    { workClassification: "CONSULTANCY_SERVICES" }
  );
  assert(bocwNonCivil.coverageStatus === "EXEMPT_NON_CONSTRUCTION", "Identified as EXEMPT_NON_CONSTRUCTION");
  assert(bocwNonCivil.action === "EXEMPT_NON_CONSTRUCTION", "Action is EXEMPT_NON_CONSTRUCTION");
  assert(bocwNonCivil.netDeductionRupees === 0, "Cess deduction is ₹0 for non-construction work");

  // 3c. Contractor documented advance/direct remittance VERIFIED by J&K Board -> Adjusted against liability
  const bocwVerifiedDirect = evaluateBocwCess(
    1000000, // Gross claim: ₹10 Lakh -> 1% cess = ₹10,000
    new Date("2026-05-15"),
    { panNumber: "ABCDE1234F" },
    { projectId: "p1", totalContractValue: 10000000, isCivilWork: true },
    {
      directBocwRemittance: {
        boardReceiptNumber: "JKBOCW/REC/2026/9941",
        boardChallanNumber: "CH-00912",
        remittanceDate: "2026-05-10",
        remittedAmountRupees: 7000, // Already paid ₹7,000 to Board
        isVerifiedByBoard: true,
      },
    }
  );
  assert(bocwVerifiedDirect.action === "ADJUST_VERIFIED_DIRECT_REMITTANCE", "Action is ADJUST_VERIFIED_DIRECT_REMITTANCE");
  assert(bocwVerifiedDirect.statutoryGrossCessRupees === 10000, "Gross liability is ₹10,000");
  assert(bocwVerifiedDirect.adjustedDirectRemittanceRupees === 7000, "Adjusted verified remittance is ₹7,000");
  assert(bocwVerifiedDirect.netDeductionRupees === 3000, "Net JKSPDC deduction is ₹3,000 (balance)");

  // 3c-ii. Verified advance payment fully covers liability
  const bocwFullyCovered = evaluateBocwCess(
    500000, // Gross: ₹5 Lakh -> 1% cess = ₹5,000
    new Date("2026-05-15"),
    { panNumber: "ABCDE1234F" },
    { projectId: "p1", totalContractValue: 10000000, isCivilWork: true },
    {
      directBocwRemittance: {
        boardReceiptNumber: "JKBOCW/REC/2026/8821",
        remittanceDate: "2026-05-10",
        remittedAmountRupees: 10000,
        isVerifiedByBoard: true,
      },
    }
  );
  assert(bocwFullyCovered.action === "FULLY_SATISFIED_BY_DIRECT_REMITTANCE", "Action is FULLY_SATISFIED_BY_DIRECT_REMITTANCE");
  assert(bocwFullyCovered.netDeductionRupees === 0, "Net deduction is ₹0 when fully covered by verified receipt");

  // 3d. Contractor claims direct remittance but receipt is UNVERIFIED -> REVIEW_REQUIRED (Do NOT automatically exempt or zero!)
  const bocwUnverifiedClaim = evaluateBocwCess(
    1000000,
    new Date("2026-05-15"),
    { panNumber: "ABCDE1234F" },
    { projectId: "p1", totalContractValue: 10000000, isCivilWork: true },
    {
      directBocwRemittance: {
        boardReceiptNumber: "PENDING_CLAIM",
        remittanceDate: "2026-05-10",
        remittedAmountRupees: 10000,
        isVerifiedByBoard: false, // UNVERIFIED
      },
    }
  );
  assert(bocwUnverifiedClaim.action === "REVIEW_REQUIRED", "Action marked as REVIEW_REQUIRED when remittance is unverified");
  assert(bocwUnverifiedClaim.netDeductionRupees === 10000, "Deduction retained provisionally (not automatically zero)");
  assert(bocwUnverifiedClaim.notes.includes("REVIEW_REQUIRED"), "Notes explicitly flag review required awaiting institutional confirmation");

  // 3e. Composite contract without demarcated construction cost -> REVIEW_REQUIRED_DEMARCATION
  const bocwCompositeDemarcation = evaluateBocwCess(
    2000000,
    new Date("2026-05-15"),
    { panNumber: "ABCDE1234F" },
    { projectId: "p1", totalContractValue: 50000000, isCivilWork: true },
    { workClassification: "EPC_TURNKEY" } // no constructionCostBasisRupees provided
  );
  assert(bocwCompositeDemarcation.coverageStatus === "REVIEW_REQUIRED_DEMARCATION", "Status is REVIEW_REQUIRED_DEMARCATION");
  assert(bocwCompositeDemarcation.action === "REVIEW_REQUIRED", "Action is REVIEW_REQUIRED");

  // 3f. Pre-May 2026 citation history check
  const bocwPreMay = evaluateBocwCess(
    1000000,
    new Date("2026-04-15"), // before 8 May 2026
    { panNumber: "ABCDE1234F" },
    { projectId: "p1", totalContractValue: 10000000, isCivilWork: true }
  );
  assert(bocwPreMay.statutoryReference.includes("Building and Other Construction Workers' Welfare Cess Act, 1996"), "Cites 1996 Act for pre-8 May 2026 transaction");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 4: PAN HIGHER DEDUCTION (SECTION 397(2)) (REQ 4)
  // ---------------------------------------------------------------------------------
  console.log("\n--- 4. Section 397(2) PAN Higher-Deduction Rule & Format vs Verification ---");

  // 4a. PAN format validation distinct from verification
  assert(isValidPanFormat("ABCDE1234F") === true, "Valid PAN structure recognised");
  assert(isValidPanFormat("ABCDE12345") === false, "Invalid PAN structure rejected");
  assert(evaluatePanStatus("ABCDE1234F", false) === "FORMAT_VALID_UNVERIFIED", "Valid-looking PAN is FORMAT_VALID_UNVERIFIED, NOT VERIFIED_MATCH");
  assert(evaluatePanStatus("ABCDE1234F", true) === "VERIFIED_MATCH", "Only officially confirmed PAN is VERIFIED_MATCH");

  // 4b. Format valid unverified payee applies standard rate with registry audit note
  const panUnverifiedEval = evaluateSection397HigherDeduction({
    classification: "COMPANY",
    panStatus: "FORMAT_VALID_UNVERIFIED",
    isPost2026TaxAct: true,
  });
  assert(panUnverifiedEval.applicableRatePercent === 2.0, "Standard 2% applied for FORMAT_VALID_UNVERIFIED");
  assert(panUnverifiedEval.isHigherDeductionApplied === false, "Higher deduction not applied to syntactically valid PAN");
  assert(panUnverifiedEval.auditNotes.includes("official registry matching against payee entity identity is pending"), "Audit note records pending registry verification");

  // 4c. Section 397(2) Higher-of rule: max(provisionRate, rateInForce, 20%)
  const panMissingEval = evaluateSection397HigherDeduction({
    classification: "INDIVIDUAL_HUF",
    panStatus: "MISSING",
    isPost2026TaxAct: true,
  });
  assert(panMissingEval.applicableRatePercent === 20.0, "Higher-of rule yields 20% for missing PAN");
  assert(panMissingEval.isHigherDeductionApplied === true, "Higher deduction applied");
  assert(panMissingEval.provisionRatePercent === 1.0, "Provision rate recorded as 1.0%");
  assert(panMissingEval.thresholdFloorRatePercent === 20.0, "Threshold floor rate recorded as 20.0%");
  assert(panMissingEval.statutoryCitation.includes("Section 397(2) of the Income-tax Act, 2025"), "Cites Section 397(2)");

  // 4d. Exception: Non-resident payee furnishing Rule 37BC alternative documentation
  const panNonResEval = evaluateSection397HigherDeduction({
    classification: "COMPANY",
    panStatus: "MISSING",
    isPost2026TaxAct: true,
    isNonResidentWithRule37BcDocs: true,
    rateInForceOverride: 2.0,
  });
  assert(panNonResEval.applicableRatePercent === 2.0, "Rule 37BC exception prevents 20% higher deduction");
  assert(panNonResEval.isHigherDeductionApplied === false, "Higher deduction not applied");
  assert(panNonResEval.exceptionApplied.includes("Rule 37BC"), "Identifies Rule 37BC exception");

  // 4e. Exception: Valid Lower Deduction Certificate
  const panLowerCertEval = evaluateSection397HigherDeduction({
    classification: "COMPANY",
    panStatus: "VERIFIED_MATCH",
    isPost2026TaxAct: true,
    effectiveDate: new Date("2026-05-15"),
    lowerTdsCertificate: {
      certificateNumber: "AO-SMR-2026/001",
      lowerRatePercent: 0.5,
      validFrom: "2026-04-01",
      validTo: "2027-03-31",
    },
  });
  assert(panLowerCertEval.applicableRatePercent === 0.5, "Certified lower rate of 0.5% applied");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 5: SECTION 393 RATES, THRESHOLDS & DISCREPANCY LOGGING
  // ---------------------------------------------------------------------------------
  console.log("\n--- 5. Section 393 Rates, Thresholds & Discrepancy Logging ---");

  const resIndiv = evaluateStatutoryDeductions(
    200000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "AAAPM1234F", panVerified: true, classification: "INDIVIDUAL_HUF" },
    { projectId: "p1", totalContractValue: 5000000 }
  );
  assert(resIndiv.deductions.incomeTaxTds.ratePercent === 1.0, "Individual/HUF assessed at provisional statutory 1% rate");
  assert(resIndiv.deductions.incomeTaxTds.deductionAmountRupees === 2000, "1% on ₹2,00,000 = ₹2,000");

  const resComp = evaluateStatutoryDeductions(
    200000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "AAACP1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 5000000 }
  );
  assert(resComp.deductions.incomeTaxTds.ratePercent === 2.0, "Company assessed at provisional statutory 2% rate");
  assert(resComp.deductions.incomeTaxTds.deductionAmountRupees === 4000, "2% on ₹2,00,000 = ₹4,000");

  // Discrepancy note logged
  assert(PENDING_FINANCE_VALIDATION_ITEMS.length > 0, "Pending Finance/tax validation items documented");
  assert(resIndiv.auditSummary.pendingValidationDiscrepancyNotes[0].includes("Budget 2026 FAQ"), "Audit summary references Budget 2026 FAQ discrepancy item");

  // Threshold: Single bill < ₹30k and aggregate < ₹1L -> Exempt
  const resUnder30k = evaluateStatutoryDeductions(
    25000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "AAACP1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 80000, payeeFiscalYearCumulativeGrossRupees: 25000 }
  );
  assert(resUnder30k.deductions.incomeTaxTds.applicable === false, "Single bill < ₹30k and aggregate < ₹1L is exempt from TDS");
  assert(resUnder30k.deductions.incomeTaxTds.deductionAmountRupees === 0, "TDS deduction is ₹0 for below-threshold bill");

  // Single bill < ₹30k but payee tax-year aggregate exceeds ₹1,00,000 across contracts
  const resOverAggregate = evaluateStatutoryDeductions(
    25000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "AAACP1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 500000, payeeFiscalYearCumulativeGrossRupees: 120000 }
  );
  assert(resOverAggregate.deductions.incomeTaxTds.applicable === true, "Single bill < ₹30k is subject to TDS when payee fiscal year aggregate exceeds ₹1,00,000");
  assert(resOverAggregate.deductions.incomeTaxTds.deductionAmountRupees === 500, "2% on ₹25,000 = ₹500");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 6: GST TDS (SECTION 51 & SECTION 51(1) PROVISO)
  // ---------------------------------------------------------------------------------
  console.log("\n--- 6. GST TDS Section 51 & Proviso Rules ---");

  // 6a. Below ₹2.5 Lakh contract threshold -> Exempt
  const resSmallContract = evaluateStatutoryDeductions(
    50000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 200000 }
  );
  assert(resSmallContract.deductions.gstTds.applicable === false, "Contract value <= ₹2.5L is exempt from GST TDS");

  // 6b. Intra-state supply in J&K (Supplier 01, POS 01, Recipient 01)
  const resIntraGst = evaluateStatutoryDeductions(
    100000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY", supplierStateCode: "01" },
    { projectId: "p1", totalContractValue: 5000000, placeOfSupplyStateCode: "01", recipientStateCode: "01" }
  );
  assert(resIntraGst.deductions.gstTds.applicable === true, "Intra-state supply subject to GST TDS");
  assert(resIntraGst.deductions.gstTds.ratePercent === 2.0, "GST TDS rate is 2%");
  assert(resIntraGst.deductions.gstTds.statutoryReference.includes("Intra-State Supply: 1% CGST + 1% SGST TDS"), "Intra-state breakdown (1% CGST + 1% SGST)");

  // 6c. Inter-state supply to J&K (Supplier 03 [Punjab], POS 01 [J&K], Recipient 01 [J&K])
  const resInterGst = evaluateStatutoryDeductions(
    100000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY", supplierStateCode: "03" },
    { projectId: "p1", totalContractValue: 5000000, placeOfSupplyStateCode: "01", recipientStateCode: "01" }
  );
  assert(resInterGst.deductions.gstTds.applicable === true, "Inter-state supply subject to GST TDS");
  assert(resInterGst.deductions.gstTds.statutoryReference.includes("Inter-State Supply: 2% IGST TDS"), "Inter-state breakdown (2% IGST)");

  // 6d. Proviso to Section 51(1): Supplier in Punjab (03), POS in Punjab (03), Recipient in J&K (01)
  const resProvisoGst = evaluateStatutoryDeductions(
    100000,
    { invoiceDateStr: "2026-05-01", creditDateStr: "2026-05-02" },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY", supplierStateCode: "03" },
    { projectId: "p1", totalContractValue: 5000000, placeOfSupplyStateCode: "03", recipientStateCode: "01" }
  );
  assert(resProvisoGst.deductions.gstTds.applicable === false, "Exempt under Proviso to Section 51(1) when supplier & POS are outside recipient state");
  assert(resProvisoGst.deductions.gstTds.deductionAmountRupees === 0, "GST TDS is ₹0 under Proviso exemption");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 7: CONTRACTUAL RETENTION
  // ---------------------------------------------------------------------------------
  console.log("\n--- 7. Contractual Retention Based on Agreement Terms ---");

  // 7a. No retention clause in contract
  const resNoRetention = evaluateStatutoryDeductions(
    100000,
    { invoiceDateStr: "2026-05-15", creditDateStr: "2026-05-16" },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 5000000, hasContractualRetentionClause: false, retentionPercent: 0 }
  );
  assert(resNoRetention.deductions.retention.applicable === false, "Zero retention when contract has no retention clause");
  assert(resNoRetention.deductions.retention.deductionAmountRupees === 0, "Retention deduction is ₹0");

  // 7b. Explicit retention clause of 10%
  const res10Retention = evaluateStatutoryDeductions(
    100000,
    { invoiceDateStr: "2026-05-15", creditDateStr: "2026-05-16" },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY" },
    { projectId: "p1", totalContractValue: 5000000, hasContractualRetentionClause: true, retentionPercent: 10.0, retentionCeilingPercent: 10.0 }
  );
  assert(res10Retention.deductions.retention.applicable === true, "10% contractual retention applied");
  assert(res10Retention.deductions.retention.deductionAmountRupees === 10000, "10% of ₹1,00,000 = ₹10,000");

  // 7c. Retention capped at contractual ceiling
  const resCeilingRetention = evaluateStatutoryDeductions(
    1000000,
    { invoiceDateStr: "2026-05-15", creditDateStr: "2026-05-16" },
    { panNumber: "ABCDE1234F", panVerified: true, classification: "COMPANY" },
    {
      projectId: "p1",
      totalContractValue: 2000000,
      hasContractualRetentionClause: true,
      retentionPercent: 5.0,
      retentionCeilingPercent: 5.0,
      cumulativeRetentionDeductedRupees: 80000,
    }
  );
  assert(resCeilingRetention.deductions.retention.deductionAmountRupees === 20000, "Retention capped at remaining balance under ceiling (₹1,00,000 - ₹80,000 = ₹20,000)");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 8: UNIT-AWARE MEASUREMENT BOOK CALCULATIONS (B4 CONTROL 1)
  // ---------------------------------------------------------------------------------
  console.log("\n--- 8. Unit-Aware Measurement Book Calculations ---");
  const unitsToVerify = [
    { unit: "cum", expectedMethod: "VOLUME", expectedFormula: "L × B × D" },
    { unit: "sqm", expectedMethod: "AREA", expectedFormula: "L × B" },
    { unit: "rmt", expectedMethod: "LINEAR", expectedFormula: "L (Length)" },
    { unit: "m", expectedMethod: "LINEAR", expectedFormula: "L (Length)" },
    { unit: "MT", expectedMethod: "WEIGHT", expectedFormula: "Weight (Weighment / Standard Weight)" },
    { unit: "Sets", expectedMethod: "COUNT", expectedFormula: "Count (Nos / Sets / Units)" },
    { unit: "Nos", expectedMethod: "COUNT", expectedFormula: "Count (Nos / Sets / Units)" },
  ];

  for (const t of unitsToVerify) {
    const res = determineMeasurementMethod(t.unit);
    assert(res.method === t.expectedMethod, `Unit '${t.unit}' mapped to method ${t.expectedMethod}`);
    assert(res.formulaLabel === t.expectedFormula, `Unit '${t.unit}' mapped to formula '${t.expectedFormula}'`);
  }

  // Verify volume calculation (L × B × D)
  const volCalc = UNIT_METHOD_DEFINITIONS.VOLUME.calculateQuantity({ length: 10, breadth: 5, depth: 2, count: 1 });
  assert(volCalc === 100, "Volume: 10m × 5m × 2m = 100 cum");

  // Verify area calculation (L × B) - does NOT require depth!
  const areaCalc = UNIT_METHOD_DEFINITIONS.AREA.calculateQuantity({ length: 20, breadth: 10, count: 1 });
  assert(areaCalc === 200, "Area: 20m × 10m = 200 sqm (does not require depth)");

  // Verify linear calculation (L) - does NOT require breadth or depth!
  const linearCalc = UNIT_METHOD_DEFINITIONS.LINEAR.calculateQuantity({ length: 50, count: 2 });
  assert(linearCalc === 100, "Linear: 50m × 2 = 100 rmt");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 9: MEASUREMENT BOOK BILLING ELIGIBILITY (B4 CONTROL 2)
  // ---------------------------------------------------------------------------------
  console.log("\n--- 9. Measurement Book Billing Eligibility ---");

  // 9a. Verified entry is eligible
  const elVerified = evaluateMeasurementBillingEligibility({
    measuredQuantity: 150,
    status: "VERIFIED",
    checkedByName: "Er. Tariq Ahmad (AEE)",
  });
  assert(elVerified.isEligibleForBilling === true, "Verified entry is eligible for billing");
  assert(elVerified.eligibleQuantity === 150, "Full measured quantity (150) is eligible");
  assert(elVerified.statusCategory === "BILLABLE_VERIFIED", "Status category is BILLABLE_VERIFIED");

  // 9b. Unverified recorded entry is strictly INELIGIBLE
  const elUnverified = evaluateMeasurementBillingEligibility({
    measuredQuantity: 150,
    status: "RECORDED",
    checkedByName: null,
  });
  assert(elUnverified.isEligibleForBilling === false, "Unverified recorded entry is strictly ineligible");
  assert(elUnverified.eligibleQuantity === 0, "Eligible quantity is 0 for unverified entry");
  assert(elUnverified.statusCategory === "UNVERIFIED_PENDING", "Status category is UNVERIFIED_PENDING");

  // 9c. Superseded entry is strictly INELIGIBLE
  const elSuperseded = evaluateMeasurementBillingEligibility({
    measuredQuantity: 150,
    status: "SUPERSEDED",
    checkedByName: "Er. Tariq Ahmad",
  });
  assert(elSuperseded.isEligibleForBilling === false, "Superseded entry is strictly ineligible");
  assert(elSuperseded.eligibleQuantity === 0, "Eligible quantity is 0 for superseded entry");
  assert(elSuperseded.statusCategory === "SUPERSEDED_CORRECTED", "Status category is SUPERSEDED_CORRECTED");

  // 9d. Unauthorised excess entry has only the non-excess portion eligible
  const elExcess = evaluateMeasurementBillingEligibility({
    measuredQuantity: 300,
    status: "VERIFIED",
    checkedByName: "Er. Tariq Ahmad",
    isExcessAuthorized: false,
    excessQuantity: 50,
    contractualQuantity: 250,
  });
  assert(elExcess.eligibleQuantity === 250, "Only contractual ceiling quantity (250) is eligible");
  assert(elExcess.ineligibleQuantity === 50, "50 MT unauthorized excess strictly excluded from billing");
  assert(elExcess.statusCategory === "UNAUTHORIZED_EXCESS", "Status category is UNAUTHORIZED_EXCESS");

  // Pure 100% excess entry is completely ineligible
  const elPureExcess = evaluateMeasurementBillingEligibility({
    measuredQuantity: 50,
    status: "VERIFIED",
    checkedByName: "Er. Tariq Ahmad",
    isExcessAuthorized: false,
    excessQuantity: 50,
  });
  assert(elPureExcess.isEligibleForBilling === false, "100% unauthorized excess entry is completely ineligible for billing");
  assert(elPureExcess.eligibleQuantity === 0, "Eligible quantity is 0 for 100% unauthorized excess");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 10: FINANCIAL VALUATION & INTEGER-PAISE ARITHMETIC
  // ---------------------------------------------------------------------------------
  console.log("\n--- 10. Financial Valuation & Integer-Paise Arithmetic ---");

  const lineValuation = calculateLineItemGross("scope-1", "1.01", "Excavation", 200, 1200);
  assert(lineValuation.grossAmountRupees === 240000, "Line item gross: 200 @ ₹1200 = ₹2,40,000");
  assert(lineValuation.grossAmountPaise === 24000000n, "Exact BigInt paise: 24,000,000 paise");

  const billFinancials = calculateBillFinancials([lineValuation], { gstRatePercent: 18.0 });
  assert(billFinancials.grossRupees === 240000, "Bill gross is ₹2,40,000");
  assert(billFinancials.grossPaise === 24000000n, "Bill gross paise is 24,000,000n");
  assert(billFinancials.gstRupees === 43200, "18% GST is ₹43,200");
  assert(billFinancials.gstPaise === 4320000n, "18% GST paise is 4,320,000n");
  assert(billFinancials.totalClaimWithGstRupees === 283200, "Total claim with GST is ₹2,83,200");
  assert(billFinancials.totalClaimWithGstPaise === 28320000n, "Total claim paise is 28,320,000n");

  // ---------------------------------------------------------------------------------
  // TEST SUITE 11: ISOLATED DATABASE VERIFICATION & SAFEGUARD INTEGRITY
  // ---------------------------------------------------------------------------------
  console.log("\n--- 11. Isolated Database Verification & Safeguard Integrity ---");
  const projectCount = isolatedDb.prepare("SELECT COUNT(*) as count FROM Project").get().count;
  assert(projectCount > 0, `Isolated database contains ${projectCount} projects`);

  const paymentCount = isolatedDb.prepare("SELECT COUNT(*) as count FROM Payment").get().count;
  assert(paymentCount > 0, `Isolated database contains ${paymentCount} payments`);

  // Verify that dev.db schema tables exist in isolated copy
  const scopeItemCount = isolatedDb.prepare("SELECT COUNT(*) as count FROM ContractScopeItem").get().count;
  assert(scopeItemCount > 0, `Isolated database contains ${scopeItemCount} contract scope items`);

  const mbEntryCount = isolatedDb.prepare("SELECT COUNT(*) as count FROM MeasurementBookEntry").get().count;
  assert(mbEntryCount > 0, `Isolated database contains ${mbEntryCount} measurement book entries`);

  // Close isolated database
  isolatedDb.close();

  console.log(`\n=====================================================================`);
  console.log(`ALL TESTS PASSED: ${passedTests} / ${totalTests} assertions`);
  console.log(`=====================================================================\n`);
}

runTestSuite().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
