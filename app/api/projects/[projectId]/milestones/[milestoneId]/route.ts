import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { can } from "@/lib/rbac";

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

    if (body.verifiedBySiteEng !== undefined || body.siteEngRemarks) {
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

    const updateData: any = {};
    if (body.title) updateData.title = body.title.trim();
    if (body.description !== undefined) updateData.description = body.description ? body.description.trim() : null;
    if (body.plannedDate) updateData.plannedDate = new Date(body.plannedDate);
    if (body.status) updateData.status = body.status;
    if (body.actualDate) updateData.actualDate = new Date(body.actualDate);
    
    // Site Engineer verification fields
    if (body.verifiedBySiteEng !== undefined) {
      updateData.verifiedBySiteEng = body.verifiedBySiteEng;
      updateData.siteEngVerifiedAt = body.verifiedBySiteEng ? new Date() : null;
    }
    if (body.siteEngRemarks !== undefined) {
      updateData.siteEngRemarks = body.siteEngRemarks;
    }

    // Direct Approval override by Nodal Officer / System Admin (with or without Site Engineer)
    if (body.directApprovalWithoutSiteEng && isNodalOrAdmin) {
      updateData.verifiedBySiteEng = true;
      updateData.siteEngVerifiedAt = new Date();
      updateData.siteEngRemarks = body.siteEngRemarks || "Direct approval override by Nodal Officer / System Admin";
      updateData.status = "APPROVED";
    }

    const milestone = await db.milestone.update({
      where: { id: milestoneId },
      data: updateData,
    });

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
            siteVerified: Boolean(milestone.verifiedBySiteEng),
            status: milestone.verifiedBySiteEng ? "ELIGIBLE" : "PENDING_APPROVAL",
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
      if (allDone && allPhaseMilestones.length > 0) {
        await db.phase.update({
          where: { id: milestone.phaseId },
          data: {
            status: "COMPLETED",
            actualEnd: new Date(),
          },
        });
      }
    }

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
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

    const allowedRoles = ["CONTRACTOR", "NODAL_OFFICER", "ADMIN"];
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: "Access denied. Only Contractor, Nodal Officer, or Admin can delete sub-stages." },
        { status: 403 }
      );
    }

    const { projectId, milestoneId } = await params;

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
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    return NextResponse.json({ message: "Sub-stage removed successfully" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete sub-stage" }, { status: 500 });
  }
}
