export const CAPITAL_WORKS_PHASES = [
  { title: "Conduct of CEC", type: "PRE_AWARD", durationDays: 30, isGatePhase: true },
  { title: "Administrative / Techno-economic approval", type: "APPROVAL", durationDays: 45, isGatePhase: true },
  { title: "Environmental Clearance", type: "CLEARANCE", durationDays: 60, isGatePhase: false },
  { title: "Tender issuance", type: "TENDER", durationDays: 30, isGatePhase: true },
  { title: "Precheck", type: "PRECHECK", durationDays: 15, isGatePhase: false },
  { title: "Award of Contract (LOA)", type: "AWARD", durationDays: 15, isGatePhase: true },
  { title: "WBS submission & baseline lock", type: "BASELINE", durationDays: 15, isGatePhase: true },
  { title: "Design / DPR approval", type: "DESIGN", durationDays: 45, isGatePhase: true },
  { title: "Procurement & Supply", type: "SUPPLY", durationDays: 90, isGatePhase: false },
  { title: "Civil works / Erection", type: "ERECTION", durationDays: 120, isGatePhase: false },
  { title: "SITC (Supply, Installation, Testing & Commissioning)", type: "SITC", durationDays: 60, isGatePhase: true },
  { title: "Trial run", type: "TRIAL_RUN", durationDays: 30, isGatePhase: false },
  { title: "Commissioning", type: "COMMISSIONING", durationDays: 15, isGatePhase: true },
  { title: "Defect Liability Period (DLP)", type: "DLP", durationDays: 365, isGatePhase: false },
  { title: "Final completion & closure", type: "CLOSURE", durationDays: 15, isGatePhase: true },
];

export const OM_WORKS_PHASES = [
  { title: "Tender / Precheck / Award", type: "TENDER_AWARD", durationDays: 30, isGatePhase: true },
  { title: "Execution", type: "EXECUTION", durationDays: 180, isGatePhase: false },
  { title: "Site verification", type: "SITE_VERIFICATION", durationDays: 30, isGatePhase: true },
  { title: "Payment & closure", type: "PAYMENT_CLOSURE", durationDays: 15, isGatePhase: true },
];

export function getDefaultPhasesForWorkType(workType?: string) {
  return workType === "OM_WORKS" ? OM_WORKS_PHASES : CAPITAL_WORKS_PHASES;
}
