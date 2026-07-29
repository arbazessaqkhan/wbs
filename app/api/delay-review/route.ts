import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { calculateDelayAndLD } from "@/lib/delay-analytics";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { user, forbidden } = await requireRole(req, "attributeDelay");
    if (forbidden) return forbidden;

    const body = await req.json();
    const { phaseId, milestoneId, plannedDate, actualDate, contractValue, delayAttribution, reason } = body;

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
        extensionDaysGranted: calculation.extensionDaysGranted,
        approvedByNodal: user?.role === "NODAL_OFFICER" || user?.role === "ADMIN",
      },
    });

    // Update phase status if delayed
    if (phaseId && calculation.delayDays > 0) {
      await db.phase.update({
        where: { id: phaseId },
        data: {
          status: calculation.ldApplied ? "LD_APPLICABLE" : "DELAYED",
        },
      });
    }

    return NextResponse.json({
      record,
      analysis: calculation,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process delay review" }, { status: 500 });
  }
}
