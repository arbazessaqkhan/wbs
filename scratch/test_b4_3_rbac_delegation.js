const {
  assertCanApproveContractDecision,
  calculateRevisedCompletionDate,
  calculatePotentialLd,
  evaluateVariationFinancialImpact,
  evaluateBankGuaranteeStatus,
} = require('../lib/contract-administration');

const {
  canUserAccessPackage,
} = require('../lib/contract-rbac');

let passed = 0;

function assert(condition, msg) {
  if (condition) {
    console.log(`  ✓ PASS: ${msg}`);
    passed++;
  } else {
    throw new Error(`Assertion failed: ${msg}`);
  }
}

console.log("================================================================");
console.log("   TESTING B4.3 RBAC, ISOLATION & DELEGATION SAFEGUARDS         ");
console.log("================================================================\n");

// 1. Contractor package isolation
console.log("Group 1: Contractor Cross-Package Access Isolation");
const contractorUser = {
  id: "contractor-user-01",
  name: "Patel Representative",
  role: "CONTRACTOR",
  companyId: "comp-patel-01",
  email: "patel@patelengineering.com",
};

const assignedProject = {
  id: "pkg-01",
  companyId: "comp-patel-01",
  contractorEmail: "patel@patelengineering.com",
  assignedUsers: [{ userId: "contractor-user-01" }],
};

const unassignedProject = {
  id: "pkg-02",
  companyId: "comp-bhel-02",
  contractorEmail: "bhel@bhel.com",
  assignedUsers: [{ userId: "other-user" }],
};

assert(canUserAccessPackage(contractorUser, assignedProject) === true, "Contractor granted access to assigned package");
assert(canUserAccessPackage(contractorUser, unassignedProject) === false, "Contractor strictly denied access to unassigned package");

// 2. Prohibiting Contractor / Site Engineer from approving contractual decisions
console.log("\nGroup 2: Prohibiting Subordinate / Contractor Approvals");
try {
  assertCanApproveContractDecision(contractorUser, "APPROVE_EOT", { projectId: "pkg-01" });
  assert(false, "Should not allow contractor to approve EOT");
} catch (err) {
  assert(err.message.includes("CONTRACTOR"), "Contractor blocked from approving EOT");
}

const siteEng = { id: "se-01", name: "Site Engineer", role: "SITE_ENGINEER" };
try {
  assertCanApproveContractDecision(siteEng, "APPROVE_LD", { projectId: "pkg-01" });
  assert(false, "Should not allow site engineer to approve LD");
} catch (err) {
  assert(err.message.includes("SITE_ENGINEER"), "Site Engineer blocked from approving LD");
}

// 3. Universal Segregation of Duties
console.log("\nGroup 3: Universal Segregation of Duties (Submitter != Approver)");
const nodalOfficer = { id: "nodal-01", name: "Er. Mehraj", role: "NODAL_OFFICER" };
try {
  assertCanApproveContractDecision(nodalOfficer, "APPROVE_EOT", {
    projectId: "pkg-01",
    createdById: "nodal-01", // personally created/submitted!
  });
  assert(false, "Should not allow creator to approve own request");
} catch (err) {
  assert(err.message.includes("Segregation-of-duties"), "Submitter strictly blocked from approving own contractual request");
}

// 4. Missing Delegation Rejection
console.log("\nGroup 4: Mandatory Server-Side Delegation Enforcement");
try {
  assertCanApproveContractDecision(nodalOfficer, "APPROVE_VARIATION", {
    projectId: "pkg-01",
    createdById: "contractor-01",
  });
  assert(false, "Should not allow approval without delegation");
} catch (err) {
  assert(err.message.includes("No active Delegation"), "Approval without delegation strictly rejected");
}

// 5. Expired Delegation Rejection
console.log("\nGroup 5: Expired Delegation Order Rejection");
const expiredDelegation = {
  delegationOrderRef: "JKSPDC/EXP/2024/01",
  permittedActions: ["APPROVE_VARIATION"],
  maxSanctionLimitRupees: 5000000,
  scope: "ALL",
  validFrom: "2024-01-01",
  validUntil: "2025-01-01", // expired!
};

try {
  assertCanApproveContractDecision(
    { ...nodalOfficer, financialDelegation: expiredDelegation },
    "APPROVE_VARIATION",
    { projectId: "pkg-01", createdById: "contractor-01", financialImpactRupees: 100000 }
  );
  assert(false, "Should not allow approval with expired delegation");
} catch (err) {
  assert(err.message.includes("Temporal violation"), "Expired delegation order rejected with temporal violation");
}

// 6. Ceiling Exceeded Rejection
console.log("\nGroup 6: Financial Sanction Ceiling Enforcement");
const limitedDelegation = {
  delegationOrderRef: "JKSPDC/CE/SANCTION/2026/02",
  permittedActions: ["APPROVE_VARIATION", "APPROVE_LD"],
  maxSanctionLimitRupees: 1000000, // ₹10 lakh ceiling
  scope: "ALL",
  validFrom: "2026-01-01",
  validUntil: "2027-12-31",
};

try {
  assertCanApproveContractDecision(
    { ...nodalOfficer, financialDelegation: limitedDelegation },
    "APPROVE_VARIATION",
    { projectId: "pkg-01", createdById: "contractor-01", financialImpactRupees: 2500000 } // ₹25 lakh!
  );
  assert(false, "Should not allow exceeding delegation ceiling");
} catch (err) {
  assert(err.message.includes("Ceiling exceeded"), "Financial ceiling exceeded (₹25L > ₹10L) correctly rejected");
}

// 7. Successful Authorised Sanction within Limits
console.log("\nGroup 7: Successful Authorised Approval within Valid Delegation");
const approvedDelegation = assertCanApproveContractDecision(
  { ...nodalOfficer, financialDelegation: limitedDelegation },
  "APPROVE_VARIATION",
  { projectId: "pkg-01", createdById: "contractor-01", financialImpactRupees: 750000 } // ₹7.5 lakh <= ₹10 lakh
);
assert(approvedDelegation.delegationOrderRef === "JKSPDC/CE/SANCTION/2026/02", "Sanction permitted within authorized ceiling");

console.log(`\n================================================================`);
console.log(`   ALL ${passed} RBAC & DELEGATION ASSERTIONS PASSED!           `);
console.log(`================================================================\n`);
