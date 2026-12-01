import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getWorkVisibilityFilter, filterPackagesForUser, createWorkAuditEvent } from "@/lib/work-rbac";
import { can } from "@/lib/rbac";

export const dynamic = "force-dynamic";

// Helper to generate a unique Work Reference e.g. JKSPDC-WRK-2026-001
async function generateWorkReference(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await db.work.count();
  const nextNum = (count + 1).toString().padStart(3, "0");
  let candidate = `JKSPDC-WRK-${year}-${nextNum}`;
  let exists = await db.work.findUnique({ where: { workReference: candidate } });
  let counter = 1;
  while (exists) {
    candidate = `JKSPDC-WRK-${year}-${(count + 1 + counter).toString().padStart(3, "0")}`;
    exists = await db.work.findUnique({ where: { workReference: candidate } });
    counter++;
  }
  return candidate;
}

// GET /api/works - List works with search, filters, pagination and strict access scoping
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status");
    const workType = searchParams.get("workType");
    const owningUnitId = searchParams.get("owningUnitId");
    const myAssigned = searchParams.get("myAssigned") === "true";
    const unlinkedProjects = searchParams.get("unlinkedProjects") === "true";

    // Base scoping filter for the user
    const baseFilter = getWorkVisibilityFilter(user);

    const where: any = {
      isArchived: false,
      ...baseFilter,
    };

    if (myAssigned) {
      where.assignments = {
        some: { userId: user.id, isActive: true },
      };
    }

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (workType && workType !== "ALL") {
      where.workType = workType;
    }

    if (owningUnitId && owningUnitId !== "ALL") {
      where.owningUnitId = owningUnitId;
    }

    if (search) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { title: { contains: search } },
            { workReference: { contains: search } },
            { officialReference: { contains: search } },
            { description: { contains: search } },
            { owningUnit: { name: { contains: search } } },
            { locations: { some: { name: { contains: search } } } },
            {
              tenderLinks: {
                some: {
                  tender: {
                    OR: [
                      { tenderReference: { contains: search } },
                      { title: { contains: search } },
                    ],
                  },
                },
              },
            },
            {
              projects: {
                some: {
                  OR: [
                    { code: { contains: search } },
                    { loaNumber: { contains: search } },
                    { contractorName: { contains: search } },
                  ],
                },
              },
            },
          ],
        },
      ];
    }

    const works = await db.work.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        owningUnit: {
          select: { id: true, name: true, code: true, type: true },
        },
        originatingUnit: {
          select: { id: true, name: true, code: true },
        },
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        assignments: {
          where: { isActive: true },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                designation: true,
                department: true,
                postings: {
                  where: { isCurrent: true },
                  include: { orgUnit: { select: { id: true, name: true, code: true } } },
                },
              },
            },
          },
        },
        locations: true,
        tenderLinks: {
          include: {
            tender: true,
          },
        },
        projects: {
          where: { isArchived: false },
          select: {
            id: true,
            code: true,
            title: true,
            status: true,
            contractorName: true,
            contractValue: true,
            companyId: true,
            consortiumCompanies: {
              select: { companyId: true },
            },
            assignedUsers: {
              select: { userId: true },
            },
          },
        },
      },
    });

    // Sanitize packages according to contractor isolation
    const sanitizedWorks = works.map((w) => {
      const filteredPkgs = filterPackagesForUser(w.projects, user);
      return {
        ...w,
        projects: filteredPkgs,
        packageCount: filteredPkgs.length,
      };
    });

    return NextResponse.json(sanitizedWorks);
  } catch (err: any) {
    console.error("GET /api/works error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch works" }, { status: 500 });
  }
}

// POST /api/works - Create a new Work record
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    // Role check: Only ADMIN, NODAL_OFFICER or users with canAdd permission on PROJECTS/WORKS
    const canCreate = user.role === "ADMIN" || user.role === "NODAL_OFFICER" || can(user.role, "createProject");
    if (!canCreate) {
      return NextResponse.json({ error: "Unauthorized to create Work records" }, { status: 403 });
    }

    const body = await req.json();
    const {
      title,
      description,
      workType = "CAPITAL_WORKS",
      owningUnitId,
      originatingUnitId,
      officialReference,
      priority,
      plannedStartDate,
      plannedEndDate,
      adminApprovalRef,
      adminApprovalDate,
      adminApprovalRemarks,
      techSanctionRef,
      techSanctionDate,
      techSanctionRemarks,
      approvedEstimate,
      locations = [],
      primaryEmployeeId,
      primaryRole = "RESPONSIBLE_OFFICER",
      additionalAssignments = [],
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Work title is required" }, { status: 400 });
    }

    if (!owningUnitId) {
      return NextResponse.json({ error: "Owning organisation unit is required" }, { status: 400 });
    }

    // Verify owning unit exists
    const owningUnit = await db.organizationUnit.findUnique({
      where: { id: owningUnitId },
    });
    if (!owningUnit) {
      return NextResponse.json({ error: "Selected owning organisation unit does not exist" }, { status: 400 });
    }

    const workReference = await generateWorkReference();

    // Create Work with relations in a transaction
    const newWork = await db.$transaction(async (tx) => {
      const work = await tx.work.create({
        data: {
          workReference,
          officialReference: officialReference?.trim() || null,
          title: title.trim(),
          description: description?.trim() || null,
          workType,
          status: "DRAFT",
          priority: priority || null,
          owningUnitId,
          originatingUnitId: originatingUnitId || null,
          createdById: user.id,
          plannedStartDate: plannedStartDate ? new Date(plannedStartDate) : null,
          plannedEndDate: plannedEndDate ? new Date(plannedEndDate) : null,
          adminApprovalRef: adminApprovalRef?.trim() || null,
          adminApprovalDate: adminApprovalDate ? new Date(adminApprovalDate) : null,
          adminApprovalRemarks: adminApprovalRemarks?.trim() || null,
          techSanctionRef: techSanctionRef?.trim() || null,
          techSanctionDate: techSanctionDate ? new Date(techSanctionDate) : null,
          techSanctionRemarks: techSanctionRemarks?.trim() || null,
          approvedEstimate: approvedEstimate ? parseFloat(approvedEstimate) : null,
        },
      });

      // Handle locations
      if (Array.isArray(locations) && locations.length > 0) {
        for (const loc of locations) {
          if (loc && loc.name && loc.name.trim()) {
            await tx.workLocation.create({
              data: {
                workId: work.id,
                name: loc.name.trim(),
                description: loc.description || null,
                district: loc.district || null,
                coordinates: loc.coordinates || null,
              },
            });
          }
        }
      }

      // Handle Primary responsible employee assignment
      if (primaryEmployeeId) {
        await tx.workAssignment.create({
          data: {
            workId: work.id,
            userId: primaryEmployeeId,
            assignmentRole: primaryRole || "RESPONSIBLE_OFFICER",
            isPrimary: true,
            isActive: true,
            assignedById: user.id,
          },
        });
      }

      // Handle additional employee assignments
      if (Array.isArray(additionalAssignments) && additionalAssignments.length > 0) {
        for (const a of additionalAssignments) {
          if (a.userId && a.userId !== primaryEmployeeId) {
            await tx.workAssignment.create({
              data: {
                workId: work.id,
                userId: a.userId,
                assignmentRole: a.assignmentRole || "TEAM_MEMBER",
                isPrimary: false,
                isActive: true,
                assignedById: user.id,
                remarks: a.remarks || null,
              },
            });
          }
        }
      }

      // Record audit event for Work Creation
      await tx.workAuditEvent.create({
        data: {
          workId: work.id,
          eventType: "WORK_CREATED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          newStatus: "DRAFT",
          summary: `Work record created: ${work.title} (${work.workReference})`,
          details: JSON.stringify({
            workReference,
            workType,
            owningUnitId,
            primaryEmployeeId,
          }),
        },
      });

      return work;
    });

    return NextResponse.json(newWork, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/works error:", err);
    return NextResponse.json({ error: err.message || "Failed to create Work" }, { status: 500 });
  }
}

