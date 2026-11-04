import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { can } from "@/lib/rbac";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; milestoneId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { projectId, milestoneId } = await params;
    const body = await req.json();

    // Check role authorization
    const isSiteEng = can(user.role, "verifySite");
    const isNodalOrAdmin = can(user.role, "approveMilestone") || user.role === "ADMIN";
    const isAuthorizedForSubStage = user.role === "CONTRACTOR" || user.role === "NODAL_OFFICER" || user.role === "ADMIN";

    if (body.status === "PENDING" || body.status === "IN_PROGRESS" || body.status === "COMPLETED") {
      if (!isAuthorizedForSubStage) {
        return NextResponse.json(
          { error: "Access denied. Only Contractor, Nodal Officer, or Admin can update sub-stage execution status." },
          { status: 403 }
        );
      }
    }

    if (body.verifiedBySiteEng !== undefined) {
      if (!isSiteEng && !isNodalOrAdmin) {
        return NextResponse.json(
          { error: "Access denied. Only Site Engineers can perform physical site verification." },
          { status: 403 }
        );
      }
    }

    if ((body.status === "APPROVED" || body.status === "REJECTED" || body.status === "PENDING_REVISION") && !isNodalOrAdmin) {
      return NextResponse.json(
        { error: "Access denied. Only Nodal Officers or System Admins can approve or reject sub-stage steps." },
        { status: 403 }
      );
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: {
        baselineLocked: true,
        assignedUsers: {
          select: { userId: true, role: true },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN" || user.role === "MANAGEMENT";
    const hasAssignedUsers = (project.assignedUsers?.length || 0) > 0;
    const isAssignedNodal = user.role === "NODAL_OFFICER" && project.assignedUsers?.some(
      (au) => au.userId === user.id && (au.role === "NODAL_OFFICER" || au.role.includes("NODAL"))
    );
    const canManageSubStageStructure = isAdmin || isAssignedNodal || (!hasAssignedUsers && user.role === "NODAL_OFFICER");

    const isStructuralSubStageEdit = Boolean(
      body.title !== undefined ||
      body.plannedDate !== undefined ||
      body.amount !== undefined ||
      body.weightage !== undefined ||
      body.isGateMilestone !== undefined ||
      body.isTriggerForPayment !== undefined
    );

    if (isStructuralSubStageEdit && !canManageSubStageStructure) {
      return NextResponse.json(
        { error: "Access denied. Only the assigned Nodal Officer for this project or System Admin can edit sub-stage terms." },
        { status: 403 }
      );
    }

    const isExecutionOrApproval =
      body.status === "SUBMITTED" ||
      body.status === "IN_PROGRESS" ||
      body.status === "COMPLETED" ||
      body.status === "APPROVED" ||
      body.status === "REJECTED" ||
      body.actualDate !== undefined;

    if (isExecutionOrApproval && !project?.baselineLocked) {
      return NextResponse.json(
        { error: "Cannot submit or approve sub-stage: Project baseline schedule must be agreed and locked first." },
        { status: 400 }
      );
    }

    const existingMilestone = await db.milestone.findUnique({
      where: { id: milestoneId },
      include: {
        phase: {
          select: { id: true, phaseValue: true, title: true },
        },
      },
    });

    if (!existingMilestone) {
      return NextResponse.json({ error: "Sub-stage milestone not found" }, { status: 404 });
    }

    const updateData: any = {};
    if (body.title) updateData.title = body.title.trim();
    if (body.description !== undefined) {
      updateData.description = body.description && body.description.trim() ? body.description.trim() : null;
    }
    if (body.plannedDate) updateData.plannedDate = new Date(body.plannedDate);
    if (body.status) updateData.status = body.status;
    if (body.actualDate) updateData.actualDate = new Date(body.actualDate);

    if (body.amount !== undefined) {
      if (body.amount === null || body.amount === "") {
        updateData.amount = null;
      } else {
        const amtNum = parseFloat(body.amount);
        if (isNaN(amtNum) || amtNum < 0) {
          return NextResponse.json({ error: "Sub-stage cost must be a non-negative number." }, { status: 400 });
        }

        if (amtNum > 0) {
          const phaseBudget = existingMilestone.phase?.phaseValue ?? 0;
          if (phaseBudget <= 0) {
            return NextResponse.json(
              {
                error: `Cannot assign cost of ₹${amtNum.toLocaleString("en-IN")} because phase '${existingMilestone.phase?.title}' has a valuation of ₹0. Please configure the phase valuation budget first.`,
              },
              { status: 400 }
            );
          }

          const sisterMilestones = await db.milestone.findMany({
            where: {
              phaseId: existingMilestone.phaseId,
              id: { not: milestoneId },
            },
            select: { amount: true },
          });
          const otherTotal = sisterMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);
          const remainingPhaseBudget = Math.max(0, phaseBudget - otherTotal);

          if (otherTotal + amtNum > phaseBudget) {
            return NextResponse.json(
              {
                error: `Sub-stage cost of ₹${amtNum.toLocaleString("en-IN")} exceeds the phase valuation of ₹${phaseBudget.toLocaleString("en-IN")}. Available unallocated budget for this phase is ₹${remainingPhaseBudget.toLocaleString("en-IN")}.`,
              },
              { status: 400 }
            );
          }
        }

        updateData.amount = amtNum;
      }
    }

    if (body.weightage !== undefined) {
      if (body.weightage === null || body.weightage === "") {
        updateData.weightage = null;
      } else {
        const wtNum = parseFloat(body.weightage);
        if (isNaN(wtNum) || wtNum < 0) {
          return NextResponse.json({ error: "Weightage must be a non-negative number." }, { status: 400 });
        }

        if (wtNum > 0) {
          const sisterMilestones = await db.milestone.findMany({
            where: {
              phaseId: existingMilestone.phaseId,
              id: { not: milestoneId },
            },
            select: { weightage: true },
          });
          const otherWtTotal = sisterMilestones.reduce((sum, m) => sum + (m.weightage || 0), 0);
          const remainingWeightage = Math.max(0, 100 - otherWtTotal);

          if (otherWtTotal + wtNum > 100) {
            return NextResponse.json(
              {
                error: `Sub-stage weightage of ${wtNum}% exceeds the 100% total limit for this phase. Available weightage: ${remainingWeightage}%.`,
              },
              { status: 400 }
            );
          }
        }

        updateData.weightage = wtNum;
      }
    }

    if (body.isGateMilestone !== undefined) updateData.isGateMilestone = Boolean(body.isGateMilestone);
    if (body.isTriggerForPayment !== undefined) updateData.isTriggerForPayment = Boolean(body.isTriggerForPayment);
    
    // Site Engineer verification fields (field inspection logging - does not mutate phase/stage approval status)
    if (body.verifiedBySiteEng !== undefined) {
      updateData.verifiedBySiteEng = body.verifiedBySiteEng;
      updateData.siteEngVerifiedAt = new Date();
    }
    if (body.siteEngRemarks !== undefined) {
      updateData.siteEngRemarks = body.siteEngRemarks;
    }

    // Auto-verify Site Check when milestone is APPROVED by Nodal Officer / Admin
    if (body.status === "APPROVED") {
      updateData.verifiedBySiteEng = true;
      if (!updateData.siteEngVerifiedAt) {
        updateData.siteEngVerifiedAt = new Date();
      }
    }

    const updaterName = user.name || user.email || user.role;
    updateData.updatedById = user.id;
    updateData.updatedByName = updaterName;
    updateData.updatedByRole = user.role;

    const milestone = await db.milestone.update({
      where: { id: milestoneId },
      data: updateData,
    });

    // Communication audit record: site inspection verification or milestone approval
    try {
      if (body.verifiedBySiteEng !== undefined && body.verifiedBySiteEng) {
        await db.communication.create({
          data: {
            projectId,
            senderId: user.id,
            recipientRole: "NODAL_OFFICER",
            subject: `[Site Inspection] Sub-stage '${milestone.title}' Verified on Site`,
            message: `Physical on-site inspection verified and cleared by ${user.name || user.role} (${user.role}). Inspection Remarks: ${body.siteEngRemarks || "Site conditions and physical execution verified and confirmed."}`,
          },
        });
      }
      if (body.status === "APPROVED") {
        await db.communication.create({
          data: {
            projectId,
            senderId: user.id,
            recipientRole: "CONTRACTOR",
            subject: `[Sub-stage Approval] '${milestone.title}' Approved`,
            message: `Sub-stage '${milestone.title}' was formally reviewed and approved by ${user.name || user.role} (${user.role}). Milestone execution status cleared.`,
          },
        });
      } else if (body.status === "REJECTED" || body.status === "PENDING_REVISION") {
        await db.communication.create({
          data: {
            projectId,
            senderId: user.id,
            recipientRole: "CONTRACTOR",
            subject: `[Sub-stage Revision Requested] '${milestone.title}'`,
            message: `Sub-stage '${milestone.title}' was returned for revision by ${user.name || user.role} (${user.role}). Remarks: ${body.siteEngRemarks || "Please make required corrections and re-submit."}`,
          },
        });
      }
    } catch (_) {}

    // Check if linked payment becomes eligible upon approval
    if (body.status === "APPROVED" || body.status === "COMPLETED") {
      const linkedPayments = await db.payment.findMany({
        where: { milestoneId },
      });
      for (const p of linkedPayments) {
        await db.payment.update({
          where: { id: p.id },
          data: {
            milestoneApproved: true,
            siteVerified: Boolean(milestone.verifiedBySiteEng || body.status === "APPROVED"),
            status: (milestone.verifiedBySiteEng || body.status === "APPROVED") ? "ELIGIBLE" : "PENDING_APPROVAL",
          },
        });
      }

      // Check if all sub-stages in parent phase are completed/approved
      const allPhaseMilestones = await db.milestone.findMany({
        where: { phaseId: milestone.phaseId },
      });
      const allDone = allPhaseMilestones.every(
        (m) => m.status === "COMPLETED" || m.status === "APPROVED"
      );
      const allApproved = allPhaseMilestones.every((m) => m.status === "APPROVED");

      if (allDone && allPhaseMilestones.length > 0) {
        await db.phase.update({
          where: { id: milestone.phaseId },
          data: {
            status: allApproved ? "APPROVED" : "COMPLETED",
            gateApproved: allApproved ? true : undefined,
            actualEnd: new Date(),
          },
        });
      }
    }

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    // Notifications: milestone / sub-stage status updates
    try {
      const projTitle = (await db.project.findUnique({ where: { id: projectId }, select: { title: true } }))?.title || projectId;
      const mTitle = milestone.title;

      if (body.verifiedBySiteEng !== undefined && body.verifiedBySiteEng) {
        await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
          title: "🔍 Sub-stage Site Verified",
          message: `Site Engineer verified sub-stage '${mTitle}' on-site for project '${projTitle}'.`,
          projectId,
        }, user.id);
        await notifyByRoles(["CONTRACTOR"], {
          title: "✅ Site Verification Logged",
          message: `Sub-stage '${mTitle}' in project '${projTitle}' verified on-site by Site Engineer.`,
          projectId,
        }, user.id);
      }

      if (body.status === "APPROVED") {
        await notifyByRoles(["CONTRACTOR"], {
          title: "✅ Sub-stage Approved",
          message: `Sub-stage '${mTitle}' in project '${projTitle}' has been approved by JKSPDC.`,
          projectId,
        }, user.id);
        await notifyByRoles(["SITE_ENGINEER"], {
          title: "Sub-stage Approved",
          message: `Sub-stage '${mTitle}' in project '${projTitle}' marked as approved.`,
          projectId,
        }, user.id);
        await notifyByRoles(["MANAGEMENT", "ADMIN"], {
          title: "Sub-stage Approved",
          message: `Sub-stage '${mTitle}' approved in project '${projTitle}' by ${user.name || user.role}.`,
          projectId,
        }, user.id);

        if (milestone.isTriggerForPayment || milestone.amount) {
          await notifyByRoles(["FINANCE_OFFICER"], {
            title: "🔔 Payment Eligible Sub-stage Approved",
            message: `Payment-triggering sub-stage '${mTitle}' in '${projTitle}' has been approved. Payment claim is now eligible.`,
            projectId,
          }, user.id);
        }
      } else if (body.status === "REJECTED" || body.status === "PENDING_REVISION") {
        await notifyByRoles(["CONTRACTOR"], {
          title: "🔄 Sub-stage Revision Requested",
          message: `Sub-stage '${mTitle}' in '${projTitle}' requires revision. Remarks: ${body.siteEngRemarks || "Please review & re-submit."}`,
          projectId,
        }, user.id);
      } else if (body.status === "COMPLETED" || body.status === "IN_PROGRESS") {
        await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
          title: "📌 Sub-stage Progress Update",
          message: `Sub-stage '${mTitle}' in '${projTitle}' marked as ${body.status} by ${user.name || user.role}.`,
          projectId,
        }, user.id);
        if (body.status === "COMPLETED") {
          await notifyByRoles(["SITE_ENGINEER"], {
            title: "🔍 Site Verification Needed",
            message: `Sub-stage '${mTitle}' in '${projTitle}' marked complete by Contractor. Ready for site inspection.`,
            projectId,
          }, user.id);
        }
      }
    } catch (_) {}

    return NextResponse.json(milestone);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update milestone" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; milestoneId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { projectId, milestoneId } = await params;

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: {
        baselineLocked: true,
        assignedUsers: {
          select: { userId: true, role: true },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN" || user.role === "MANAGEMENT";
    const hasAssignedUsers = (project.assignedUsers?.length || 0) > 0;
    const isAssignedNodal = user.role === "NODAL_OFFICER" && project.assignedUsers?.some(
      (au) => au.userId === user.id && (au.role === "NODAL_OFFICER" || au.role.includes("NODAL"))
    );

    // Only Admin or the assigned Nodal Officer of this project can delete sub-stages
    if (!isAdmin && !(isAssignedNodal || (!hasAssignedUsers && user.role === "NODAL_OFFICER"))) {
      return NextResponse.json(
        { error: "Access denied. Only the assigned Nodal Officer for this project or System Admin can delete sub-stages." },
        { status: 403 }
      );
    }

    if (project?.baselineLocked) {
      return NextResponse.json(
        { error: "Project baseline is locked. Sub-stages cannot be deleted unless unlocked by Nodal Officer." },
        { status: 403 }
      );
    }

    const milestone = await db.milestone.findUnique({ where: { id: milestoneId }, select: { title: true } });
    const deleterName = user.name || user.email || user.role;

    // Safely unlink relations before deleting milestone
    await db.payment.updateMany({
      where: { milestoneId },
      data: { milestoneId: null },
    });
    await db.delayAnalytics.updateMany({
      where: { milestoneId },
      data: { milestoneId: null },
    });

    await db.milestone.delete({
      where: { id: milestoneId },
    });

    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: "ALL",
          subject: `Sub-stage Deleted: ${milestone?.title || milestoneId}`,
          message: `${deleterName} (${user.role.replace(/_/g, " ")}) removed sub-stage '${milestone?.title || milestoneId}'.`,
        },
      });
    } catch (_) {}

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    return NextResponse.json({ message: "Sub-stage removed successfully" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete sub-stage" }, { status: 500 });
  }
}
