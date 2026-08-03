export interface RawActivity {
  id: string;
  name: string;
  durationDays: number;
  predecessorIds: string[];
  pathOverride?: string;
}

export interface CalculatedPertNode {
  id: string;
  name: string;
  durationDays: number;
  predecessorIds: string[];
  earliestStart: number;
  earliestFinish: number;
  latestStart: number;
  latestFinish: number;
  slack: number;
  isCritical: boolean;
  pathOverride: string;
}

/**
 * PERT Chart Generation & Critical Path Method (CPM) Calculator
 * Performs Forward Pass (ES/EF) and Backward Pass (LS/LF) to determine slack and critical path.
 */
export function calculatePertNetwork(activities: RawActivity[]): CalculatedPertNode[] {
  if (activities.length === 0) return [];

  const nodesMap = new Map<string, CalculatedPertNode>();

  // Initialize nodes
  activities.forEach((act) => {
    nodesMap.set(act.id, {
      id: act.id,
      name: act.name,
      durationDays: act.durationDays,
      predecessorIds: act.predecessorIds,
      earliestStart: 0,
      earliestFinish: act.durationDays,
      latestStart: 0,
      latestFinish: 0,
      slack: 0,
      isCritical: false,
      pathOverride: act.pathOverride || "AUTO",
    });
  });

  // 1. Forward Pass (Earliest Start & Earliest Finish)
  activities.forEach((act) => {
    const node = nodesMap.get(act.id)!;
    if (act.predecessorIds.length === 0) {
      node.earliestStart = 0;
    } else {
      let maxEF = 0;
      act.predecessorIds.forEach((predId) => {
        const predNode = nodesMap.get(predId);
        if (predNode && predNode.earliestFinish > maxEF) {
          maxEF = predNode.earliestFinish;
        }
      });
      node.earliestStart = maxEF;
    }
    node.earliestFinish = node.earliestStart + node.durationDays;
  });

  // Determine Project Completion Time (Max EF)
  let projectDuration = 0;
  nodesMap.forEach((node) => {
    if (node.earliestFinish > projectDuration) {
      projectDuration = node.earliestFinish;
    }
  });

  // 2. Backward Pass (Latest Finish & Latest Start)
  // Map successors
  const successorsMap = new Map<string, string[]>();
  activities.forEach((act) => {
    act.predecessorIds.forEach((predId) => {
      if (!successorsMap.has(predId)) {
        successorsMap.set(predId, []);
      }
      successorsMap.get(predId)!.push(act.id);
    });
  });

  // Reverse topological processing
  const reversedActivities = [...activities].reverse();

  reversedActivities.forEach((act) => {
    const node = nodesMap.get(act.id)!;
    const succIds = successorsMap.get(act.id) || [];

    if (succIds.length === 0) {
      node.latestFinish = projectDuration;
    } else {
      let minLS = Infinity;
      succIds.forEach((succId) => {
        const succNode = nodesMap.get(succId);
        if (succNode && succNode.latestStart < minLS) {
          minLS = succNode.latestStart;
        }
      });
      node.latestFinish = minLS === Infinity ? projectDuration : minLS;
    }

    node.latestStart = node.latestFinish - node.durationDays;
    node.slack = node.latestStart - node.earliestStart;

    // Respect pathOverride from WBS phase configuration
    if (node.pathOverride === "CRITICAL") {
      node.isCritical = true;
      node.slack = 0;
    } else if (node.pathOverride === "NON_CRITICAL") {
      node.isCritical = false;
    } else {
      node.isCritical = node.slack === 0;
    }
  });

  return Array.from(nodesMap.values());
}
