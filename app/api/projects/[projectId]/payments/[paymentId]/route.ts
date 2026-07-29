import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; paymentId: string }> }
) {
  try {
    const { user, forbidden } = await requireRole(req, "releasePayment");
    if (forbidden) return forbidden;
    const { paymentId } = await params;
    const body = await req.json();

    const updateData: any = {};
    if (body.status) updateData.status = body.status;
    if (body.releasedAmount !== undefined) {
      updateData.releasedAmount = parseFloat(body.releasedAmount);
      if (updateData.releasedAmount > 0 && body.status === "RELEASED") {
        updateData.releasedAt = new Date();
      }
    }
    if (body.pendingReason !== undefined) updateData.pendingReason = body.pendingReason;

    const payment = await db.payment.update({
      where: { id: paymentId },
      data: updateData,
    });

    return NextResponse.json(payment);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update payment record" }, { status: 500 });
  }
}
