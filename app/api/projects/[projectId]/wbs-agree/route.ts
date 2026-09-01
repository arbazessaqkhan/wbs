import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { ProjectStatus, PhaseStatus } from "@prisma/client";
import { notifyByRoles, notifyUser } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isContractor = user.role === "CONTRACTOR";
    const isNodalOrAdmin = user.role === "NODAL_OFFICER" || user.role === "ADMIN";

    if (!isContractor && !isNodalOrAdmin) {
      return NextResponse.json(
        { error: "Access denied. Only Contractor, Nodal Officer, or Admin can participate in WBS Baseline Agreement." },
        { status: 403 }
      );
    }

    const { projectId } = await params;
    const body = await req.json();
    const { agreed, feedback, lockBaselineNow } = body;

    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        phases: {
          orderBy: { sequenceOrder: "asc" },
          include: { milestones: true },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Helper to safely sync boolean columns in DB without crashing cached Prisma Clients
    const syncDbFlags = async (contractorAgreed: boolean, nodalAgreed: boolean) => {
      try {
        await db.$executeRawUnsafe(
          `UPDATE "Project" SET "wbsContractorAgreed" = ?, "wbsNodalAgreed" = ? WHERE "id" = ?`,
          contractorAgreed ? 1 : 0,
          nodalAgreed ? 1 : 0,
          projectId
        );
      } catch (e) {
        // Safe fallback if column isn't present in older DB versions
      }
    };

    const currentNodalAgreed = Boolean(
      (project as any).wbsNodalAgreed ||
      project.wbsStatus === "NODAL_AGREED" ||
      project.wbsStatus === "BOTH_AGREED" ||
      project.wbsStatus === "AGREED_AND_LOCKED"
    );

    const currentContractorAgreed = Boolean(
      (project as any).wbsContractorAgreed ||
      project.wbsStatus === "CONTRACTOR_AGREED" ||
      project.wbsStatus === "BOTH_AGREED" ||
      project.wbsStatus === "AGREED_AND_LOCKED"
    );

    // Helper to log a permanent Communication message record for the audit log history
    const logWbsCommunication = async (subject: string, msg: string) => {
      try {
        await db.communication.create({
          data: {
            projectId,
            senderId: user.id,
            recipientRole: isContractor ? "NODAL_OFFICER" : "CONTRACTOR",
            subject,
            message: msg,
          },
        });
      } catch (e) {
        console.error("Communication log creation error:", e);
      }
    };

    // CONTRACTOR SIGN-OFF WORKFLOW
    if (isContractor) {
      if (agreed) {
        const nextWbsStatus = currentNodalAgreed ? "BOTH_AGREED" : "CONTRACTOR_AGREED";
        const remarkMsg = feedback || "Contractor signed & agreed to WBS schedule baseline.";
        const updatedProject = await db.project.update({
          where: { id: projectId },
          data: {
            wbsStatus: nextWbsStatus,
            wbsSubmittedAt: new Date(),
            wbsFeedback: remarkMsg,
          },
        });

        await syncDbFlags(true, currentNodalAgreed);
        await logWbsCommunication("[WBS Agreement] Contractor Signed & Agreed to WBS Schedule Baseline", remarkMsg);

        // Notify Nodal/Admin — action required
        try {
          await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
            title: "\ud83d\udd14 Contractor Signed WBS — Awaiting Your Approval",
            message: `Contractor has signed and agreed to the WBS baseline for '${project.title}'. Please review and approve to proceed with baseline locking.`,
            projectId,
          }, user.id);
          // Confirm to contractor themselves
          await notifyUser(user.id, {
            title: "\u2705 WBS Agreement Recorded",
            message: `Your WBS sign-off has been recorded for '${project.title}'. Awaiting Nodal Officer approval.`,
            projectId,
          });
        } catch (_) {}

        return NextResponse.json({
          message: "Contractor agreement & sign-off recorded successfully.",
          project: { ...updatedProject, wbsContractorAgreed: true, wbsNodalAgreed: currentNodalAgreed },
        });
      } else {
        // Contractor disagrees → also reset Nodal/Admin approval so both sides must re-confirm
        const remarkMsg = feedback || "Contractor requested WBS schedule revisions.";
        const updatedProject = await db.project.update({
          where: { id: projectId },
          data: {
            wbsStatus: "CONTRACTOR_REVISION_REQUESTED",
            wbsFeedback: remarkMsg,
          },
        });

        // Reset BOTH flags — nodal/admin must re-approve after contractor revises & re-signs
        await syncDbFlags(false, false);
        await logWbsCommunication("[WBS Agreement] Contractor Requested Schedule Revision", remarkMsg);

        // Notify Nodal/Admin of revision request
        try {
          await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
            title: "\ud83d\udd01 WBS Revision Requested by Contractor",
            message: `Contractor has requested revisions to the WBS schedule for '${project.title}': "${remarkMsg}". Both sign-offs have been reset.`,
            projectId,
          }, user.id);
        } catch (_) {}

        return NextResponse.json({
          message: "Contractor schedule revision request recorded. Nodal/Admin approval also reset.",
          project: { ...updatedProject, wbsContractorAgreed: false, wbsNodalAgreed: false },
        });
      }
    }

    // NODAL OFFICER / ADMIN APPROVAL & LOCK WORKFLOW
    if (isNodalOrAdmin) {
      if (agreed) {
        if (lockBaselineNow) {
          // Explicit baseline lock requested
          const remarkMsg = feedback || "WBS baseline approved & agreed by Nodal Officer / Admin. Baseline Locked.";
          const updatedProject = await db.project.update({
            where: { id: projectId },
            data: {
              wbsStatus: "AGREED_AND_LOCKED",
              wbsFeedback: remarkMsg,
              baselineLocked: true,
              baselineLockedAt: new Date(),
              status: ProjectStatus.BASELINE_LOCKED,
            },
          });

          await syncDbFlags(currentContractorAgreed, true);
          await logWbsCommunication("[WBS Agreement] Dual Agreement Achieved & Baseline Locked by Admin/Nodal", remarkMsg);

          // Update all phases to APPROVED
          await db.phase.updateMany({
            where: { projectId },
            data: {
              status: PhaseStatus.APPROVED,
              gateApproved: true,
            },
          });

          // Recalculate CPM / PERT network
          const { recalculateProjectCpm } = await import("@/lib/cpm");
          await recalculateProjectCpm(projectId);

          // Notify ALL roles: baseline locked
          try {
            await notifyByRoles(["CONTRACTOR"], {
              title: "\ud83d\udd12 WBS Baseline Locked — Execution Can Begin",
              message: `Dual WBS agreement achieved for '${project.title}'. Baseline is now locked and project execution can commence.`,
              projectId,
            }, user.id);
            await notifyByRoles(["SITE_ENGINEER"], {
              title: "\ud83d\udd12 Baseline Locked — Site Verification Active",
              message: `Project '${project.title}' baseline is locked. Sub-stage site verification can begin.`,
              projectId,
            }, user.id);
            await notifyByRoles(["FINANCE_OFFICER"], {
              title: "\ud83d\udd12 Baseline Locked — Payment Processing Active",
              message: `Project '${project.title}' baseline is locked. Payment claims can now be processed upon milestone approvals.`,
              projectId,
            }, user.id);
            await notifyByRoles(["MANAGEMENT"], {
              title: "\ud83d\udd12 Project Execution Commenced",
              message: `Dual WBS agreement achieved for '${project.title}'. Execution phase has started.`,
              projectId,
            }, user.id);
            await notifyByRoles(["ADMIN"], {
              title: "\ud83d\udd12 WBS Baseline Locked",
              message: `Baseline locked for '${project.title}' by ${user.name || user.role}. PERT network recalculated.`,
              projectId,
            }, user.id);
          } catch (_) {}

          return NextResponse.json({
            message: "Dual agreement established and baseline locked successfully!",
            project: { ...updatedProject, wbsContractorAgreed: currentContractorAgreed, wbsNodalAgreed: true },
          });
        } else {
          // Mark Nodal Officer Agreed (DO NOT lock baseline automatically)
          const nextWbsStatus = currentContractorAgreed ? "BOTH_AGREED" : "NODAL_AGREED";
          const remarkMsg = feedback || "Nodal Officer / Admin agreed to WBS schedule baseline.";
          const updatedProject = await db.project.update({
            where: { id: projectId },
            data: {
              wbsStatus: nextWbsStatus,
              wbsFeedback: remarkMsg,
            },
          });

          await syncDbFlags(currentContractorAgreed, true);
          await logWbsCommunication("[WBS Agreement] Nodal Officer / Admin Approved WBS Schedule Baseline", remarkMsg);

          // Notify contractor to sign if not yet done
          try {
            await notifyByRoles(["CONTRACTOR"], {
              title: "\ud83d\udd14 WBS Approved by JKSPDC — Your Sign-off Required",
              message: `JKSPDC Nodal Officer has approved the WBS schedule for '${project.title}'. Please sign your agreement to proceed.`,
              projectId,
            }, user.id);
            await notifyByRoles(["ADMIN"], {
              title: "WBS Approved by Nodal Officer",
              message: `Nodal Officer approved WBS for '${project.title}'. Contractor sign-off ${currentContractorAgreed ? "also received" : "still pending"}.`,
              projectId,
            }, user.id);
          } catch (_) {}

          return NextResponse.json({
            message: "Nodal Officer / Admin agreement recorded successfully.",
            project: { ...updatedProject, wbsContractorAgreed: currentContractorAgreed, wbsNodalAgreed: true },
          });
        }
      } else {
        // Admin/N.O disagrees → also reset Contractor sign-off so contractor must revise and re-sign
        const remarkMsg = feedback || "Revisions required for WBS timeline.";
        const updatedProject = await db.project.update({
          where: { id: projectId },
          data: {
            wbsStatus: "NODAL_REVISION_REQUESTED",
            wbsFeedback: remarkMsg,
            baselineLocked: false,
          },
        });

        // Reset BOTH flags — contractor must re-sign after making revisions
        await syncDbFlags(false, false);
        await logWbsCommunication("[WBS Agreement] Nodal Officer / Admin Requested Schedule Revision", remarkMsg);

        await db.phase.updateMany({
          where: { projectId },
          data: { status: PhaseStatus.PENDING_REVISION },
        });

        // Notify contractor — action required
        try {
          await notifyByRoles(["CONTRACTOR"], {
            title: "\ud83d\udd14 WBS Revision Required by JKSPDC",
            message: `JKSPDC has requested WBS schedule revisions for '${project.title}': "${remarkMsg}". Please revise and re-submit.`,
            projectId,
          }, user.id);
          await notifyByRoles(["ADMIN"], {
            title: "WBS Revision Requested",
            message: `Nodal Officer requested WBS revision for '${project.title}'. Contractor must re-sign after revisions.`,
            projectId,
          }, user.id);
        } catch (_) {}

        return NextResponse.json({
          message: "WBS revision request sent to contractor. Contractor sign-off also reset — contractor must revise and re-sign.",
          project: { ...updatedProject, wbsContractorAgreed: false, wbsNodalAgreed: false },
        });
      }
    }

    return NextResponse.json({ error: "Invalid role or request" }, { status: 400 });
  } catch (error: any) {
    console.error("WBS Agree API Error:", error);
    return NextResponse.json({ error: error.message || "Failed to process WBS review" }, { status: 500 });
  }
}
