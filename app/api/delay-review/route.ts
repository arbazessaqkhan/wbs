import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { forbidden } = await requireRole(req, "attributeDelay");
    if (forbidden) return forbidden;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const phaseId = searchParams.get("phaseId");

    let whereClause: any = {};
    if (projectId) {
      const projectPhases = await db.phase.findMany({
        where: { projectId },
        select: { id: true },
      });
      const phaseIds = projectPhases.map((p) => p.id);

      whereClause = {
        OR: [
          { projectId },
          { phaseId: { in: phaseIds } }
        ]
      };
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

    // Compute totals
    const totalLdAmount = records.reduce((sum, r) => sum + (r.ldAmount || 0), 0);
    const additionalEotDays = records.reduce((sum, r) => sum + (r.extensionDaysGranted || 0), 0);

    return NextResponse.json({
      records,
      totalLdAmount,
      additionalEotDays,
    });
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

      let baseValue = project.contractValue || 0;

      if (customLdAmount && parseFloat(String(customLdAmount)) > 0) {
        computedLdAmount = parseFloat(String(customLdAmount));
      } else if (parsedLdPct > 0) {
        computedLdAmount = (baseValue * parsedLdPct) / 100;
      }

      // Mark target phase status as LD_APPLICABLE if phase specific
      if (phaseId && scope === "SPECIFIC_PHASE") {
        try {
          await db.phase.update({
            where: { id: phaseId },
            data: { status: "LD_APPLICABLE" },
          });
        } catch (_) {}
      }
    } else if (actionType === "JKSPDC_DELAY_EOT" || actionType === "FORCE_MAJEURE_EOT") {
      classification = actionType === "FORCE_MAJEURE_EOT" ? "FORCE_MAJEURE_EOT_GRANTED" : "JKSPDC_DELAY_EOT_GRANTED";
      grantedExtensionDays = parsedExtDays;

      // If SPECIFIC_PHASE, extend plannedEnd of that specific phase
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
      }
      // If ENTIRE_PROJECT, grantedExtensionDays is recorded as global project EOT buffer (available for use anywhere)
    }

    const pDate = plannedDate ? new Date(plannedDate) : new Date();
    const aDate = actualDate ? new Date(actualDate) : new Date();

    // Create Audit Record with safe standard Prisma fields to bypass Turbopack DMMF cache mismatch
    const record = await db.delayAnalytics.create({
      data: {
        phaseId: scope === "SPECIFIC_PHASE" ? phaseId || null : null,
        plannedDate: pDate,
        actualOrCurrentDate: aDate,
        delayDays: grantedExtensionDays,
        classification,
        reason: reason.trim(),
        ldApplied,
        ldAmount: computedLdAmount,
        extensionDaysGranted: grantedExtensionDays,
        approvedByNodal: user?.role === "NODAL_OFFICER" || user?.role === "ADMIN",
      },
    });

    // Update custom boolean & text columns via safe raw SQL
    try {
      await db.$executeRawUnsafe(
        `UPDATE "DelayAnalytics" SET "projectId" = ?, "scope" = ?, "ldPercentage" = ? WHERE "id" = ?`,
        projectId,
        scope,
        parsedLdPct,
        record.id
      );
    } catch (_) {}

    // Log Communication Audit Record
    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: "CONTRACTOR",
          subject: `[LD & EOT Order] ${classification.replace(/_/g, " ")} (${scope})`,
          message: `Official Order (${user.name} - ${user.role}):\nClassification: ${classification}\nScope: ${scope}\nLD Imposed: ₹${computedLdAmount.toLocaleString("en-IN")} (${parsedLdPct}%)\nExtension Granted: ${grantedExtensionDays} Day(s)\nJustification: ${reason.trim()}`,
        },
      });
    } catch (_) {}

    // Recalculate CPM PERT schedule
    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    return NextResponse.json({
      success: true,
      record: {
        ...record,
        projectId,
        scope,
        ldPercentage: parsedLdPct,
      },
      message: `Delay record registered successfully! Classification: ${classification}`,
    });
  } catch (error: any) {
    console.error("Delay review submission error:", error);
    return NextResponse.json({ error: error.message || "Failed to process delay & extension review" }, { status: 500 });
  }
}
