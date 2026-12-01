import { SessionUser } from "@/lib/session";

/**
 * Checks whether a user has permission to view a specific package/project.
 * Admin and Management have global access.
 * Nodal Officers, Site Engineers, Finance Officers can view if assigned or global.
 * Contractors can strictly view ONLY packages they are assigned to.
 */
export function canUserAccessPackage(user: SessionUser, project: {
  id: string;
  companyId?: string | null;
  contractorEmail?: string | null;
  assignedUsers?: Array<{ userId: string; role?: string }>;
  consortiumCompanies?: Array<{ companyId: string }>;
}): boolean {
  if (user.role === "ADMIN" || user.role === "MANAGEMENT") return true;

  // JKSPDC internal officers
  if (["NODAL_OFFICER", "SITE_ENGINEER", "FINANCE_OFFICER"].includes(user.role)) {
    // If project has specific assigned users, check if this user is assigned
    const assignedUserIds = project.assignedUsers?.map((u) => u.userId) || [];
    if (assignedUserIds.length === 0) return true; // Unassigned internal package accessible to internal team
    return assignedUserIds.includes(user.id);
  }

  // Contractor isolation
  if (user.role === "CONTRACTOR") {
    // Check company ID match
    if (user.companyId && project.companyId && user.companyId === project.companyId) {
      return true;
    }
    // Check consortium companies
    if (user.companyId && project.consortiumCompanies?.some((cc) => cc.companyId === user.companyId)) {
      return true;
    }
    // Check direct user assignment
    if (project.assignedUsers?.some((u) => u.userId === user.id)) {
      return true;
    }
    // Check email match
    if (project.contractorEmail && user.email && project.contractorEmail.toLowerCase() === user.email.toLowerCase()) {
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Checks whether a user can modify contract terms, scope, or payment schedule.
 * Contractors are strictly forbidden from modifying contract terms, awarded values, or BOQ items.
 */
export function canUserManageContract(user: SessionUser, project?: {
  assignedUsers?: Array<{ userId: string; role?: string }>;
}): boolean {
  if (user.role === "ADMIN" || user.role === "MANAGEMENT") return true;

  if (user.role === "NODAL_OFFICER") {
    if (!project?.assignedUsers || project.assignedUsers.length === 0) return true;
    return project.assignedUsers.some((u) => u.userId === user.id);
  }

  return false;
}

/**
 * Supported Contract Categories for Delivery B2
 */
export const CONTRACT_CATEGORIES = [
  "CIVIL",
  "E_AND_M",
  "ELECTRICAL",
  "HYDRO_MECHANICAL",
  "SITC",
  "CONSULTANCY",
  "IT_SYSTEMS",
  "AMC",
  "SUPPLY",
  "OTHER",
] as const;

/**
 * Supported Scope Item Types
 */
export const SCOPE_ITEM_TYPES = [
  "BOQ_ITEM",
  "EQUIPMENT_SUPPLY",
  "SERVICE_DELIVERABLE",
] as const;

/**
 * Supported Commencement Bases
 */
export const COMMENCEMENT_BASES = [
  "LOA_DATE",
  "AGREEMENT_DATE",
  "SITE_HANDOVER",
  "SPECIAL_TRIGGER",
  "OTHER",
] as const;

/**
 * Supported Calculation Bases for Payment Terms
 */
export const PAYMENT_CALCULATION_BASES = [
  "PERCENTAGE_OF_CONTRACT_VALUE",
  "PERCENTAGE_OF_SUPPLY_VALUE",
  "MILESTONE_FIXED",
  "BOQ_RUNNING",
  "OTHER",
] as const;

