import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { can } from "@/lib/rbac";
import { ArchivedItemDTO, ArchiveEntityType } from "@/types";

export const dynamic = "force-dynamic";

/**
 * GET /api/archive
 * Unified endpoint returning archived entities across the JKSPDC system:
 * - Projects
 * - JKSPDC Internal Employees
 * - Contractor Companies / Firms
 * - External Contractor Users
 *
 * Query Params:
 * - type: "ALL" | "PROJECT" | "EMPLOYEE" | "COMPANY" | "USER"
 * - search: text query matching title, code, email, or identifiers
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    if (!can(user.role, "viewArchive")) {
      return NextResponse.json(
        { error: `Access denied. Role '${user.role}' cannot view the Archive & Recovery Vault.` },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const filterType = (searchParams.get("type") || "ALL").toUpperCase();
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const items: ArchivedItemDTO[] = [];

    // 1. ARCHIVED PROJECTS
    if (filterType === "ALL" || filterType === "PROJECT") {
      const projects = await db.project.findMany({
        where: {
          isArchived: true,
          ...(search && {
            OR: [
              { title: { contains: search } },
              { code: { contains: search } },
              { loaNumber: { contains: search } },
              { contractorName: { contains: search } },
            ],
          }),
        },
        include: {
          company: { select: { id: true, name: true, code: true } },
          _count: {
            select: {
              phases: true,
              documents: true,
              payments: true,
              assignedUsers: true,
            },
          },
          payments: {
            where: { status: "RELEASED" },
            select: { id: true },
          },
        },
        orderBy: { updatedAt: "desc" },
      });

      for (const p of projects) {
        const releasedCount = p.payments.length;
        const isDeletable = releasedCount === 0;
        const blockReason = !isDeletable
          ? `Cannot permanently delete: ${releasedCount} disbursed payment voucher(s) on record. Preserved for statutory audit.`
          : undefined;

        items.push({
          id: p.id,
          entityType: "PROJECT",
          title: p.title,
          subtitle: p.contractorName ? `Contractor: ${p.contractorName}` : "Unassigned Contractor",
          identifier: p.code,
          originalStatus: p.status,
          departmentOrRole: p.workType || "Capital Works",
          archivedAt: p.archivedAt ? p.archivedAt.toISOString() : p.updatedAt.toISOString(),
          createdAt: p.createdAt.toISOString(),
          metadata: {
            contractValue: p.contractValue,
            loaNumber: p.loaNumber,
            phasesCount: p._count.phases,
            companyName: p.company?.name,
          },
          dependencySummary: {
            projectsCount: 0,
            usersCount: p._count.assignedUsers,
            documentsCount: p._count.documents,
            paymentsCount: p._count.payments,
            communicationsCount: 0,
            isDeletable,
            blockReason,
          },
        });
      }
    }

    // 2. ARCHIVED JKSPDC EMPLOYEES
    if (filterType === "ALL" || filterType === "EMPLOYEE") {
      const employees = await db.user.findMany({
        where: {
          isArchived: true,
          userType: "INTERNAL_EMPLOYEE",
          ...(search && {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
              { employeeId: { contains: search } },
              { designation: { contains: search } },
              { department: { contains: search } },
            ],
          }),
        },
        include: {
          customRole: { select: { name: true } },
          _count: {
            select: {
              documents: true,
              approvedDocs: true,
              sentMessages: true,
              projectsAssigned: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      });

      for (const e of employees) {
        const totalDocs = e._count.documents + e._count.approvedDocs;
        const totalProjects = e._count.projectsAssigned;
        const totalComms = e._count.sentMessages;
        const hasHistory = totalDocs > 0 || totalProjects > 0 || totalComms > 0;
        const isDeletable = !hasHistory;
        const blockReason = hasHistory
          ? `Preserved for audit trail: officer is author/approver of ${totalDocs} doc(s), ${totalProjects} project team(s), and ${totalComms} notice(s).`
          : undefined;

        items.push({
          id: e.id,
          entityType: "EMPLOYEE",
          title: e.name,
          subtitle: e.designation || e.customRole?.name || e.role.replace(/_/g, " "),
          identifier: e.employeeId || e.email,
          originalStatus: e.isActive ? "ACTIVE" : "INACTIVE",
          departmentOrRole: e.department || "Operations",
          archivedAt: e.archivedAt ? e.archivedAt.toISOString() : e.updatedAt.toISOString(),
          createdAt: e.createdAt.toISOString(),
          metadata: {
            email: e.email,
            phone: e.phone,
            role: e.role,
          },
          dependencySummary: {
            projectsCount: totalProjects,
            usersCount: 0,
            documentsCount: totalDocs,
            paymentsCount: 0,
            communicationsCount: totalComms,
            isDeletable,
            blockReason,
          },
        });
      }
    }

    // 3. ARCHIVED CONTRACTOR COMPANIES / FIRMS
    if (filterType === "ALL" || filterType === "COMPANY") {
      const companies = await db.company.findMany({
        where: {
          isArchived: true,
          ...(search && {
            OR: [
              { name: { contains: search } },
              { code: { contains: search } },
              { regNumber: { contains: search } },
              { email: { contains: search } },
            ],
          }),
        },
        include: {
          _count: {
            select: {
              projects: true,
              users: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      });

      for (const c of companies) {
        const isDeletable = c._count.projects === 0 && c._count.users === 0;
        const blockReason = !isDeletable
          ? `Cannot permanently delete: firm is referenced by ${c._count.projects} project(s) and ${c._count.users} user account(s). Government procurement records must remain intact.`
          : undefined;

        items.push({
          id: c.id,
          entityType: "COMPANY",
          title: c.name,
          subtitle: c.regNumber ? `Reg: ${c.regNumber}` : "Registered Contractor Firm",
          identifier: c.code,
          originalStatus: c.status,
          departmentOrRole: "Contractor Agency",
          archivedAt: c.archivedAt ? c.archivedAt.toISOString() : c.updatedAt.toISOString(),
          createdAt: c.createdAt.toISOString(),
          metadata: {
            email: c.email,
            phone: c.phone,
            address: c.address,
          },
          dependencySummary: {
            projectsCount: c._count.projects,
            usersCount: c._count.users,
            documentsCount: 0,
            paymentsCount: 0,
            communicationsCount: 0,
            isDeletable,
            blockReason,
          },
        });
      }
    }

    // 4. ARCHIVED SYSTEM USER ACCOUNTS (External Contractor Users)
    if (filterType === "ALL" || filterType === "USER") {
      const users = await db.user.findMany({
        where: {
          isArchived: true,
          userType: "EXTERNAL_CONTRACTOR",
          ...(search && {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
              { phone: { contains: search } },
            ],
          }),
        },
        include: {
          company: { select: { name: true, code: true } },
          _count: {
            select: {
              documents: true,
              sentMessages: true,
              projectsAssigned: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      });

      for (const u of users) {
        const totalDocs = u._count.documents;
        const totalProjects = u._count.projectsAssigned;
        const totalComms = u._count.sentMessages;
        const hasHistory = totalDocs > 0 || totalProjects > 0;
        const isDeletable = !hasHistory;
        const blockReason = hasHistory
          ? `Preserved for audit trail: contractor submitted ${totalDocs} document(s) on ${totalProjects} project(s).`
          : undefined;

        items.push({
          id: u.id,
          entityType: "USER",
          title: u.name,
          subtitle: u.company?.name ? `Agency: ${u.company.name}` : "External Contractor Account",
          identifier: u.email,
          originalStatus: u.isActive ? "ACTIVE" : "INACTIVE",
          departmentOrRole: "Contractor Representative",
          archivedAt: u.archivedAt ? u.archivedAt.toISOString() : u.updatedAt.toISOString(),
          createdAt: u.createdAt.toISOString(),
          metadata: {
            email: u.email,
            phone: u.phone,
            companyCode: u.company?.code,
          },
          dependencySummary: {
            projectsCount: totalProjects,
            usersCount: 0,
            documentsCount: totalDocs,
            paymentsCount: 0,
            communicationsCount: totalComms,
            isDeletable,
            blockReason,
          },
        });
      }
    }

    // 5. ARCHIVED WORKS
    if (filterType === "ALL" || filterType === "WORK") {
      const works = await db.work.findMany({
        where: {
          isArchived: true,
          ...(search && {
            OR: [
              { title: { contains: search } },
              { workReference: { contains: search } },
              { officialReference: { contains: search } },
            ],
          }),
        },
        include: {
          owningUnit: { select: { name: true, code: true } },
          _count: {
            select: {
              projects: true,
              tenderLinks: true,
              assignments: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      });

      for (const w of works) {
        const hasDependencies = w._count.projects > 0 || w._count.tenderLinks > 0;
        const isDeletable = !hasDependencies;
        const blockReason = hasDependencies
          ? `Cannot permanently delete: Work is linked to ${w._count.projects} contract package(s) and ${w._count.tenderLinks} tender(s). Operational governance records must remain intact.`
          : undefined;

        items.push({
          id: w.id,
          entityType: "WORK",
          title: w.title,
          subtitle: w.owningUnit?.name ? `Unit: ${w.owningUnit.name}` : "Capital Work Scheme",
          identifier: w.workReference,
          originalStatus: w.status,
          departmentOrRole: w.workType || "HYDRO",
          archivedAt: w.archivedAt ? w.archivedAt.toISOString() : w.updatedAt.toISOString(),
          createdAt: w.createdAt.toISOString(),
          metadata: {
            approvedEstimate: w.approvedEstimate,
            workReference: w.workReference,
            officialReference: w.officialReference,
            packagesCount: w._count.projects,
          },
          dependencySummary: {
            projectsCount: w._count.projects,
            usersCount: w._count.assignments,
            documentsCount: 0,
            paymentsCount: 0,
            communicationsCount: 0,
            isDeletable,
            blockReason,
          },
        });
      }
    }

    // Sort all records chronologically by archive date descending
    items.sort((a, b) => {
      const timeA = a.archivedAt ? new Date(a.archivedAt).getTime() : 0;
      const timeB = b.archivedAt ? new Date(b.archivedAt).getTime() : 0;
      return timeB - timeA;
    });

    // Compute live system statistics for quick dashboard KPIs
    const [projectCount, employeeCount, companyCount, userCount, workCount] = await Promise.all([
      db.project.count({ where: { isArchived: true } }),
      db.user.count({ where: { isArchived: true, userType: "INTERNAL_EMPLOYEE" } }),
      db.company.count({ where: { isArchived: true } }),
      db.user.count({ where: { isArchived: true, userType: "EXTERNAL_CONTRACTOR" } }),
      db.work.count({ where: { isArchived: true } }),
    ]);

    return NextResponse.json({
      items,
      stats: {
        total: projectCount + employeeCount + companyCount + userCount + workCount,
        projects: projectCount,
        employees: employeeCount,
        companies: companyCount,
        users: userCount,
        works: workCount,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to retrieve archived records" },
      { status: 500 }
    );
  }
}
