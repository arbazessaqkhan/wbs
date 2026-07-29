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
  // Project lifecycle
  createProject:    ["ADMIN", "NODAL_OFFICER"],
  editProject:      ["ADMIN", "NODAL_OFFICER"],
  deleteProject:    ["ADMIN"],

  // Baseline & Schedule
  proposeWbs:       ["CONTRACTOR"],
  lockBaseline:     ["NODAL_OFFICER"],

  // Phase management
  createPhase:      ["NODAL_OFFICER", "ADMIN"],
  updatePhase:      ["NODAL_OFFICER", "CONTRACTOR"],  // Nodal approves, Contractor updates progress
  approveGatePhase: ["NODAL_OFFICER"],

  // Documents
  uploadDocument:   ["CONTRACTOR"],
  approveDocument:  ["NODAL_OFFICER"],

  // Milestones
  createMilestone:  ["NODAL_OFFICER"],
  verifySite:       ["SITE_ENGINEER"],
  approveMilestone: ["NODAL_OFFICER"],

  // Payments
  createPayment:    ["NODAL_OFFICER"],
  releasePayment:   ["FINANCE_OFFICER"],

  // Delay & LD
  attributeDelay:   ["NODAL_OFFICER"],

  // User management
  manageUsers:      ["ADMIN"],

  // Read-only (all roles can read)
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
 * Used by the sidebar.
 */
export const NAV_ITEMS = [
  {
    name: "Dashboard",
    href: "/dashboard",
    roles: ["ALL"],
  },
  {
    name: "Projects",
    href: "/projects",
    roles: ["ALL"],
  },
  {
    name: "Milestones",
    href: "/milestones",
    roles: ["NODAL_OFFICER", "SITE_ENGINEER", "CONTRACTOR", "ADMIN"],
  },
  {
    name: "Payments & Financials",
    href: "/payments",
    roles: ["FINANCE_OFFICER", "NODAL_OFFICER", "MANAGEMENT", "ADMIN"],
  },
  {
    name: "Documents",
    href: "/documents",
    roles: ["ALL"],
  },
  {
    name: "Communications",
    href: "/communications",
    roles: ["ALL"],
  },
  {
    name: "Historical Analytics",
    href: "/analytics",
    roles: ["MANAGEMENT", "NODAL_OFFICER", "ADMIN"],
  },
  {
    name: "User & Master Mgmt",
    href: "/admin",
    roles: ["ADMIN"],
  },
] as const;
