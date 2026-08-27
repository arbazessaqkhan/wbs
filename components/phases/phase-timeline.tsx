"use client";

import { PhaseDTO } from "@/types";
import { WbsPhaseManager } from "./wbs-phase-manager";

interface PhaseTimelineProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  workType?: string;
  contractValue?: number;
  isBaselineLocked?: boolean;
  onRefresh?: () => void;
}

export function PhaseTimeline({
  projectId,
  phases,
  userRole = "CONTRACTOR",
  workType = "CAPITAL_WORKS",
  contractValue = 0,
  isBaselineLocked = false,
  onRefresh,
}: PhaseTimelineProps) {
  return (
    <WbsPhaseManager
      projectId={projectId}
      phases={phases}
      userRole={userRole}
      workType={workType}
      contractValue={contractValue}
      isBaselineLocked={isBaselineLocked}
      onRefresh={onRefresh}
    />
  );
}
