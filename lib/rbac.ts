/**
 * Central Role-Based Access Control (RBAC) for JKSPDC Tracking System.
 * Single source of truth for all role permissions.
 * Used by both API routes (server) and UI components (client).
 */

export const ROLES = {
  ADMIN: "ADMIN",
  NODAL_OFFICER: "NODAL_OFFICER",
  CONTRACTOR: "CONTRACTOR",
  SITE_ENGINEER: "SITE_ENGINEER",
  FINANCE_OFFICER: "FINANCE_OFFICER",
  MANAGEMENT: "MANAGEMENT",
} as const;

export type Role = keyof typeof ROLES;

/**
 * Permission definitions.
 * Each key maps to the list of roles that are allowed to perform that action.
 */
export const CAN: Record<string, string[]> = {
  // Project lifecycle & CRUD
  createProject:    ["ADMIN", "NODAL_OFFICER"],
  editProject:      ["ADMIN", "NODAL_OFFICER"],
  archiveProject:   ["ADMIN"],
  restoreProject:   ["ADMIN"],
  deleteProject:    ["ADMIN"],  // Hard delete from archive

  // Baseline & Schedule
  proposeWbs:       ["CONTRACTOR"],
  lockBaseline:     ["NODAL_OFFICER", "ADMIN"],
  unlockBaseline:   ["NODAL_OFFICER", "ADMIN"],

  // Phase & Execution Progress
  createPhase:      ["NODAL_OFFICER", "ADMIN"],
  updatePhase:      ["NODAL_OFFICER", "CONTRACTOR", "ADMIN"],
  updateProgress:   ["NODAL_OFFICER", "CONTRACTOR", "ADMIN"],
  approveGatePhase: ["NODAL_OFFICER", "ADMIN"],

  // Documents
  uploadDocument:   ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"],
  approveDocument:  ["NODAL_OFFICER", "ADMIN"],
  lockDocument:     ["NODAL_OFFICER", "ADMIN"],
  deleteDocument:   ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"],

  // Milestones & Sub-stage Execution
  createMilestone:         ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"],
  updateMilestoneProgress: ["NODAL_OFFICER", "CONTRACTOR", "ADMIN"],
  verifySite:              ["SITE_ENGINEER"],
  approveMilestone:        ["NODAL_OFFICER", "ADMIN"],

  // Payments
  createPayment:    ["NODAL_OFFICER", "ADMIN"],
  releasePayment:   ["FINANCE_OFFICER", "ADMIN"],

  // Delay & LD / EOT (Strictly Nodal Officer & Admin ONLY - Contractor CANNOT impose LD/EOT to himself)
  attributeDelay:   ["NODAL_OFFICER", "ADMIN"],

  // User management CRUD
  manageUsers:      ["ADMIN"],
  createUser:       ["ADMIN"],
  editUser:         ["ADMIN"],
  archiveUser:      ["ADMIN"],
  deleteUser:       ["ADMIN"],

  // Read permissions
  readProjects:     ["ADMIN", "NODAL_OFFICER", "CONTRACTOR", "SITE_ENGINEER", "FINANCE_OFFICER", "MANAGEMENT"],
  readAnalytics:    ["ADMIN", "NODAL_OFFICER", "MANAGEMENT"],
  readPayments:     ["ADMIN", "NODAL_OFFICER", "FINANCE_OFFICER", "MANAGEMENT"],
};

/**
 * Check if a role has permission for a given action.
 */
export function can(role: string | undefined | null, action: string): boolean {
  if (!role) return false;
  return (CAN[action] || []).includes(role);
}

/**
 * Navigation menu items with role visibility.
 */
export const NAV_ITEMS = [
  { name: "Dashboard", href: "/dashboard", roles: ["ALL"] },
  { name: "Projects", href: "/projects", roles: ["ALL"] },
  { name: "Milestones", href: "/milestones", roles: ["NODAL_OFFICER", "SITE_ENGINEER", "CONTRACTOR", "ADMIN"] },
  { name: "Payments & Financials", href: "/payments", roles: ["FINANCE_OFFICER", "NODAL_OFFICER", "MANAGEMENT", "ADMIN"] },
  { name: "Documents", href: "/documents", roles: ["ALL"] },
  { name: "Communications", href: "/communications", roles: ["ALL"] },
  { name: "Historical Analytics", href: "/analytics", roles: ["MANAGEMENT", "NODAL_OFFICER", "ADMIN"] },
  { name: "Administration", href: "/admin", roles: ["ADMIN"] },
] as const;
