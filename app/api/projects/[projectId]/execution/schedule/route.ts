import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessExecution, canUserSubmitExecutionProgress } from "@/lib/execution-rbac";
import { calculatePertNetwork, RawActivity } from "@/lib/pert";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/execution/schedule - WBS activities, CPM/PERT schedule, and progress
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        assignedUsers: true,
        consortiumCompanies: true,
        phases: {
          orderBy: { sequenceOrder: "asc" },
          include: {
            milestones: {
              orderBy: { plannedDate: "asc" },
              include: {
                progressLogs: {
                  orderBy: { createdAt: "desc" },
                  take: 5,
                },
              },
            },
          },
        },
      },
    });

    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessExecution(user, project)) {
      return NextResponse.json({ error: "Access denied to project execution schedule" }, { status: 403 });
    }

    // Prepare raw activities for CPM/PERT network calculation
    const pertActivities: RawActivity[] = [];
    const allMilestones: any[] = [];

    project.phases.forEach((phase) => {
      phase.milestones.forEach((m) => {
        let preds: string[] = [];
        try {
          preds = JSON.parse(m.predecessorIds || "[]");
        } catch (_) {
          preds = [];
        }

        const duration = m.baselineStartDate && m.baselineEndDate
          ? Math.max(1, Math.ceil((new Date(m.baselineEndDate).getTime() - new Date(m.baselineStartDate).getTime()) / (1000 * 60 * 60 * 24)))
          : 5;

        pertActivities.push({
          id: m.id,
          name: m.title,
          durationDays: duration,
          predecessorIds: preds,
          pathOverride: "AUTO",
        });

        allMilestones.push({
          ...m,
          phaseTitle: phase.title,
          phaseSequence: phase.sequenceOrder,
          durationDays: duration,
          parsedPredecessors: preds,
        });
      });
    });

    // Compute dependency-aware CPM/PERT network
    const cpmNetwork = calculatePertNetwork(pertActivities);
    const cpmMap = new Map(cpmNetwork.map((node) => [node.id, node]));

    // Attach calculated CPM metrics (earliestStart, latestFinish, slack, isCritical) to milestones
    const enrichedMilestones = allMilestones.map((m) => {
      const cpm = cpmMap.get(m.id);
      return {
        ...m,
        earliestStart: cpm?.earliestStart ?? 0,
        earliestFinish: cpm?.earliestFinish ?? 0,
        latestStart: cpm?.latestStart ?? 0,
        latestFinish: cpm?.latestFinish ?? 0,
        slack: cpm?.slack ?? 0,
        isCritical: cpm?.isCritical ?? false,
      };
    });

    // Calculate aggregated physical progress
    const totalMilestones = enrichedMilestones.length;
    const avgVerifiedProgress = totalMilestones > 0
      ? Math.round((enrichedMilestones.reduce((acc, m) => acc + (m.verifiedProgressPercent || 0), 0) / totalMilestones) * 10) / 10
      : 0;
    const avgReportedProgress = totalMilestones > 0
      ? Math.round((enrichedMilestones.reduce((acc, m) => acc + (m.reportedProgressPercent || 0), 0) / totalMilestones) * 10) / 10
      : 0;

    return NextResponse.json({
      project: {
        id: project.id,
        code: project.code,
        title: project.title,
        status: project.status,
        baselineLocked: project.baselineLocked,
        baselineLockedAt: project.baselineLockedAt,
      },
      phases: project.phases,
      milestones: enrichedMilestones,
      cpmNetwork,
      summary: {
        totalPhases: project.phases.length,
        totalMilestones,
        avgVerifiedProgress,
        avgReportedProgress,
        criticalPathCount: enrichedMilestones.filter((m) => m.isCritical).length,
      },
    });
  } catch (err: any) {
    console.error("GET execution schedule error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch execution schedule" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/execution/schedule - Create or update activity milestone with predecessors & baselines
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, phases: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserSubmitExecutionProgress(user, project)) {
      return NextResponse.json({ error: "Unauthorized to configure execution schedule" }, { status: 403 });
    }

    const body = await req.json();
    const {
      phaseId,
      title,
      description,
      baselineStartDate,
      baselineEndDate,
      forecastStartDate,
      forecastEndDate,
      actualStartDate,
      plannedProgressPercent = 0,
      scopeItemId,
      predecessorIds = [],
      responsibleParty = "CONTRACTOR",
      weightage = 1,
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Activity title is required" }, { status: 400 });
    }

    // Resolve or default Phase
    let targetPhaseId = phaseId;
    if (!targetPhaseId) {
      if (project.phases.length > 0) {
        targetPhaseId = project.phases[0].id;
      } else {
        // Create initial Phase 1
        const newPhase = await db.phase.create({
          data: {
            projectId,
            type: "EXECUTION",
            title: "Phase 1: Project Execution",
            sequenceOrder: 1,
            status: "IN_PROGRESS",
          },
        });
        targetPhaseId = newPhase.id;
      }
    }

    const pStart = baselineStartDate ? new Date(baselineStartDate) : new Date();
    const pEnd = baselineEndDate ? new Date(baselineEndDate) : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const milestone = await db.milestone.create({
      data: {
        phaseId: targetPhaseId,
        title: title.trim(),
        description: description ? description.trim() : null,
        plannedDate: pEnd,
        baselineStartDate: pStart,
        baselineEndDate: pEnd,
        forecastStartDate: forecastStartDate ? new Date(forecastStartDate) : pStart,
        forecastEndDate: forecastEndDate ? new Date(forecastEndDate) : pEnd,
        actualStartDate: actualStartDate ? new Date(actualStartDate) : null,
        plannedProgressPercent: parseFloat(plannedProgressPercent) || 0,
        scopeItemId: scopeItemId || null,
        predecessorIds: JSON.stringify(Array.isArray(predecessorIds) ? predecessorIds : []),
        responsibleParty: responsibleParty || "CONTRACTOR",
        weightage: parseFloat(weightage) || 1,
        status: "PENDING",
        verificationStatus: "PENDING",
        createdById: user.id,
        createdByName: user.name || user.email,
        createdByRole: user.role,
      },
    });

    return NextResponse.json(milestone, { status: 201 });
  } catch (err: any) {
    console.error("POST execution activity error:", err);
    return NextResponse.json({ error: err.message || "Failed to create activity" }, { status: 500 });
  }
}

