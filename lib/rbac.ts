/**
 * Central Role-Based Access Control (RBAC) for JKSPDC Tracking System.
 * Single source of truth for all role permissions, module-wise operations,
 * and access control across API routes and UI components.
 */

export const ROLES = {
  ADMIN: "ADMIN",
  SITE_ENGINEER: "SITE_ENGINEER",
  NODAL_OFFICER: "NODAL_OFFICER",
  FINANCE_OFFICER: "FINANCE_OFFICER",
  CONTRACTOR: "CONTRACTOR",
  MANAGEMENT: "MANAGEMENT",
} as const;

export type Role = keyof typeof ROLES;

export const MODULES = [
  { id: "PROJECTS", label: "Projects Registry", description: "Projects creation, overview, and lifecycle tracking" },
  { id: "WBS_PHASES", label: "WBS & Phases", description: "Phase planning, milestones, scheduling, and baseline locks" },
  { id: "PAYMENTS", label: "Payments & Financials", description: "RA bill submissions, milestone disbursements, and ledger" },
  { id: "DOCUMENTS", label: "Documents & Drawings", description: "LOA docs, design submissions, approvals, and drawing revisions" },
  { id: "SITE_INSPECTION", label: "Site Inspection & Verification", description: "Field milestone inspections, measurements, and physical verification" },
  { id: "DELAY_ANALYTICS", label: "Delay Analytics & LD", description: "Schedule variance, delay attribution, and liquidated damages" },
  { id: "COMMUNICATIONS", label: "Communications & Chat", description: "Official notices, project messaging, and contractor communication" },
  { id: "COMPANIES", label: "Company Management", description: "External contractor firms, registration records, and assignments" },
  { id: "EMPLOYEES", label: "Employee Management", description: "Internal JKSPDC engineers, designations, and project teams" },
  { id: "ROLES", label: "Role & Permission Management", description: "Custom roles, module permission matrix, and access governance" },
  { id: "USERS", label: "User Management", description: "User credentials, access activation, and role assignments" },
  { id: "ARCHIVE", label: "Archive & Recovery Vault", description: "Centralized record lifecycle, soft-deletion, restoration, and permanent cleanup" },
] as const;

export type SystemModule = typeof MODULES[number]["id"];
export type Operation = "canView" | "canAdd" | "canEdit" | "canDelete";

export interface ModulePermission {
  canView: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

/**
 * Predefined module-wise permissions matrix for all default roles.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, Record<SystemModule, ModulePermission>> = {
  ADMIN: {
    PROJECTS: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    WBS_PHASES: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    PAYMENTS: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    DOCUMENTS: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    SITE_INSPECTION: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    DELAY_ANALYTICS: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    COMMUNICATIONS: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    COMPANIES: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    EMPLOYEES: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    ROLES: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    USERS: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    ARCHIVE: { canView: true, canAdd: true, canEdit: true, canDelete: true },
  },
  SITE_ENGINEER: {
    PROJECTS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    WBS_PHASES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    PAYMENTS: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    DOCUMENTS: { canView: true, canAdd: true, canEdit: false, canDelete: false },
    SITE_INSPECTION: { canView: true, canAdd: true, canEdit: true, canDelete: false },
    DELAY_ANALYTICS: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    COMMUNICATIONS: { canView: true, canAdd: true, canEdit: false, canDelete: false },
    COMPANIES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    EMPLOYEES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    ROLES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    USERS: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    ARCHIVE: { canView: false, canAdd: false, canEdit: false, canDelete: false },
  },
  NODAL_OFFICER: {
    PROJECTS: { canView: true, canAdd: true, canEdit: true, canDelete: false },
    WBS_PHASES: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    PAYMENTS: { canView: true, canAdd: true, canEdit: true, canDelete: false },
    DOCUMENTS: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    SITE_INSPECTION: { canView: true, canAdd: true, canEdit: true, canDelete: false },
    DELAY_ANALYTICS: { canView: true, canAdd: true, canEdit: true, canDelete: false },
    COMMUNICATIONS: { canView: true, canAdd: true, canEdit: true, canDelete: false },
    COMPANIES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    EMPLOYEES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    ROLES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    USERS: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    ARCHIVE: { canView: true, canAdd: false, canEdit: true, canDelete: false },
  },
  FINANCE_OFFICER: {
    PROJECTS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    WBS_PHASES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    PAYMENTS: { canView: true, canAdd: true, canEdit: true, canDelete: true },
    DOCUMENTS: { canView: true, canAdd: true, canEdit: false, canDelete: false },
    SITE_INSPECTION: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    DELAY_ANALYTICS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    COMMUNICATIONS: { canView: true, canAdd: true, canEdit: false, canDelete: false },
    COMPANIES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    EMPLOYEES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    ROLES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    USERS: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    ARCHIVE: { canView: false, canAdd: false, canEdit: false, canDelete: false },
  },
  CONTRACTOR: {
    PROJECTS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    WBS_PHASES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    PAYMENTS: { canView: true, canAdd: true, canEdit: false, canDelete: false },
    DOCUMENTS: { canView: true, canAdd: true, canEdit: false, canDelete: false },
    SITE_INSPECTION: { canView: true, canAdd: true, canEdit: false, canDelete: false },
    DELAY_ANALYTICS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    COMMUNICATIONS: { canView: true, canAdd: true, canEdit: false, canDelete: false },
    COMPANIES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    EMPLOYEES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    ROLES: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    USERS: { canView: false, canAdd: false, canEdit: false, canDelete: false },
    ARCHIVE: { canView: false, canAdd: false, canEdit: false, canDelete: false },
  },
  MANAGEMENT: {
    PROJECTS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    WBS_PHASES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    PAYMENTS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    DOCUMENTS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    SITE_INSPECTION: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    DELAY_ANALYTICS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    COMMUNICATIONS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    COMPANIES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    EMPLOYEES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    ROLES: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    USERS: { canView: true, canAdd: false, canEdit: false, canDelete: false },
    ARCHIVE: { canView: true, canAdd: false, canEdit: false, canDelete: false },
  },
};

/**
 * Check module-wise operation permission.
 * Handles Admin override and fallback to defaults or custom role permissions.
 */
export function hasModulePermission(
  role: string | undefined | null,
  module: SystemModule,
  operation: Operation,
  customRolePermissions?: Record<string, ModulePermission> | null
): boolean {
  if (!role) return false;
  if (role === "ADMIN") return true;

  if (customRolePermissions && customRolePermissions[module]) {
    return Boolean(customRolePermissions[module][operation]);
  }

  const rolePerms = DEFAULT_ROLE_PERMISSIONS[role];
  if (!rolePerms || !rolePerms[module]) return false;
  return Boolean(rolePerms[module][operation]);
}

/**
 * Legacy permission definitions mapped for backward-compatibility.
 */
export const CAN: Record<string, string[]> = {
  createProject:    ["ADMIN", "NODAL_OFFICER"],
  editProject:      ["ADMIN", "NODAL_OFFICER"],
  archiveProject:   ["ADMIN"],
  restoreProject:   ["ADMIN"],
  deleteProject:    ["ADMIN"],

  proposeWbs:       ["CONTRACTOR"],
  lockBaseline:     ["NODAL_OFFICER", "ADMIN"],
  unlockBaseline:   ["NODAL_OFFICER", "ADMIN"],

  createPhase:      ["NODAL_OFFICER", "ADMIN"],
  updatePhase:      ["NODAL_OFFICER", "ADMIN"],
  updateProgress:   ["NODAL_OFFICER", "CONTRACTOR", "ADMIN"],
  approveGatePhase: ["NODAL_OFFICER", "ADMIN"],

  uploadDocument:   ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"],
  approveDocument:  ["NODAL_OFFICER", "ADMIN"],
  lockDocument:     ["NODAL_OFFICER", "ADMIN"],
  deleteDocument:   ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"],

  createMilestone:         ["NODAL_OFFICER", "ADMIN"],
  updateMilestoneProgress: ["NODAL_OFFICER", "CONTRACTOR", "ADMIN"],
  verifySite:              ["SITE_ENGINEER"],
  approveMilestone:        ["NODAL_OFFICER", "ADMIN"],

  createPayment:    ["NODAL_OFFICER", "ADMIN"],
  releasePayment:   ["FINANCE_OFFICER", "ADMIN"],

  attributeDelay:   ["NODAL_OFFICER", "ADMIN"],

  manageUsers:      ["ADMIN"],
  createUser:       ["ADMIN"],
  editUser:         ["ADMIN"],
  archiveUser:      ["ADMIN"],
  deleteUser:       ["ADMIN"],

  archiveCompany:   ["ADMIN"],
  restoreCompany:   ["ADMIN"],
  deleteCompany:    ["ADMIN"],

  archiveEmployee:  ["ADMIN", "NODAL_OFFICER"],
  restoreEmployee:  ["ADMIN", "NODAL_OFFICER"],
  deleteEmployee:   ["ADMIN"],

  viewArchive:      ["ADMIN", "MANAGEMENT", "NODAL_OFFICER"],
  restoreArchive:   ["ADMIN", "NODAL_OFFICER"],
  permanentDelete:  ["ADMIN"],

  readProjects:     ["ADMIN", "NODAL_OFFICER", "CONTRACTOR", "SITE_ENGINEER", "FINANCE_OFFICER", "MANAGEMENT"],
  readAnalytics:    ["ADMIN", "NODAL_OFFICER", "MANAGEMENT"],
  readPayments:     ["ADMIN", "NODAL_OFFICER", "FINANCE_OFFICER", "MANAGEMENT"],
};

export function can(role: string | undefined | null, action: string): boolean {
  if (!role) return false;
  if (role === "ADMIN" || role.toUpperCase().includes("ADMIN")) return true;
  if ((CAN[action] || []).includes(role)) return true;

  // For custom roles created by user: allow operational actions while restricting destructive admin actions
  const isDefaultSystemRole = Object.keys(ROLES).includes(role);
  if (!isDefaultSystemRole) {
    const adminOnlyActions = [
      "manageUsers",
      "createUser",
      "editUser",
      "archiveUser",
      "deleteUser",
      "archiveCompany",
      "restoreCompany",
      "deleteCompany",
      "deleteEmployee",
      "permanentDelete",
    ];
    if (adminOnlyActions.includes(action)) return false;
    return true;
  }

  return false;
}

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
