import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; phaseId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "createMilestone");
    if (forbidden) return forbidden;

    const { projectId, phaseId } = await params;
    const body = await req.json();
    const { title, description, plannedDate, isGateMilestone, isTriggerForPayment, amount, weightage } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Sub-stage title is required" }, { status: 400 });
    }

    const createData: any = {
      phaseId,
      title: title.trim(),
      plannedDate: plannedDate ? new Date(plannedDate) : new Date(),
      isGateMilestone: Boolean(isGateMilestone),
      isTriggerForPayment: Boolean(isTriggerForPayment),
    };

    if (description && description.trim()) {
      createData.description = description.trim();
    }

    if (amount !== undefined && amount !== null && amount !== "") {
      const amtNum = parseFloat(amount);
      if (!isNaN(amtNum)) {
        createData.amount = amtNum;
      }
    }

    if (weightage !== undefined && weightage !== null && weightage !== "") {
      const wtNum = parseFloat(weightage);
      if (!isNaN(wtNum)) {
        createData.weightage = wtNum;
      }
    }

    const milestone = await db.milestone.create({
      data: createData,
    });

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    return NextResponse.json(milestone, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create sub-stage step" }, { status: 500 });
  }
}
