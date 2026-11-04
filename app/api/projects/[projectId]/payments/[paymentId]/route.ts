import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";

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

    const billNo = payment.raBillNumber || "RA Bill";
    const amtStr = `₹${(payment.releasedAmount || payment.netDisbursableAmount || payment.amount || 0).toLocaleString("en-IN")}`;

    // Communication audit record: payment status change / release / rejection / audit
    try {
      if (body.status === "RELEASED") {
        await db.communication.create({
          data: {
            projectId: payment.projectId,
            senderId: user.id,
            recipientRole: "CONTRACTOR",
            subject: `[Payment Released] Disbursement of ${amtStr} (${billNo})`,
            message: `Disbursement of ${amtStr} (${billNo}) released by ${user.name || user.role} (${user.role}). Voucher No: ${payment.voucherNumber || "Generated"}, Bank Txn Ref: ${payment.bankTxnRef || "Disbursed"}.`,
          },
        });
      } else if (body.status === "REJECTED") {
        await db.communication.create({
          data: {
            projectId: payment.projectId,
            senderId: user.id,
            recipientRole: "CONTRACTOR",
            subject: `[Payment Rejected] Claim (${billNo}) Disapproved`,
            message: `Payment claim (${billNo}) was rejected during audit by ${user.name || user.role} (${user.role}). Reason: ${payment.pendingReason || "Documentation / verification incomplete"}.`,
          },
        });
      } else if (body.financeAudited) {
        await db.communication.create({
          data: {
            projectId: payment.projectId,
            senderId: user.id,
            recipientRole: "CONTRACTOR",
            subject: `[Finance Audit] RA Bill (${billNo}) Audited & Cleared`,
            message: `Financial audit completed for claim (${billNo}) by ${user.name || user.role} (${user.role}). Statutory deductions verified and net payable ₹${(payment.netDisbursableAmount || 0).toLocaleString("en-IN")} cleared.`,
          },
        });
      }
    } catch (_) {}

    // Notifications: payment status change / release / rejection / audit
    try {
      const projTitle = (await db.project.findUnique({ where: { id: payment.projectId }, select: { title: true } }))?.title || payment.projectId;
      const billNo = payment.raBillNumber || "RA Bill";
      const amtStr = `₹${(payment.releasedAmount || payment.netDisbursableAmount || payment.amount || 0).toLocaleString("en-IN")}`;

      if (body.status === "RELEASED") {
        await notifyByRoles(["CONTRACTOR"], {
          title: "✅ Payment Released",
          message: `Payment ${amtStr} (${billNo}) for project '${projTitle}' has been released. Bank Ref: ${payment.bankTxnRef || "Disbursed"}.`,
          projectId: payment.projectId,
        }, user.id);
        await notifyByRoles(["NODAL_OFFICER", "MANAGEMENT", "ADMIN"], {
          title: "💰 Payment Released",
          message: `Payment ${amtStr} (${billNo}) disbursed for project '${projTitle}'.`,
          projectId: payment.projectId,
        }, user.id);
      } else if (body.status === "REJECTED") {
        await notifyByRoles(["CONTRACTOR"], {
          title: "❌ Payment Claim Rejected",
          message: `Payment claim (${billNo}) for project '${projTitle}' was rejected. Reason: ${payment.pendingReason || "Audit notes"}.`,
          projectId: payment.projectId,
        }, user.id);
        await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
          title: "Payment Claim Rejected",
          message: `Payment claim (${billNo}) rejected for project '${projTitle}'.`,
          projectId: payment.projectId,
        }, user.id);
      } else if (body.financeAudited) {
        await notifyByRoles(["NODAL_OFFICER", "CONTRACTOR", "ADMIN"], {
          title: "🔍 Finance Audit Completed",
          message: `Financial audit completed for payment claim (${billNo}) on project '${projTitle}' by ${user.name || user.role}.`,
          projectId: payment.projectId,
        }, user.id);
      }
    } catch (_) {}

    return NextResponse.json(payment);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update payment record" }, { status: 500 });
  }
}
