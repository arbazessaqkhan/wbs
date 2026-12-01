import { SessionUser } from "@/lib/session";
import { db } from "@/lib/db";

/**
 * Valid Tender stages:
 * DRAFT -> NIT_PUBLISHED -> PRE_BID -> TECHNICAL_BID_OPENED -> TECHNICAL_EVALUATION -> FINANCIAL_BID_OPENED -> FINANCIAL_EVALUATION -> RECOMMENDED_FOR_AWARD -> AWARDED -> CLOSED
 * CANCELLED is allowed from any pre-award stage.
 */
export const ALLOWED_TENDER_STAGES = [
  "DRAFT",
  "NIT_PUBLISHED",
  "PRE_BID",
  "TECHNICAL_BID_OPENED",
  "TECHNICAL_EVALUATION",
  "FINANCIAL_BID_OPENED",
  "FINANCIAL_EVALUATION",
  "RECOMMENDED_FOR_AWARD",
  "AWARDED",
  "CLOSED",
  "CANCELLED",
] as const;

export type TenderStage = typeof ALLOWED_TENDER_STAGES[number];

/**
 * Valid Tender stage transitions table for strict server-side validation.
 */
export const ALLOWED_TENDER_STAGE_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ["NIT_PUBLISHED", "CANCELLED"],
  NIT_PUBLISHED: ["PRE_BID", "TECHNICAL_BID_OPENED", "CANCELLED"],
  PRE_BID: ["TECHNICAL_BID_OPENED", "CANCELLED"],
  TECHNICAL_BID_OPENED: ["TECHNICAL_EVALUATION", "CANCELLED"],
  TECHNICAL_EVALUATION: ["FINANCIAL_BID_OPENED", "CANCELLED"],
  FINANCIAL_BID_OPENED: ["FINANCIAL_EVALUATION", "CANCELLED"],
  FINANCIAL_EVALUATION: ["RECOMMENDED_FOR_AWARD", "CANCELLED"],
  RECOMMENDED_FOR_AWARD: ["AWARDED", "CANCELLED"],
  AWARDED: ["CLOSED"],
  CLOSED: [],
  CANCELLED: [],
};

export function isValidTenderStageTransition(currentStage: string, targetStage: string): boolean {
  if (!currentStage || currentStage === targetStage) return true;
  const allowed = ALLOWED_TENDER_STAGE_TRANSITIONS[currentStage] || [];
  return allowed.includes(targetStage);
}

/**
 * Evaluates whether a user can access a Tender.
 * - ADMIN: Broad access
 * - MANAGEMENT: Broad read access
 * - NODAL_OFFICER: Tenders linked to their assigned Works or created by them
 * - SITE_ENGINEER & FINANCE_OFFICER: Tenders linked to assigned Works/Projects
 * - CONTRACTOR: Only non-confidential tender overview IF they are assigned to a linked package
 */
export async function canUserAccessTender(user: SessionUser, tenderId: string): Promise<boolean> {
  const isAdmin = user.role === "ADMIN" || user.role.toUpperCase().includes("ADMIN");
  if (isAdmin || user.role === "MANAGEMENT") return true;

  if (user.role === "CONTRACTOR") {
    // Must be assigned to a package originating from this tender
    const hasPackage = await db.project.findFirst({
      where: {
        tenderId,
        isArchived: false,
        OR: [
          user.companyId ? { companyId: user.companyId } : {},
          user.companyId ? { consortiumCompanies: { some: { companyId: user.companyId } } } : {},
          { assignedUsers: { some: { userId: user.id } } },
        ].filter(Boolean),
      },
      select: { id: true },
    });
    return Boolean(hasPackage);
  }

  // Internal JKSPDC Staff (NODAL_OFFICER, SITE_ENGINEER, FINANCE_OFFICER)
  const tender = await db.tender.findUnique({
    where: { id: tenderId },
    select: {
      id: true,
      createdById: true,
      workLinks: {
        select: {
          work: {
            select: {
              id: true,
              createdById: true,
              assignments: {
                where: { userId: user.id, isActive: true },
                select: { id: true },
              },
            },
          },
        },
      },
      projects: {
        where: {
          assignedUsers: { some: { userId: user.id } },
        },
        select: { id: true },
      },
    },
  });

  if (!tender) return false;
  if (tender.createdById === user.id) return true;
  if (tender.projects && tender.projects.length > 0) return true;

  const hasWorkAssignment = tender.workLinks.some(
    (wl) => wl.work.createdById === user.id || (wl.work.assignments && wl.work.assignments.length > 0)
  );

  return hasWorkAssignment;
}

/**
 * Evaluates whether user can manage/edit tender records.
 * Only internal officers with ADMIN or NODAL_OFFICER roles.
 */
export function canUserManageTender(user: SessionUser): boolean {
  return user.role === "ADMIN" || user.role === "NODAL_OFFICER";
}

/**
 * Configurable list of system roles permitted to authorize tender awards.
 * NOTE: The formal JKSPDC Delegation of Powers (DoP) schedule (statutory monetary thresholds
 * for Executive Engineer, Superintending Engineer, Chief Engineer, Managing Director, and Board of Directors)
 * remains unconfirmed pending official authority notification.
 * Until confirmed, award finalization is strictly gated by server-side action permission.
 */
export const TENDER_AWARD_PERMITTED_ROLES: readonly string[] = ["ADMIN", "MANAGEMENT"];

/**
 * Statutory / competent authority check for formal award and approvals.
 * Enforces server-side action-specific permission: never trusts user-supplied designation strings.
 */
export function canUserApproveTender(user: SessionUser, approverDesignation?: string): boolean {
  // Enforce explicit server-side action permission; user-supplied designation alone cannot grant authority
  return TENDER_AWARD_PERMITTED_ROLES.includes(user.role);
}

/**
 * Masks and filters tender information for contractors.
 * Contractors CANNOT view:
 * - Confidential documents (internal technical evaluation reports, comparative statements, committee minutes)
 * - Internal bidder lists, technical scores, competitor financial bids, comparative ranks
 * - Committee proceedings and confidential recommendations
 * - Other contractors' packages (Two-Contractor Isolation under same Tender)
 * - Associated works where the contractor has no awarded package
 * - Total aggregate commercial award value of other lots
 * - Internal audit events
 */
export function filterTenderForUser(tender: any, user: SessionUser) {
  const isContractor = user.role === "CONTRACTOR";
  if (!isContractor) return tender;

  // Filter packages: Contractor sees ONLY their own package(s)
  const myPackages = (tender.projects || []).filter((pkg: any) => {
    if (user.companyId && pkg.companyId === user.companyId) return true;
    if (user.companyId && pkg.consortiumCompanies?.some((c: any) => c.companyId === user.companyId)) return true;
    if (pkg.assignedUsers?.some((u: any) => u.userId === user.id)) return true;
    return false;
  });

  const myWorkIds = new Set(myPackages.map((p: any) => p.workId).filter(Boolean));

  // Filter associated works: Contractor sees only works containing their assigned package
  const myWorkLinks = (tender.workLinks || []).filter((wl: any) => myWorkIds.has(wl.workId));

  // Calculate contractor's own awarded value
  const myAwardedTotal = myPackages.reduce((sum: number, p: any) => sum + (p.contractValue || 0), 0);

  return {
    ...tender,
    // Filter confidential documents
    documents: (tender.documents || []).filter((d: any) => !d.isConfidential),
    // Completely hide internal bidder evaluations and rankings from contractors
    bidders: [],
    // Completely hide committee proceedings
    committeeProceedings: [],
    // Completely hide audit trail
    auditEvents: [],
    // Isolated packages: only Contractor's own package(s)
    projects: myPackages,
    // Isolated works: only Works containing Contractor's package(s)
    workLinks: myWorkLinks,
    // Mask total awarded value so other contractors' commercial figures are not leaked
    awardedValue: myAwardedTotal > 0 ? myAwardedTotal : null,
    // Mask counts
    _count: {
      workLinks: myWorkLinks.length,
      projects: myPackages.length,
      corrigenda: tender._count?.corrigenda || 0,
      bidders: 0,
      documents: (tender.documents || []).filter((d: any) => !d.isConfidential).length,
    },
  };
}

/**
 * Helper to emit durable TenderAuditEvent
 */
export async function createTenderAuditEvent(data: {
  tenderId: string;
  eventType: string;
  user: SessionUser;
  summary: string;
  details?: any;
}) {
  try {
    return await db.tenderAuditEvent.create({
      data: {
        tenderId: data.tenderId,
        eventType: data.eventType,
        actorUserId: data.user.id,
        actorNameSnapshot: data.user.name || "User",
        summary: data.summary,
        details: data.details ? JSON.stringify(data.details) : null,
      },
    });
  } catch (err) {
    console.error("Failed to create TenderAuditEvent:", err);
  }
}
