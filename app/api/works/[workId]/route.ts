import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessWork, filterPackagesForUser, createWorkAuditEvent } from "@/lib/work-rbac";
import { can } from "@/lib/rbac";
import { calculateWorkExecutionProgress } from "@/lib/progress-aggregation";

export const dynamic = "force-dynamic";

// GET /api/works/[workId] - Retrieve full Work Details with access scoping
export async function GET(req: NextRequest, { params }: { params: Promise<{ workId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { workId } = await params;
    const hasAccess = await canUserAccessWork(user, workId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied to this Work" }, { status: 403 });
    }

    const work = await db.work.findUnique({
      where: { id: workId },
      include: {
        owningUnit: {
          select: { id: true, name: true, code: true, type: true, discipline: true, description: true },
        },
        originatingUnit: {
          select: { id: true, name: true, code: true, type: true },
        },
        createdBy: {
          select: { id: true, name: true, email: true, role: true, designation: true },
        },
        assignments: {
          orderBy: [{ isPrimary: "desc" }, { assignedAt: "asc" }],
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                designation: true,
                department: true,
                phone: true,
                postings: {
                  where: { isCurrent: true },
                  include: {
                    orgUnit: { select: { id: true, name: true, code: true, type: true } },
                  },
                },
              },
            },
            assignedBy: {
              select: { id: true, name: true },
            },
            endedBy: {
              select: { id: true, name: true },
            },
          },
        },
        locations: {
          orderBy: { createdAt: "asc" },
        },
        tenderLinks: {
          include: {
            tender: {
              include: {
                _count: {
                  select: { workLinks: true, projects: true },
                },
              },
            },
            linkedBy: {
              select: { id: true, name: true },
            },
          },
        },
        projects: {
          where: { isArchived: false },
          include: {
            company: {
              select: { id: true, name: true, code: true, email: true },
            },
            consortiumCompanies: {
              include: {
                company: { select: { id: true, name: true, code: true } },
              },
            },
            assignedUsers: {
              include: {
                user: { select: { id: true, name: true, role: true, designation: true } },
              },
            },
            _count: {
              select: {
                phases: true,
                scopeItems: true,
                bankGuarantees: true,
                documents: true,
                measurementBookEntries: true,
                siteInspections: true,
                technicalEquipmentRecords: true,
              },
            },
            siteInspections: {
              where: { isNcrIssued: true, isClosed: false },
              select: { id: true, ncrNumber: true },
            },
            phases: {
              select: {
                milestones: {
                  select: { verifiedProgressPercent: true, reportedProgressPercent: true },
                },
              },
            },
          },
        },
        auditEvents: {
          orderBy: { timestamp: "desc" },
          take: 50,
        },
      },
    });

    if (!work) {
      return NextResponse.json({ error: "Work record not found" }, { status: 404 });
    }

    // Filter projects for contractor isolation
    const filteredProjects = filterPackagesForUser(work.projects, user);

    // Compute execution metrics per package and across work
    const enrichedProjects = filteredProjects.map((pkg: any) => {
      const allMs: any[] = [];
      (pkg.phases || []).forEach((ph: any) => {
        (ph.milestones || []).forEach((m: any) => allMs.push(m));
      });
      const avgProg = allMs.length > 0
        ? Math.round((allMs.reduce((acc, m) => acc + (m.verifiedProgressPercent || m.reportedProgressPercent || 0), 0) / allMs.length) * 10) / 10
        : 0;
      const openNcrsCount = pkg.siteInspections ? pkg.siteInspections.length : 0;

      const isLegacyTest = (pkg.contractValue || 0) <= 1000 || /test/i.test(pkg.title) || /test/i.test(pkg.contractorName || "");
      const { siteInspections, phases, ...rest } = pkg;
      return {
        ...rest,
        averageProgressPercent: avgProg,
        openNcrsCount,
        isLegacyTestPackage: isLegacyTest,
        isOperationalPackage: !isLegacyTest,
      };
    });

    // Authoritative Work-level execution progress aggregation (disclosing weighting basis and package breakdown)
    const totalInspections = enrichedProjects.reduce((acc: number, p: any) => acc + (p._count?.siteInspections || 0), 0);
    const totalTechnicalRecords = enrichedProjects.reduce((acc: number, p: any) => acc + (p._count?.technicalEquipmentRecords || 0), 0);

    // Safeguard: Exclude legacy test packages from distorting authoritative progress metrics
    const operationalEnriched = enrichedProjects.filter((p: any) => !p.isLegacyTestPackage);
    const progressSource = operationalEnriched.length > 0 ? operationalEnriched : enrichedProjects;

    const progressAggregation = calculateWorkExecutionProgress(
      progressSource.map((p: any) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        contractorName: p.contractorName,
        contractValue: p.contractValue || 0,
        averageProgressPercent: p.averageProgressPercent || 0,
        openNcrsCount: p.openNcrsCount || 0,
        totalMbEntries: p._count?.measurementBookEntries || 0,
      })),
      { totalInspections, totalTechnicalRecords }
    );

    const isContractor = user.role === "CONTRACTOR";

    // For contractors, do not leak other commercial aggregates or sensitive non-assigned package details
    return NextResponse.json({
      ...work,
      projects: enrichedProjects,
      workExecutionSummary: {
        totalPackages: progressAggregation.totalPackagesCount,
        overallAvgProgress: progressAggregation.authoritativeProgressPercent,
        authoritativeProgressPercent: progressAggregation.authoritativeProgressPercent,
        weightingBasis: progressAggregation.weightingBasis,
        calculationMethod: progressAggregation.calculationMethod,
        arithmeticMeanReference: progressAggregation.arithmeticMeanReference,
        packageBreakdown: isContractor ? [] : progressAggregation.packageBreakdown,
        auditDisclosure: progressAggregation.auditDisclosure,
        totalWorkPackagesValue: progressAggregation.totalWorkPackagesValue,
        totalMbEntries: progressAggregation.totalMbEntries,
        totalInspections: progressAggregation.totalInspections,
        totalOpenNcrs: progressAggregation.totalOpenNcrs,
        totalTechnicalRecords: progressAggregation.totalTechnicalRecords,
      },
      // If contractor, omit or mask full tender links if they don't belong to them
      tenderLinks: isContractor ? [] : work.tenderLinks,
    });
  } catch (err: any) {
    console.error("GET /api/works/[workId] error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch work detail" }, { status: 500 });
  }
}

// PATCH /api/works/[workId] - Update non-status Work fields
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ workId: string }> }) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { workId } = await params;
    const hasAccess = await canUserAccessWork(user, workId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const canEdit = user.role === "ADMIN" || user.role === "NODAL_OFFICER" || can(user.role, "editProject");
    if (!canEdit) {
      return NextResponse.json({ error: "Unauthorized to edit Work" }, { status: 403 });
    }

    const body = await req.json();

    // Prevent direct status tampering via general PATCH (must use /api/works/[workId]/status)
    if ("status" in body) {
      delete body.status;
    }

    const allowedFields = [
      "title",
      "description",
      "workType",
      "priority",
      "officialReference",
      "owningUnitId",
      "originatingUnitId",
      "plannedStartDate",
      "plannedEndDate",
      "actualStartDate",
      "actualEndDate",
      "adminApprovalRef",
      "adminApprovalDate",
      "adminApprovalRemarks",
      "techSanctionRef",
      "techSanctionDate",
      "techSanctionRemarks",
      "approvedEstimate",
    ];

    const dataToUpdate: any = {};
    for (const field of allowedFields) {
      if (field in body) {
        if (field.includes("Date")) {
          dataToUpdate[field] = body[field] ? new Date(body[field]) : null;
        } else if (field === "approvedEstimate") {
          dataToUpdate[field] = body[field] ? parseFloat(body[field]) : null;
        } else {
          dataToUpdate[field] = body[field] !== undefined ? body[field] : null;
        }
      }
    }

    const updatedWork = await db.$transaction(async (tx) => {
      const work = await tx.work.update({
        where: { id: workId },
        data: dataToUpdate,
      });

      // Handle locations update if supplied
      if (Array.isArray(body.locations)) {
        await tx.workLocation.deleteMany({ where: { workId } });
        for (const loc of body.locations) {
          if (loc && loc.name && loc.name.trim()) {
            await tx.workLocation.create({
              data: {
                workId,
                name: loc.name.trim(),
                description: loc.description || null,
                district: loc.district || null,
                coordinates: loc.coordinates || null,
              },
            });
          }
        }
      }

      // Handle personnel assignments update if supplied
      if (body.primaryEmployeeId !== undefined || body.additionalAssignments !== undefined) {
        // End existing active assignments
        await tx.workAssignment.updateMany({
          where: { workId, isActive: true },
          data: {
            isActive: false,
            endedAt: new Date(),
            endedById: user.id,
          },
        });

        // Create new primary assignment
        if (body.primaryEmployeeId) {
          await tx.workAssignment.create({
            data: {
              workId,
              userId: body.primaryEmployeeId,
              assignmentRole: body.primaryRole || "RESPONSIBLE_OFFICER",
              isPrimary: true,
              isActive: true,
              assignedById: user.id,
            },
          });
        }

        // Create new additional assignments
        if (Array.isArray(body.additionalAssignments) && body.additionalAssignments.length > 0) {
          for (const a of body.additionalAssignments) {
            if (a.userId && a.userId !== body.primaryEmployeeId) {
              await tx.workAssignment.create({
                data: {
                  workId,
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
      }

      await tx.workAuditEvent.create({
        data: {
          workId,
          eventType: "WORK_UPDATED",
          actorUserId: user.id,
          actorNameSnapshot: user.name || "User",
          summary: `Work record metadata and team assignments updated by ${user.name}`,
          details: JSON.stringify(Object.keys(dataToUpdate)),
        },
      });

      return work;
    });

    return NextResponse.json(updatedWork);
  } catch (err: any) {
    console.error("PATCH /api/works/[workId] error:", err);
    return NextResponse.json({ error: err.message || "Failed to update work" }, { status: 500 });
  }
}

