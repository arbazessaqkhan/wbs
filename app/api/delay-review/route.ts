import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { user, forbidden } = await requireRole(req, "attributeDelay");
    if (forbidden) return forbidden;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const phaseId = searchParams.get("phaseId");

    let whereClause: any = {};
    if (projectId) {
      whereClause.OR = [
        { projectId },
        { phase: { projectId } }
      ];
    } else if (phaseId) {
      whereClause.phaseId = phaseId;
    }

    const records = await db.delayAnalytics.findMany({
      where: whereClause,
      include: {
        phase: {
          select: { id: true, title: true, sequenceOrder: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ records });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch delay records" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, forbidden } = await requireRole(req, "attributeDelay");
    if (forbidden) return forbidden;

    const body = await req.json();
    const {
      projectId,
      phaseId,
      actionType,
      scope = "SPECIFIC_PHASE",
      ldPercentage = 0,
      customLdAmount = 0,
      extensionDays = 0,
      reason,
      plannedDate,
      actualDate,
    } = body;

    if (!projectId) {
      return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
    }

    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Contractual justification / reason is required" }, { status: 400 });
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, contractValue: true, title: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    let classification = "NO_DELAY";
    let ldApplied = false;
    let computedLdAmount = 0;
    let grantedExtensionDays = 0;

    const parsedLdPct = parseFloat(String(ldPercentage || 0)) || 0;
    const parsedExtDays = parseInt(String(extensionDays || 0), 10) || 0;

    if (actionType === "LD_IMPOSITION") {
      classification = "CONTRACTOR_DELAY_LD_IMPOSED";
      ldApplied = true;

      // Determine base value for LD % calculation
      let baseValue = project.contractValue || 0;
      if (scope === "SPECIFIC_PHASE" && phaseId) {
        // If phase specific, base can be project contract value or phase allocation
        baseValue = project.contractValue;
      }

      if (customLdAmount && parseFloat(String(customLdAmount)) > 0) {
        computedLdAmount = parseFloat(String(customLdAmount));
      } else if (parsedLdPct > 0) {
        computedLdAmount = (baseValue * parsedLdPct) / 100;
      }

      // Mark target phase status as LD_APPLICABLE if phase specific
      if (phaseId && scope === "SPECIFIC_PHASE") {
        await db.phase.update({
          where: { id: phaseId },
          data: { status: "LD_APPLICABLE" },
        });
      }
    } else if (actionType === "JKSPDC_DELAY_EOT") {
      classification = "JKSPDC_DELAY_EOT_GRANTED";
      grantedExtensionDays = parsedExtDays;

      // Apply Time Extension (EOT)
      if (scope === "SPECIFIC_PHASE" && phaseId) {
        const targetPhase = await db.phase.findUnique({ where: { id: phaseId } });
        if (targetPhase && targetPhase.plannedEnd) {
          const currentEnd = new Date(targetPhase.plannedEnd);
          const newPlannedEnd = new Date(currentEnd.getTime() + grantedExtensionDays * 24 * 60 * 60 * 1000);
          await db.phase.update({
            where: { id: phaseId },
            data: {
              plannedEnd: newPlannedEnd,
              status: targetPhase.status === "DELAYED" || targetPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : targetPhase.status,
            },
          });
        }
      } else if (scope === "ENTIRE_PROJECT") {
        // Extend ALL phases in project by grantedExtensionDays
        const phases = await db.phase.findMany({ where: { projectId } });
        for (const p of phases) {
          if (p.plannedEnd) {
            const currentEnd = new Date(p.plannedEnd);
            const newPlannedEnd = new Date(currentEnd.getTime() + grantedExtensionDays * 24 * 60 * 60 * 1000);
            await db.phase.update({
              where: { id: p.id },
              data: {
                plannedEnd: newPlannedEnd,
                status: p.status === "DELAYED" || p.status === "LD_APPLICABLE" ? "IN_PROGRESS" : p.status,
              },
            });
          }
        }
      }
    } else if (actionType === "FORCE_MAJEURE_EOT") {
      classification = "FORCE_MAJEURE_EOT_GRANTED";
      grantedExtensionDays = parsedExtDays;

      // Apply Time Extension (EOT) for Force Majeure / Natural Disasters
      if (scope === "SPECIFIC_PHASE" && phaseId) {
        const targetPhase = await db.phase.findUnique({ where: { id: phaseId } });
        if (targetPhase && targetPhase.plannedEnd) {
          const currentEnd = new Date(targetPhase.plannedEnd);
          const newPlannedEnd = new Date(currentEnd.getTime() + grantedExtensionDays * 24 * 60 * 60 * 1000);
          await db.phase.update({
            where: { id: phaseId },
            data: {
              plannedEnd: newPlannedEnd,
              status: targetPhase.status === "DELAYED" || targetPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : targetPhase.status,
            },
          });
        }
      } else if (scope === "ENTIRE_PROJECT") {
        // Extend ALL phases in project by grantedExtensionDays
        const phases = await db.phase.findMany({ where: { projectId } });
        for (const p of phases) {
          if (p.plannedEnd) {
            const currentEnd = new Date(p.plannedEnd);
            const newPlannedEnd = new Date(currentEnd.getTime() + grantedExtensionDays * 24 * 60 * 60 * 1000);
            await db.phase.update({
              where: { id: p.id },
              data: {
                plannedEnd: newPlannedEnd,
                status: p.status === "DELAYED" || p.status === "LD_APPLICABLE" ? "IN_PROGRESS" : p.status,
              },
            });
          }
        }
      }
    }

    const pDate = plannedDate ? new Date(plannedDate) : new Date();
    const aDate = actualDate ? new Date(actualDate) : new Date();

    // Create Audit Record
    const record = await db.delayAnalytics.create({
      data: {
        projectId,
        phaseId: scope === "SPECIFIC_PHASE" ? phaseId || null : null,
        plannedDate: pDate,
        actualOrCurrentDate: aDate,
        delayDays: grantedExtensionDays,
        classification,
        reason: reason.trim(),
        scope,
        ldPercentage: parsedLdPct,
        ldApplied,
        ldAmount: computedLdAmount,
        extensionDaysGranted: grantedExtensionDays,
        approvedByNodal: user?.role === "NODAL_OFFICER" || user?.role === "ADMIN",
      },
    });

    // Log Communication Audit Record
    await db.communication.create({
      data: {
        projectId,
        senderId: user.id,
        recipientRole: "CONTRACTOR",
        subject: `[LD & EOT Order] ${classification.replace(/_/g, " ")} (${scope})`,
        message: `Official Order (${user.name} - ${user.role}):\nClassification: ${classification}\nScope: ${scope}\nLD Imposed: ₹${computedLdAmount.toLocaleString("en-IN")} (${parsedLdPct}%)\nExtension Granted: ${grantedExtensionDays} Day(s)\nJustification: ${reason.trim()}`,
      },
    });

    // Recalculate CPM PERT schedule
    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    return NextResponse.json({
      success: true,
      record,
      message: `Delay record registered successfully! Classification: ${classification}`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process delay & extension review" }, { status: 500 });
  }
}
