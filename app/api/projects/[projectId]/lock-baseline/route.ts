import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { ProjectStatus } from "@prisma/client";
import { calculatePertNetwork } from "@/lib/pert";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "lockBaseline");
    if (forbidden) return forbidden;
    const { projectId } = await params;
    const body = await req.json().catch(() => ({}));
    const action = body.action || "lock";

    if (action === "unlock") {
      // Both Nodal Officer and System Admin can unlock a locked baseline
      if (user.role !== "ADMIN" && user.role !== "NODAL_OFFICER") {
        return NextResponse.json(
          { error: "Access denied. Only Nodal Officer or System Admin can unlock a project baseline." },
          { status: 403 }
        );
      }

      // Delete all PERT nodes for this project when baseline is unlocked
      await db.pertNode.deleteMany({
        where: { projectId },
      });

      // Reset project status, baseline lock, and WBS agreement to original state
      await db.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.AWARD,
          baselineLocked: false,
          baselineLockedAt: null,
          wbsStatus: "DRAFT",
          wbsSubmittedAt: null,
          wbsFeedback: null,
        },
      });

      // Reset raw dual-agreement flags in SQLite
      try {
        await db.$executeRawUnsafe(
          `UPDATE "Project" SET "wbsContractorAgreed" = 0, "wbsNodalAgreed" = 0 WHERE "id" = ?`,
          projectId
        );
      } catch (e) {}

      // Reset phases from APPROVED back to PENDING and unapproved gates so both parties re-review
      await db.phase.updateMany({
        where: { projectId },
        data: {
          status: "PENDING",
          gateApproved: false,
        },
      });

      // Log communication audit record
      try {
        await db.communication.create({
          data: {
            projectId,
            senderId: user.id,
            recipientRole: user.role === "ADMIN" ? "NODAL_OFFICER" : "CONTRACTOR",
            subject: "[WBS Baseline Unlocked] Baseline Unlocked & Dual Agreement Reset",
            message: `Project baseline has been unlocked by ${user.name || user.role}. WBS schedule and dual-agreement sign-offs have been returned to their original state for re-review and re-signing by Contractor and Nodal Officer.`,
          },
        });
      } catch (e) {}

      // Notifications: baseline unlocked
      try {
        const proj = await db.project.findUnique({ where: { id: projectId }, select: { title: true } });
        await notifyByRoles(["CONTRACTOR"], {
          title: "\u26a0\ufe0f Project Baseline Unlocked",
          message: `Project '${proj?.title}' baseline has been unlocked by ${user.name || user.role}. WBS re-agreement is required before execution can continue.`,
          projectId,
        }, user.id);
        await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
          title: "Baseline Unlocked",
          message: `Baseline for '${proj?.title}' unlocked by ${user.name || user.role}. Dual WBS re-agreement must be completed.`,
          projectId,
        }, user.id);
      } catch (_) {}

      return NextResponse.json({
        message: "Project baseline unlocked. WBS schedule, phase approvals, and dual agreement sign-offs reset to original state for re-review.",
        baselineLocked: false,
      });
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        phases: {
          orderBy: { sequenceOrder: "asc" },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Prepare activities for PERT calculation
    const rawActivities = project.phases.map((phase, idx) => {
      const hasDates = Boolean(phase.plannedStart && phase.plannedEnd);
      const durationDays = hasDates
        ? Math.max(0, Math.ceil((new Date(phase.plannedEnd!).getTime() - new Date(phase.plannedStart!).getTime()) / (1000 * 60 * 60 * 24)))
        : 0;

      const predecessors = idx > 0 ? [project.phases[idx - 1].id] : [];
      return {
        id: phase.id,
        name: phase.title,
        durationDays,
        predecessorIds: predecessors,
        pathOverride: phase.pathOverride || "AUTO",
      };
    });

    const pertResults = calculatePertNetwork(rawActivities);

    // Transaction to lock baseline and create PERT nodes
    await db.$transaction([
      db.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.BASELINE_LOCKED,
          baselineLocked: true,
          baselineLockedAt: new Date(),
        },
      }),
      db.pertNode.deleteMany({
        where: { projectId },
      }),
      db.pertNode.createMany({
        data: pertResults.map((node) => ({
          projectId,
          phaseId: node.id,
          activityName: node.name,
          durationDays: node.durationDays,
          earliestStart: node.earliestStart,
          earliestFinish: node.earliestFinish,
          latestStart: node.latestStart,
          latestFinish: node.latestFinish,
          slack: node.slack,
          isCritical: node.isCritical,
          pathOverride: node.pathOverride,
          predecessors: JSON.stringify(node.predecessorIds),
        })),
      }),
    ]);

    // Log communication audit record for baseline lock
    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: "CONTRACTOR",
          subject: "[WBS Baseline Locked] Project Baseline Officially Locked",
          message: `Project baseline has been approved and officially locked by ${user.name || user.role} (${user.role}). WBS execution phase has started.`,
        },
      });
    } catch (e) {}

    // Notifications: baseline locked
    try {
      const proj = await db.project.findUnique({ where: { id: projectId }, select: { title: true } });
      await notifyByRoles(["CONTRACTOR"], {
        title: "\ud83d\udd12 Project Baseline Locked — Execution Can Begin",
        message: `Project '${proj?.title}' baseline has been locked. All phases are approved and execution can now commence.`,
        projectId,
      }, user.id);
      await notifyByRoles(["SITE_ENGINEER"], {
        title: "\ud83d\udd12 Baseline Locked — Site Verification Active",
        message: `Project '${proj?.title}' baseline is now locked. Sub-stage site verification can begin.`,
        projectId,
      }, user.id);
      await notifyByRoles(["FINANCE_OFFICER"], {
        title: "\ud83d\udd12 Baseline Locked — Payment Processing Active",
        message: `Project '${proj?.title}' baseline is locked. Payment claims can now be processed upon milestone approvals.`,
        projectId,
      }, user.id);
      await notifyByRoles(["MANAGEMENT"], {
        title: "\ud83d\udd12 Project Execution Commenced",
        message: `Project '${proj?.title}' baseline is locked and execution has commenced.`,
        projectId,
      }, user.id);
      await notifyByRoles(["ADMIN", "NODAL_OFFICER"], {
        title: "\ud83d\udd12 Baseline Locked",
        message: `Project '${proj?.title}' baseline has been locked successfully. PERT network generated.`,
        projectId,
      }, user.id);
    } catch (_) {}

    return NextResponse.json({
      message: "Baseline locked and PERT network generated successfully.",
      pertNodes: pertResults,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to lock baseline" }, { status: 500 });
  }
}
