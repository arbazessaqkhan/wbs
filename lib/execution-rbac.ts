import { SessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";

export const SUBMISSION_CHANNELS = [
  "PORTAL",
  "PHYSICAL_COPY",
  "EMAIL",
  "OFFICIAL_LETTER",
  "JOINT_MEASUREMENT",
] as const;

export type SubmissionChannel = typeof SUBMISSION_CHANNELS[number];

export const INSPECTION_TYPES = [
  "ROUTINE_QUALITY",
  "PRE_CONCRETING",
  "MATERIAL_INSPECTION",
  "SAFETY",
  "STAGE_CLEARANCE",
  "FINAL_INSPECTION",
] as const;

export const COMPLIANCE_RESULTS = [
  "COMPLIANT",
  "NON_COMPLIANT",
  "CONDITIONAL_PASS",
] as const;

export const TECHNICAL_RECORD_TYPES = [
  "MATERIAL_RECEIPT",
  "FAT",
  "SAT",
  "IT_CONFIGURATION",
  "COMMISSIONING",
] as const;

/**
 * Access check for viewing execution monitoring records.
 * Follows strict contractor package isolation.
 */
export function canUserAccessExecution(
  user: SessionUser,
  project: {
    id: string;
    companyId?: string | null;
    contractorEmail?: string | null;
    assignedUsers?: Array<{ userId: string; role?: string }>;
    consortiumCompanies?: Array<{ companyId: string }>;
  }
): boolean {
  return canUserAccessPackage(user, project);
}

/**
 * Checks whether user can submit execution progress or joint measurement.
 * Staff (Admin, Nodal, Site Engineer) can submit on behalf of physical/email channels.
 * Contractor can submit only for their assigned package via portal or physical upload.
 */
export function canUserSubmitExecutionProgress(
  user: SessionUser,
  project: {
    id: string;
    companyId?: string | null;
    contractorEmail?: string | null;
    assignedUsers?: Array<{ userId: string; role?: string }>;
    consortiumCompanies?: Array<{ companyId: string }>;
  }
): boolean {
  if (user.role === "ADMIN" || user.role === "MANAGEMENT") return true;
  if (["NODAL_OFFICER", "SITE_ENGINEER"].includes(user.role)) return true;

  if (user.role === "CONTRACTOR") {
    return canUserAccessPackage(user, project);
  }

  return false;
}

/**
 * Checks whether user has authority to verify/approve execution progress or MB.
 * Strict JKSPDC internal officer authority: CONTRACTORS CAN NEVER VERIFY THEIR OWN RECORDS!
 */
export function canUserVerifyExecution(
  user: SessionUser,
  project?: {
    assignedUsers?: Array<{ userId: string; role?: string }>;
  }
): boolean {
  if (user.role === "ADMIN" || user.role === "MANAGEMENT") return true;
  if (user.role === "NODAL_OFFICER") return true;

  if (user.role === "SITE_ENGINEER") {
    if (!project?.assignedUsers || project.assignedUsers.length === 0) return true;
    return project.assignedUsers.some((u) => u.userId === user.id);
  }

  return false;
}

/**
 * Checks whether user can create or modify official Measurement Book (MB) entries.
 * Only internal technical staff (Site Engineers, Nodal Officers, Admin).
 */
export function canUserRecordMeasurement(
  user: SessionUser,
  project?: {
    assignedUsers?: Array<{ userId: string; role?: string }>;
  }
): boolean {
  if (user.role === "ADMIN" || user.role === "MANAGEMENT") return true;
  if (["SITE_ENGINEER", "NODAL_OFFICER"].includes(user.role)) return true;
  return false;
}

/**
 * Checks whether user can record site inspections or issue NCRs.
 * Only internal technical staff (Site Engineers, Nodal Officers, Admin).
 */
export function canUserInspect(
  user: SessionUser,
  project?: {
    assignedUsers?: Array<{ userId: string; role?: string }>;
  }
): boolean {
  if (user.role === "ADMIN" || user.role === "MANAGEMENT") return true;
  if (["SITE_ENGINEER", "NODAL_OFFICER"].includes(user.role)) return true;
  return false;
}

/**
 * Checks whether user can record technical equipment, FAT/SAT, and IT configurations.
 * Staff can record; assigned contractors can submit material receipt / testing evidence.
 */
export function canUserManageTechnicalEquipment(
  user: SessionUser,
  project: {
    id: string;
    companyId?: string | null;
    contractorEmail?: string | null;
    assignedUsers?: Array<{ userId: string; role?: string }>;
    consortiumCompanies?: Array<{ companyId: string }>;
  }
): boolean {
  if (user.role === "ADMIN" || user.role === "MANAGEMENT") return true;
  if (["SITE_ENGINEER", "NODAL_OFFICER"].includes(user.role)) return true;
  if (user.role === "CONTRACTOR") return canUserAccessPackage(user, project);
  return false;
}

