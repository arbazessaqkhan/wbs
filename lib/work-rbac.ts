import { NextRequest } from "next/server";
import { SessionUser } from "@/lib/session";
import { db } from "@/lib/db";

/**
 * Valid Work status transition table as defined in Blueprint v1.1:
 * DRAFT -> PROPOSED, CANCELLED
 * PROPOSED -> UNDER_REVIEW, DRAFT, CANCELLED
 * UNDER_REVIEW -> APPROVED, PROPOSED, CANCELLED
 * APPROVED -> ACTIVE, ON_HOLD, CANCELLED
 * ACTIVE -> ON_HOLD, COMPLETED, CANCELLED
 * ON_HOLD -> ACTIVE, COMPLETED, CANCELLED
 * COMPLETED -> CLOSED
 * CLOSED -> none
 * CANCELLED -> none
 */
export const ALLOWED_WORK_STATUS_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ["PROPOSED", "CANCELLED"],
  PROPOSED: ["UNDER_REVIEW", "DRAFT", "CANCELLED"],
  UNDER_REVIEW: ["APPROVED", "PROPOSED", "CANCELLED"],
  APPROVED: ["ACTIVE", "ON_HOLD", "CANCELLED"],
  ACTIVE: ["ON_HOLD", "COMPLETED", "CANCELLED"],
  ON_HOLD: ["ACTIVE", "COMPLETED", "CANCELLED"],
  COMPLETED: ["CLOSED"],
  CLOSED: [],
  CANCELLED: [],
};

export function isValidWorkStatusTransition(currentStatus: string, targetStatus: string): boolean {
  const allowed = ALLOWED_WORK_STATUS_TRANSITIONS[currentStatus] || [];
  return allowed.includes(targetStatus);
}

/**
 * Evaluates whether a user can access a Work based on Blueprint v1.1 visibility rules:
 * - ADMIN: Broad access
 * - MANAGEMENT: Read-only cross-work access
 * - NODAL_OFFICER: Works explicitly assigned to the officer, or Works created by them
 * - SITE_ENGINEER & FINANCE_OFFICER: Works where they have an active WorkAssignment or ProjectUser assignment on linked packages
 * - CONTRACTOR: Limited access ONLY if assigned to a package linked to this Work
 */
export async function canUserAccessWork(user: SessionUser, workId: string): Promise<boolean> {
  const isAdmin = user.role === "ADMIN" || user.role.toUpperCase().includes("ADMIN");
  if (isAdmin) return true;

  if (user.role === "MANAGEMENT") return true;

  if (user.role === "CONTRACTOR") {
    // Contractor must have a package under this work belonging to their company or assigned user
    const hasContractorPackage = await db.project.findFirst({
      where: {
        workId,
        isArchived: false,
        OR: [
          user.companyId ? { companyId: user.companyId } : {},
          user.companyId ? { consortiumCompanies: { some: { companyId: user.companyId } } } : {},
          { assignedUsers: { some: { userId: user.id } } },
        ].filter(Boolean),
      },
      select: { id: true },
    });
    return Boolean(hasContractorPackage);
  }

  // Internal Employees (NODAL_OFFICER, SITE_ENGINEER, FINANCE_OFFICER, etc.)
  const work = await db.work.findUnique({
    where: { id: workId },
    select: {
      id: true,
      createdById: true,
      assignments: {
        where: { userId: user.id, isActive: true },
        select: { id: true },
      },
      projects: {
        where: {
          assignedUsers: { some: { userId: user.id } },
        },
        select: { id: true },
      },
    },
  });

  if (!work) return false;

  if (work.createdById === user.id) return true;
  if (work.assignments && work.assignments.length > 0) return true;
  if (work.projects && work.projects.length > 0) return true;

  return false;
}

/**
 * Builds Prisma `where` clause for listing works according to user role and assignments.
 */
export function getWorkVisibilityFilter(user: SessionUser) {
  const isAdmin = user.role === "ADMIN" || user.role.toUpperCase().includes("ADMIN");
  if (isAdmin || user.role === "MANAGEMENT") {
    return {};
  }

  if (user.role === "CONTRACTOR") {
    return {
      projects: {
        some: {
          isArchived: false,
          OR: [
            user.companyId ? { companyId: user.companyId } : {},
            user.companyId ? { consortiumCompanies: { some: { companyId: user.companyId } } } : {},
            { assignedUsers: { some: { userId: user.id } } },
          ].filter(Boolean),
        },
      },
    };
  }

  // Internal JKSPDC employees (NODAL_OFFICER, SITE_ENGINEER, FINANCE_OFFICER)
  return {
    OR: [
      { createdById: user.id },
      { assignments: { some: { userId: user.id, isActive: true } } },
      { projects: { some: { assignedUsers: { some: { userId: user.id } } } } },
    ],
  };
}

/**
 * Filter linked packages under a work so that Contractor X cannot see Contractor Y's packages
 */
export function filterPackagesForUser(packages: any[], user: SessionUser) {
  const isAdminOrMgmt = user.role === "ADMIN" || user.role === "MANAGEMENT" || user.role.toUpperCase().includes("ADMIN");
  if (isAdminOrMgmt) return packages;

  if (user.role === "CONTRACTOR") {
    return packages.filter((pkg) => {
      if (user.companyId && pkg.companyId === user.companyId) return true;
      if (user.companyId && pkg.consortiumCompanies?.some((c: any) => c.companyId === user.companyId)) return true;
      if (pkg.assignedUsers?.some((u: any) => u.userId === user.id)) return true;
      return false;
    });
  }

  return packages;
}

/**
 * Helper to record durable append-only Work audit event
 */
export async function createWorkAuditEvent(params: {
  workId: string;
  eventType: string;
  actorUserId?: string | null;
  actorNameSnapshot: string;
  relatedRecordType?: string;
  relatedRecordId?: string;
  previousStatus?: string;
  newStatus?: string;
  summary?: string;
  details?: string;
  reason?: string;
}) {
  try {
    return await db.workAuditEvent.create({
      data: {
        workId: params.workId,
        eventType: params.eventType,
        actorUserId: params.actorUserId || null,
        actorNameSnapshot: params.actorNameSnapshot,
        relatedRecordType: params.relatedRecordType,
        relatedRecordId: params.relatedRecordId,
        previousStatus: params.previousStatus,
        newStatus: params.newStatus,
        summary: params.summary,
        details: params.details,
        reason: params.reason,
      },
    });
  } catch (err) {
    console.error("Failed to create work audit event:", err);
    return null;
  }
}

