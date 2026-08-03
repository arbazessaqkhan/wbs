"use client";

import { PhaseDTO } from "@/types";
import { WbsPhaseManager } from "./wbs-phase-manager";

interface PhaseTimelineProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  workType?: string;
  isBaselineLocked?: boolean;
  onRefresh?: () => void;
}

export function PhaseTimeline({
  projectId,
  phases,
  userRole = "CONTRACTOR",
  workType = "CAPITAL_WORKS",
  isBaselineLocked = false,
  onRefresh,
}: PhaseTimelineProps) {
  return (
    <WbsPhaseManager
      projectId={projectId}
      phases={phases}
      userRole={userRole}
      workType={workType}
      isBaselineLocked={isBaselineLocked}
      onRefresh={onRefresh}
    />
  );
}
