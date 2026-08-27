import { ProjectStatus, PhaseStatus, Role } from "@prisma/client";

export interface TransitionCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Project Lifecycle State Machine:
 * AWARD → BASELINE_LOCKED → IN_PROGRESS → CLOSURE
 */

export function canTransitionProjectStatus(
  currentStatus: ProjectStatus,
  targetStatus: ProjectStatus,
  userRole: Role,
  context?: {
    wbsSubmitted?: boolean;
    nodalApproved?: boolean;
    allPhasesCompleted?: boolean;
    allPaymentsCleared?: boolean;
  }
): TransitionCheckResult {
  if (currentStatus === targetStatus) {
    return { allowed: true };
  }

  // Admin can perform emergency transitions, but following business rules is standard
  switch (currentStatus) {
    case ProjectStatus.AWARD:
      if (targetStatus === ProjectStatus.BASELINE_LOCKED) {
        if (userRole !== Role.NODAL_OFFICER && userRole !== Role.ADMIN) {
          return {
            allowed: false,
            reason: "Only the Nodal Officer or Admin can approve and lock the Project Baseline.",
          };
        }
        if (context?.wbsSubmitted === false) {
          return {
            allowed: false,
            reason: "Cannot lock baseline before Contractor submits the Work Breakdown Schedule (WBS).",
          };
        }
        return { allowed: true };
      }
      break;

    case ProjectStatus.BASELINE_LOCKED:
      if (targetStatus === ProjectStatus.IN_PROGRESS) {
        // Auto or manual transition when execution begins
        return { allowed: true };
      }
      break;

    case ProjectStatus.IN_PROGRESS:
      if (targetStatus === ProjectStatus.CLOSURE) {
        if (userRole !== Role.NODAL_OFFICER && userRole !== Role.ADMIN) {
          return {
            allowed: false,
            reason: "Only the Nodal Officer or Admin can mark a project as Closed.",
          };
        }
        if (context?.allPhasesCompleted === false) {
          return {
            allowed: false,
            reason: "Cannot close project while some phases or milestones remain incomplete.",
          };
        }
        return { allowed: true };
      }
      break;

    case ProjectStatus.CLOSURE:
      return {
        allowed: false,
        reason: "Closed projects cannot undergo further status transitions.",
      };
  }

  return {
    allowed: false,
    reason: `Invalid project status transition from ${currentStatus} to ${targetStatus}.`,
  };
}

/**
 * Gate Dependency Logic:
 * Ensures mandatory precedent stages (e.g. Design Approval) are completed
 * before next stages (e.g. Supply / SITC) can proceed.
 */
export function canStartPhaseExecution(
  targetPhaseTitle: string,
  precedingGatePhase?: { title: string; sequenceOrder?: number; status: string; isGatePhase?: boolean; gateApproved?: boolean } | null
): TransitionCheckResult {
  if (!precedingGatePhase) {
    return { allowed: true };
  }

  const isApproved =
    precedingGatePhase.status === "APPROVED" ||
    precedingGatePhase.status === "COMPLETED" ||
    precedingGatePhase.gateApproved === true;

  if (!isApproved) {
    const seqStr = precedingGatePhase.sequenceOrder ? ` (Seq #${precedingGatePhase.sequenceOrder})` : "";
    return {
      allowed: false,
      reason: `🔒 Gate Dependency Blocked: Preceding Mandatory Gate Phase '${precedingGatePhase.title}'${seqStr} must be COMPLETED or APPROVED before executing '${targetPhaseTitle}'.`,
    };
  }

  return { allowed: true };
}
