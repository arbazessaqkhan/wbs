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
  phaseType: string,
  precedents: { title: string; status: PhaseStatus; isGatePhase: boolean; gateApproved: boolean }[]
): TransitionCheckResult {
  for (const prec of precedents) {
    if (prec.isGatePhase && (!prec.gateApproved || prec.status !== PhaseStatus.APPROVED)) {
      return {
        allowed: false,
        reason: `Gate dependency blocked: Precedent phase '${prec.title}' must be APPROVED by JKSPDC before starting ${phaseType}.`,
      };
    }
  }
  return { allowed: true };
}
