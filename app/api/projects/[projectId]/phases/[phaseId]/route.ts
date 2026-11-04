import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canStartPhaseExecution } from "@/lib/state-machine";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; phaseId: string }> }
) {
  try {
    const { phaseId } = await params;
    const phase = await db.phase.findUnique({
      where: { id: phaseId },
      include: {
        milestones: {
          orderBy: { plannedDate: "asc" },
        },
        documents: {
          include: {
            uploadedBy: { select: { id: true, name: true, role: true } },
          },
        },
        delayAnalytics: true,
      },
    });

    if (!phase) {
      return NextResponse.json({ error: "Phase not found" }, { status: 404 });
    }

    return NextResponse.json(phase);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch phase" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; phaseId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { projectId, phaseId } = await params;
    const body = await req.json();

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: {
        baselineLocked: true,
        contractValue: true,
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
    const canManagePhaseStructure = isAdmin || isAssignedNodal || (!hasAssignedUsers && user.role === "NODAL_OFFICER");

    const isStructuralUpdate = Boolean(
      body.title !== undefined ||
      body.plannedStart !== undefined ||
      body.plannedEnd !== undefined ||
      body.isGatePhase !== undefined ||
      body.pathOverride !== undefined ||
      body.phaseValue !== undefined ||
      body.customLdPercentage !== undefined ||
      body.ldCalculationBasis !== undefined ||
      body.type !== undefined
    );

    if (isStructuralUpdate && !canManagePhaseStructure) {
      return NextResponse.json(
        { error: "Access denied. Only the assigned Nodal Officer for this project or System Admin can modify phase definitions or LD terms." },
        { status: 403 }
      );
    }

    if (project?.baselineLocked && (body.title || body.plannedStart || body.plannedEnd || body.isGatePhase || body.pathOverride)) {
      return NextResponse.json(
        { error: "Project baseline is locked. Baseline schedule modification is disabled unless unlocked by Nodal Officer or System Admin." },
        { status: 403 }
      );
    }

    const phase = await db.phase.findUnique({ where: { id: phaseId } });
    if (!phase) {
      return NextResponse.json({ error: "Phase not found" }, { status: 404 });
    }

    // Role enforcement: Allow CONTRACTOR, NODAL_OFFICER, and ADMIN to update phase execution status
    if (body.status || body.actualStart || body.actualEnd) {
      const isAuthorized = user.role === "CONTRACTOR" || user.role === "NODAL_OFFICER" || user.role === "ADMIN";
      
      if (!isAuthorized) {
        return NextResponse.json(
          { error: "Access denied. Only Contractor, Nodal Officer, or Admin can update phase progress status." },
          { status: 403 }
        );
      }

      // Execution status updates (SUBMITTED, STARTED, IN_PROGRESS, COMPLETED, APPROVED, gateApproved, actual dates) require baseline to be locked
      const isExecutionOrApproval =
        body.status === "SUBMITTED" ||
        body.status === "STARTED" ||
        body.status === "IN_PROGRESS" ||
        body.status === "COMPLETED" ||
        body.status === "APPROVED" ||
        body.status === "REJECTED" ||
        body.gateApproved !== undefined ||
        body.actualStart !== undefined ||
        body.actualEnd !== undefined;

      if (isExecutionOrApproval && !project?.baselineLocked) {
        return NextResponse.json(
          { error: "Cannot submit or approve phase works: Project baseline schedule must be agreed and locked first." },
          { status: 400 }
        );
      }
    }

    // Gate enforcement check if starting execution (IN_PROGRESS, COMPLETED, APPROVED or setting actualStart)
    if (body.status === "IN_PROGRESS" || body.status === "COMPLETED" || body.status === "APPROVED" || body.actualStart) {
      const precedingGatePhase = await db.phase.findFirst({
        where: {
          projectId,
          sequenceOrder: { lt: phase.sequenceOrder },
          isGatePhase: true,
          status: { notIn: ["COMPLETED", "APPROVED"] },
          gateApproved: false,
        },
        orderBy: { sequenceOrder: "asc" },
      });

      if (precedingGatePhase) {
        const gateCheck = canStartPhaseExecution(phase.title, {
          title: precedingGatePhase.title,
          sequenceOrder: precedingGatePhase.sequenceOrder,
          status: precedingGatePhase.status,
          isGatePhase: true,
          gateApproved: precedingGatePhase.gateApproved,
        });

        if (!gateCheck.allowed) {
          return NextResponse.json({ error: gateCheck.reason }, { status: 403 });
        }
      }
    }

    // Sub-stage step completion enforcement: Phase cannot be COMPLETED unless all its sub-stages are completed
    if (body.status === "COMPLETED" || body.status === "APPROVED") {
      const incompleteMilestones = await db.milestone.findMany({
        where: {
          phaseId,
          status: { notIn: ["COMPLETED", "APPROVED"] },
        },
      });

      if (incompleteMilestones.length > 0) {
        return NextResponse.json(
          {
            error: `Cannot mark phase as ${body.status}. There are ${incompleteMilestones.length} incomplete sub-stage step(s) in this phase. All sub-stages must be completed first.`,
          },
          { status: 400 }
        );
      }
    }

    const updateData: any = {};
    if (body.title) updateData.title = body.title;
    if (body.status) updateData.status = body.status;
    if (body.nextResponsibleRole) updateData.nextResponsibleRole = body.nextResponsibleRole;

    if (body.plannedStart) updateData.plannedStart = new Date(body.plannedStart);
    if (body.plannedEnd) updateData.plannedEnd = new Date(body.plannedEnd);

    if (body.actualStart) updateData.actualStart = new Date(body.actualStart);
    if (body.actualEnd) updateData.actualEnd = new Date(body.actualEnd);

    // REQUIREMENT 4: 3-Party Independent Proposed Timelines
    if (body.contractorStart) updateData.contractorStart = new Date(body.contractorStart);
    if (body.contractorEnd) updateData.contractorEnd = new Date(body.contractorEnd);

    if (body.nodalStart) updateData.nodalStart = new Date(body.nodalStart);
    if (body.nodalEnd) updateData.nodalEnd = new Date(body.nodalEnd);

    if (body.adminStart) updateData.adminStart = new Date(body.adminStart);
    if (body.adminEnd) updateData.adminEnd = new Date(body.adminEnd);

    if (body.remarks !== undefined) updateData.remarks = body.remarks;
    if (body.gateApproved !== undefined) updateData.gateApproved = body.gateApproved;
    if (body.isGatePhase !== undefined) updateData.isGatePhase = body.isGatePhase;
    if (body.pathOverride !== undefined) updateData.pathOverride = body.pathOverride;

    if (body.customLdPercentage !== undefined) updateData.customLdPercentage = body.customLdPercentage !== null ? parseFloat(body.customLdPercentage) : null;
    if (body.ldCalculationBasis !== undefined) updateData.ldCalculationBasis = body.ldCalculationBasis;
    
    if (body.phaseValue !== undefined) {
      if (body.phaseValue === null || body.phaseValue === "") {
        updateData.phaseValue = null;
      } else {
        const newPhaseVal = parseFloat(body.phaseValue);
        if (isNaN(newPhaseVal) || newPhaseVal < 0) {
          return NextResponse.json({ error: "Phase valuation must be a non-negative number." }, { status: 400 });
        }

        const contractVal = project?.contractValue ?? 0;
        if (contractVal > 0 && newPhaseVal > 0) {
          const otherPhases = await db.phase.findMany({
            where: { projectId, id: { not: phaseId } },
            select: { phaseValue: true },
          });
          const otherAllocated = otherPhases.reduce((sum, p) => sum + (p.phaseValue || 0), 0);
          const remainingBudget = Math.max(0, contractVal - otherAllocated);

          if (otherAllocated + newPhaseVal > contractVal) {
            return NextResponse.json(
              {
                error: `Phase valuation of ₹${newPhaseVal.toLocaleString("en-IN")} exceeds the total project contract value of ₹${contractVal.toLocaleString("en-IN")}. Available unallocated budget for this phase is ₹${remainingBudget.toLocaleString("en-IN")}.`,
              },
              { status: 400 }
            );
          }
        }

        // Check if existing sub-stages in this phase exceed the new proposed valuation
        const existingMilestones = await db.milestone.findMany({
          where: { phaseId },
          select: { amount: true },
        });
        const currentMilestonesTotal = existingMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);
        if (currentMilestonesTotal > newPhaseVal) {
          return NextResponse.json(
            {
              error: `Cannot reduce phase valuation to ₹${newPhaseVal.toLocaleString("en-IN")} because existing sub-stages already sum to ₹${currentMilestonesTotal.toLocaleString("en-IN")}. Please adjust sub-stage costs first.`,
            },
            { status: 400 }
          );
        }

        updateData.phaseValue = newPhaseVal;
      }
    }
    if (body.nextResponsibleRole !== undefined) updateData.nextResponsibleRole = body.nextResponsibleRole;

    if (body.status === "APPROVED") {
      updateData.status = "APPROVED";
      updateData.gateApproved = true;
      if (!updateData.actualEnd) updateData.actualEnd = new Date();
    } else if (body.status === "REJECTED" || body.status === "PENDING_REVISION") {
      updateData.status = "PENDING_REVISION";
      updateData.gateApproved = false;
    }

    const updaterName = user.name || user.email || user.role;
    updateData.updatedById = user.id;
    updateData.updatedByName = updaterName;
    updateData.updatedByRole = user.role;

    const updatedPhase = await db.phase.update({
      where: { id: phaseId },
      data: updateData,
    });

    // Log update action to project Communication / Audit trail
    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: "ALL",
          subject: `WBS Phase Updated: ${updatedPhase.title}`,
          message: `${updaterName} (${user.role.replace(/_/g, " ")}) updated WBS Phase #${updatedPhase.sequenceOrder}: '${updatedPhase.title}' (Status: ${updatedPhase.status}).`,
        },
      });
    } catch (_) {}

    // Two-Way Approval & Submission Synchronization:
    // 1. If Phase is APPROVED, mark all sub-stages as APPROVED and site-verified
    if (body.status === "APPROVED") {
      await db.milestone.updateMany({
        where: { phaseId },
        data: {
          status: "APPROVED",
          verifiedBySiteEng: true,
          siteEngVerifiedAt: new Date(),
          actualDate: new Date(),
        },
      });
    } else if (body.status === "COMPLETED" || body.status === "SUBMITTED") {
      // 2. If Phase is submitted/completed by contractor, update non-approved sub-stages to COMPLETED
      await db.milestone.updateMany({
        where: {
          phaseId,
          status: { notIn: ["APPROVED"] },
        },
        data: {
          status: "COMPLETED",
          actualDate: new Date(),
        },
      });
    }

    if (body.verifiedBySiteEng !== undefined) {
      await db.milestone.updateMany({
        where: { phaseId },
        data: {
          verifiedBySiteEng: body.verifiedBySiteEng,
          siteEngVerifiedAt: body.verifiedBySiteEng ? new Date() : null,
        },
      });
    }

    // Auto-align final completion phase (last phase in sequence) if any preceding phase was extended past it
    if (updateData.plannedEnd) {
      try {
        const allPhases = await db.phase.findMany({
          where: { projectId },
          orderBy: { sequenceOrder: "asc" },
        });
        if (allPhases.length > 1) {
          const lastPhase = allPhases[allPhases.length - 1];
          const maxPrevEnd = Math.max(
            ...allPhases
              .filter((p) => p.id !== lastPhase.id && p.plannedEnd)
              .map((p) => new Date(p.plannedEnd!).getTime())
          );

          if (lastPhase.plannedEnd) {
            const lastEndMs = new Date(lastPhase.plannedEnd).getTime();
            if (maxPrevEnd > lastEndMs) {
              const lastDuration = lastPhase.plannedStart && lastPhase.plannedEnd
                ? Math.max(7 * 24 * 60 * 60 * 1000, new Date(lastPhase.plannedEnd).getTime() - new Date(lastPhase.plannedStart).getTime())
                : 30 * 24 * 60 * 60 * 1000;
              const newLastStart = new Date(maxPrevEnd + 24 * 60 * 60 * 1000);
              const newLastEnd = new Date(newLastStart.getTime() + lastDuration);
              await db.phase.update({
                where: { id: lastPhase.id },
                data: {
                  plannedStart: newLastStart,
                  plannedEnd: newLastEnd,
                },
              });
            }
          }
        }
      } catch (_) {}
    }

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) { }

    // Notifications: phase status change
    try {
      const projTitle = (await db.project.findUnique({ where: { id: projectId }, select: { title: true } }))?.title || projectId;
      const phaseRef = `Phase #${phase.sequenceOrder}: '${phase.title}'`;
      if (body.status === "APPROVED") {
        await notifyByRoles(["CONTRACTOR"], {
          title: "\u2705 Phase Approved by JKSPDC",
          message: `${phaseRef} in project '${projTitle}' has been officially approved.`,
          projectId,
        }, user.id);
        await notifyByRoles(["MANAGEMENT", "ADMIN"], {
          title: "\ud83c\udfaf Phase Approved",
          message: `${phaseRef} approved by ${user.name || user.role} in '${projTitle}'.`,
          projectId,
        }, user.id);
      } else if (body.status === "PENDING_REVISION" || body.status === "REJECTED") {
        await notifyByRoles(["CONTRACTOR"], {
          title: "\ud83d\udd04 Phase Revision Required",
          message: `${phaseRef} in '${projTitle}' has been sent back for revision. Remarks: ${body.remarks || "Please review and re-submit."}`,
          projectId,
        }, user.id);
        await notifyByRoles(["ADMIN"], {
          title: "Phase Revision Requested",
          message: `${phaseRef} sent for revision by ${user.name || user.role} in '${projTitle}'.`,
          projectId,
        }, user.id);
      } else if (body.status === "COMPLETED" || body.status === "SUBMITTED" || body.status === "IN_PROGRESS") {
        await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
          title: "\ud83d\udccc Phase Status Updated — Review Required",
          message: `${phaseRef} in '${projTitle}' has been marked as ${body.status} by ${user.name || user.role}. Please review.`,
          projectId,
        }, user.id);
        if (body.status === "COMPLETED") {
          await notifyByRoles(["SITE_ENGINEER"], {
            title: "\ud83d\udccc Phase Ready for Site Verification",
            message: `${phaseRef} in '${projTitle}' has been completed by the contractor. Physical site verification may be required.`,
            projectId,
          }, user.id);
        }
      }
    } catch (_) {}

    return NextResponse.json(updatedPhase);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update phase" }, { status: 500 });
  }
}

// REQUIREMENT 3: Removing any phase entirely can ONLY be done by Contractor, Nodal Officer, or Admin!
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; phaseId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { projectId, phaseId } = await params;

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

    // Only Admin or the assigned Nodal Officer of this project can delete phases
    if (!isAdmin && !(isAssignedNodal || (!hasAssignedUsers && user.role === "NODAL_OFFICER"))) {
      return NextResponse.json(
        { error: "Access denied. Only the assigned Nodal Officer for this project or System Admin can delete phases." },
        { status: 403 }
      );
    }

    if (project?.baselineLocked) {
      return NextResponse.json(
        { error: "Cannot delete phase because Project Baseline is locked. Unlock baseline first." },
        { status: 403 }
      );
    }

    // Check phase exists
    const phase = await db.phase.findUnique({ where: { id: phaseId } });
    if (!phase) {
      return NextResponse.json({ error: "Phase not found" }, { status: 404 });
    }

    // 1. Delete PERT nodes linked to this phase
    await db.pertNode.deleteMany({ where: { phaseId } });

    // 2. Find all milestones in this phase
    const milestones = await db.milestone.findMany({ where: { phaseId }, select: { id: true } });
    const milestoneIds = milestones.map((m) => m.id);

    // 3. Unlink payments, delay analytics, and documents linked to these milestones
    if (milestoneIds.length > 0) {
      await db.payment.updateMany({
        where: { milestoneId: { in: milestoneIds } },
        data: { milestoneId: null },
      });
      await db.delayAnalytics.updateMany({
        where: { milestoneId: { in: milestoneIds } },
        data: { milestoneId: null },
      });
      await db.document.updateMany({
        where: { milestoneId: { in: milestoneIds } },
        data: { milestoneId: null },
      });
    }

    // 4. Unlink documents & delay analytics linked directly to this phase
    await db.document.updateMany({
      where: { phaseId },
      data: { phaseId: null },
    });
    await db.delayAnalytics.updateMany({
      where: { phaseId },
      data: { phaseId: null },
    });

    // 5. Delete the phase (milestones are cascade-deleted)
    const deleterName = user.name || user.email || user.role;
    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: "ALL",
          subject: `WBS Phase Deleted: ${phase.title}`,
          message: `${deleterName} (${user.role.replace(/_/g, " ")}) deleted WBS Phase #${phase.sequenceOrder}: '${phase.title}'.`,
        },
      });
    } catch (_) {}

    await db.phase.delete({
      where: { id: phaseId },
    });

    // 6. Re-index sequenceOrder for remaining phases so sequence is contiguous (1, 2, 3...)
    const remainingPhases = await db.phase.findMany({
      where: { projectId },
      orderBy: { sequenceOrder: "asc" },
    });
    for (let i = 0; i < remainingPhases.length; i++) {
      if (remainingPhases[i].sequenceOrder !== i + 1) {
        await db.phase.update({
          where: { id: remainingPhases[i].id },
          data: { sequenceOrder: i + 1 },
        });
      }
    }

    // 7. Recalculate CPM PERT network
    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (cpmErr) {
      console.error("CPM recalculation error after delete:", cpmErr);
    }

    return NextResponse.json({ message: "Phase removed successfully" });
  } catch (error: any) {
    console.error("Delete phase error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete phase" }, { status: 500 });
  }
}

