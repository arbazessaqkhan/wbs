import { db } from "@/lib/db";

/**
 * Calculates Critical Path Method (CPM / PERT) network dynamically
 * from actual Project Phases and Stages (Milestones) in database.
 */
export async function recalculateProjectCpm(projectId: string) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    include: {
      phases: {
        orderBy: { sequenceOrder: "asc" },
        include: {
          milestones: {
            orderBy: { plannedDate: "asc" },
          },
        },
      },
    },
  });

  if (!project || project.phases.length === 0) return [];

  // Delete old PertNode records for this project
  await db.pertNode.deleteMany({ where: { projectId } });

  // Flatten phases and milestones into activity list
  const activities: Array<{
    id: string;
    phaseId: string;
    activityName: string;
    durationDays: number;
    status: string;
    isMilestone: boolean;
    predecessors: string[];
    plannedStart: Date;
    plannedEnd: Date;
    pathOverride: string;
  }> = [];

  let currentDay = 0;

  project.phases.forEach((phase, phaseIdx) => {
    const hasDates = Boolean(phase.plannedStart && phase.plannedEnd);
    const pStartObj = phase.plannedStart ? new Date(phase.plannedStart) : new Date();
    const pEndObj = phase.plannedEnd ? new Date(phase.plannedEnd) : pStartObj;

    const phaseDuration = hasDates
      ? Math.max(0, Math.ceil((new Date(phase.plannedEnd!).getTime() - new Date(phase.plannedStart!).getTime()) / (1000 * 60 * 60 * 24)))
      : 0;

    const prevPhaseId = phaseIdx > 0 ? [project.phases[phaseIdx - 1].id] : [];

    // Phase main node
    activities.push({
      id: phase.id,
      phaseId: phase.id,
      activityName: `[Phase ${phase.sequenceOrder}] ${phase.title}`,
      durationDays: phaseDuration,
      status: phase.status,
      isMilestone: false,
      predecessors: prevPhaseId,
      plannedStart: pStartObj,
      plannedEnd: pEndObj,
      pathOverride: phase.pathOverride || "AUTO",
    });

    // Sub-stages / Milestones for this phase
    phase.milestones.forEach((m, mIdx) => {
      const mDate = new Date(m.plannedDate);
      const prevSubId = mIdx > 0 ? [phase.milestones[mIdx - 1].id] : [phase.id];

      activities.push({
        id: m.id,
        phaseId: phase.id,
        activityName: `  ├─ Stage: ${m.title}`,
        durationDays: 3, // Default stage execution duration window
        status: m.status,
        isMilestone: true,
        predecessors: prevSubId,
        plannedStart: mDate,
        plannedEnd: new Date(mDate.getTime() + 3 * 24 * 60 * 60 * 1000),
        pathOverride: "AUTO",
      });
    });
  });

  // Forward Pass
  const pertMap = new Map<
    string,
    {
      activityName: string;
      phaseId: string;
      durationDays: number;
      earliestStart: number;
      earliestFinish: number;
      latestStart: number;
      latestFinish: number;
      slack: number;
      isCritical: boolean;
      predecessors: string;
      pathOverride: string;
    }
  >();

  activities.forEach((act, idx) => {
    let es = 0;
    if (idx > 0) {
      const prevNode = pertMap.get(activities[idx - 1].id);
      if (prevNode) {
        es = prevNode.earliestFinish;
      }
    }
    const ef = es + act.durationDays;
    currentDay = Math.max(currentDay, ef);

    pertMap.set(act.id, {
      activityName: act.activityName,
      phaseId: act.phaseId,
      durationDays: act.durationDays,
      earliestStart: es,
      earliestFinish: ef,
      latestStart: 0,
      latestFinish: 0,
      slack: 0,
      isCritical: false,
      predecessors: JSON.stringify(act.predecessors),
      pathOverride: act.pathOverride,
    });
  });

  // Backward Pass
  const totalProjectDuration = currentDay;

  for (let i = activities.length - 1; i >= 0; i--) {
    const act = activities[i];
    const node = pertMap.get(act.id)!;

    let lf = totalProjectDuration;
    if (i < activities.length - 1) {
      const nextNode = pertMap.get(activities[i + 1].id);
      if (nextNode) {
        lf = nextNode.latestStart;
      }
    }

    const ls = Math.max(0, lf - node.durationDays);
    let slack = Math.max(0, ls - node.earliestStart);
    let isCritical = slack === 0;

    if (act.pathOverride === "CRITICAL") {
      isCritical = true;
      slack = 0;
    } else if (act.pathOverride === "NON_CRITICAL") {
      isCritical = false;
    }

    node.latestStart = ls;
    node.latestFinish = lf;
    node.slack = slack;
    node.isCritical = isCritical;
  }

  // Insert nodes in FORWARD ascending order (Phase 1 -> Phase N)
  const pertNodesToInsert = activities.map((act) => {
    const node = pertMap.get(act.id)!;
    return {
      projectId,
      phaseId: act.phaseId,
      activityName: node.activityName,
      durationDays: node.durationDays,
      earliestStart: node.earliestStart,
      earliestFinish: node.earliestFinish,
      latestStart: node.latestStart,
      latestFinish: node.latestFinish,
      slack: node.slack,
      isCritical: node.isCritical,
      pathOverride: node.pathOverride,
      predecessors: node.predecessors,
    };
  });

  await db.pertNode.createMany({
    data: pertNodesToInsert,
  });

  return await db.pertNode.findMany({
    where: { projectId },
    orderBy: { earliestStart: "asc" },
  });
}
