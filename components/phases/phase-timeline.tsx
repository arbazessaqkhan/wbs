"use client";

import { PhaseDTO } from "@/types";
import { WbsPhaseManager } from "./wbs-phase-manager";

interface PhaseTimelineProps {
  projectId: string;
  phases: PhaseDTO[];
  userRole?: string;
  userName?: string;
  workType?: string;
  contractValue?: number;
  isBaselineLocked?: boolean;
  canManagePhases?: boolean;
  onRefresh?: () => void;
}

export function PhaseTimeline({
  projectId,
  phases,
  userRole = "CONTRACTOR",
  userName,
  workType = "CAPITAL_WORKS",
  contractValue = 0,
  isBaselineLocked = false,
  canManagePhases,
  onRefresh,
}: PhaseTimelineProps) {
  return (
    <WbsPhaseManager
      projectId={projectId}
      phases={phases}
      userRole={userRole}
      userName={userName}
      workType={workType}
      contractValue={contractValue}
      isBaselineLocked={isBaselineLocked}
      canManagePhases={canManagePhases}
      onRefresh={onRefresh}
    />
  );
}
