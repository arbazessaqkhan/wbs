import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { calculateDelayAndLD } from "@/lib/delay-analytics";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { user, forbidden } = await requireRole(req, "attributeDelay");
    if (forbidden) return forbidden;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const phaseId = searchParams.get("phaseId");

    let whereClause: any = {};
    if (phaseId) {
      whereClause.phaseId = phaseId;
    } else if (projectId) {
      const projectPhases = await db.phase.findMany({
        where: { projectId },
        select: { id: true },
      });
      const phaseIds = projectPhases.map((p) => p.id);
      whereClause.phaseId = { in: phaseIds };
    }

    const records = await db.delayAnalytics.findMany({
      where: whereClause,
      include: {
        phase: {
          select: { title: true, sequenceOrder: true },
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
    const { phaseId, milestoneId, plannedDate, actualDate, contractValue, delayAttribution, reason, customExtensionDays } = body;

    if (!plannedDate || !actualDate || !delayAttribution) {
      return NextResponse.json({ error: "Missing required delay review fields" }, { status: 400 });
    }

    const calculation = calculateDelayAndLD({
      plannedDate,
      actualDate,
      contractValue: parseFloat(contractValue || "10000000"),
      delayAttribution,
      reason,
    });

    let extensionDaysGranted = calculation.extensionDaysGranted;
    if (customExtensionDays !== undefined && customExtensionDays !== null && customExtensionDays !== "") {
      extensionDaysGranted = parseInt(String(customExtensionDays), 10) || 0;
    }

    const record = await db.delayAnalytics.create({
      data: {
        phaseId: phaseId || null,
        milestoneId: milestoneId || null,
        plannedDate: new Date(plannedDate),
        actualOrCurrentDate: new Date(actualDate),
        delayDays: calculation.delayDays,
        classification: calculation.classification,
        reason: reason || calculation.summary,
        ldApplied: calculation.ldApplied,
        ldAmount: calculation.ldAmount,
        extensionDaysGranted,
        approvedByNodal: user?.role === "NODAL_OFFICER" || user?.role === "ADMIN",
      },
    });

    // If Liquidated Damages applied, mark phase LD_APPLICABLE
    if (phaseId && calculation.ldApplied) {
      await db.phase.update({
        where: { id: phaseId },
        data: {
          status: "LD_APPLICABLE",
        },
      });
    }

    // If Extension of Time (EOT) granted to Contractor, extend Phase plannedEnd date automatically!
    if (phaseId && extensionDaysGranted > 0) {
      const targetPhase = await db.phase.findUnique({ where: { id: phaseId } });
      if (targetPhase && targetPhase.plannedEnd) {
        const currentEnd = new Date(targetPhase.plannedEnd);
        const newPlannedEnd = new Date(currentEnd.getTime() + extensionDaysGranted * 24 * 60 * 60 * 1000);
        await db.phase.update({
          where: { id: phaseId },
          data: {
            plannedEnd: newPlannedEnd,
            status: targetPhase.status === "DELAYED" || targetPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : targetPhase.status,
          },
        });
      }
    }

    return NextResponse.json({
      record,
      analysis: {
        ...calculation,
        extensionDaysGranted,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process delay review" }, { status: 500 });
  }
}
