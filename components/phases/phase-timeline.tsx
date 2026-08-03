"use client";

import { PhaseDTO } from "@/types";
import { WbsPhaseManager } from "./wbs-phase-manager";

interface PhaseTimelineProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  workType?: string;
  onRefresh?: () => void;
}

export function PhaseTimeline({
  projectId,
  phases,
  userRole = "CONTRACTOR",
  workType = "CAPITAL_WORKS",
  onRefresh,
}: PhaseTimelineProps) {
  return (
    <WbsPhaseManager
      projectId={projectId}
      phases={phases}
      userRole={userRole}
      workType={workType}
      onRefresh={onRefresh}
    />
  );
}
