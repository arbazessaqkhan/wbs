/**
 * JKSPDC Delivery C: Completion & Post-Completion Access Control
 */

import { SessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";

export { canUserAccessPackage };

/**
 * Checks whether an authenticated user can submit completion artifacts,
 * defect reports, or service visit reports.
 */
export function canUserSubmitCompletionRecord(
  user: SessionUser,
  project: {
    id: string;
    companyId?: string | null;
    contractorEmail?: string | null;
    assignedUsers?: Array<{ userId: string; role?: string }>;
    consortiumCompanies?: Array<{ companyId: string }>;
  }
): boolean {
  if (!canUserAccessPackage(user, project)) return false;

  // Contractors can submit requests, trial results, defect rectifications, and visit reports for their own package
  if (user.role === "CONTRACTOR") return true;

  // Internal officers can also record completion data
  if (["NODAL_OFFICER", "SITE_ENGINEER", "ADMIN", "MANAGEMENT"].includes(user.role)) {
    return true;
  }

  return false;
}

/**
 * Checks whether an authenticated user can review or recommend completion records.
 * Contractors are strictly barred.
 */
export function canUserReviewCompletion(
  user: SessionUser,
  project: {
    assignedUsers?: Array<{ userId: string; role?: string }>;
  }
): boolean {
  if (user.role === "CONTRACTOR") return false;

  if (user.role === "ADMIN" || user.role === "MANAGEMENT") return true;

  if (user.role === "NODAL_OFFICER" || user.role === "SITE_ENGINEER" || user.role === "FINANCE_OFFICER") {
    if (!project?.assignedUsers || project.assignedUsers.length === 0) return true;
    return project.assignedUsers.some((u) => u.userId === user.id);
  }

  return false;
}

/**
 * Formal decision authority check.
 * Strictly bars Contractors and Site Engineers.
 * Approvals require explicit delegation.
 */
export function canUserApproveCompletionDecision(
  user: SessionUser
): boolean {
  if (user.role === "CONTRACTOR" || user.role === "SITE_ENGINEER") return false;
  return ["NODAL_OFFICER", "ADMIN", "MANAGEMENT"].includes(user.role);
}

