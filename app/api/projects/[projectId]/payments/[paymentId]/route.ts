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
    if (body.raBillNumber !== undefined) updateData.raBillNumber = body.raBillNumber;
    if (body.invoiceNumber !== undefined) updateData.invoiceNumber = body.invoiceNumber;
    if (body.invoiceDate !== undefined) updateData.invoiceDate = body.invoiceDate ? new Date(body.invoiceDate) : null;
    
    if (body.grossAmount !== undefined) updateData.grossAmount = parseFloat(body.grossAmount);
    if (body.gstRate !== undefined) updateData.gstRate = parseFloat(body.gstRate);
    if (body.gstAmount !== undefined) updateData.gstAmount = parseFloat(body.gstAmount);

    if (body.ldDeduction !== undefined) updateData.ldDeduction = parseFloat(body.ldDeduction);
    if (body.retentionDeduction !== undefined) updateData.retentionDeduction = parseFloat(body.retentionDeduction);
    if (body.tdsDeduction !== undefined) updateData.tdsDeduction = parseFloat(body.tdsDeduction);
    if (body.gstTdsDeduction !== undefined) updateData.gstTdsDeduction = parseFloat(body.gstTdsDeduction);
    if (body.labourCessDeduction !== undefined) updateData.labourCessDeduction = parseFloat(body.labourCessDeduction);
    if (body.advanceRecovery !== undefined) updateData.advanceRecovery = parseFloat(body.advanceRecovery);
    if (body.netDisbursableAmount !== undefined) updateData.netDisbursableAmount = parseFloat(body.netDisbursableAmount);

    if (body.docsVerified !== undefined) updateData.docsVerified = Boolean(body.docsVerified);
    if (body.financeAudited !== undefined) {
      updateData.financeAudited = Boolean(body.financeAudited);
      if (updateData.financeAudited) updateData.financeAuditedBy = user.name || user.email;
    }

    if (body.voucherNumber !== undefined) updateData.voucherNumber = body.voucherNumber;
    if (body.bankTxnRef !== undefined) updateData.bankTxnRef = body.bankTxnRef;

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
