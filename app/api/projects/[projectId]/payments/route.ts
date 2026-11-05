import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireProjectAccess } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const { user, forbidden } = await requireProjectAccess(req, projectId);
    if (forbidden) return forbidden;
    const payments = await db.payment.findMany({
      where: { projectId },
      include: {
        milestone: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(payments);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch payments" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const { user, forbidden } = await requireProjectAccess(req, projectId, "canAdd");
    if (forbidden) return forbidden;
    const body = await req.json();

    const grossAmount = parseFloat(body.grossAmount || body.amount || 0);
    const gstRate = parseFloat(body.gstRate || 18);
    const gstAmount = parseFloat(body.gstAmount || (grossAmount * gstRate) / 100);
    const totalClaim = grossAmount + gstAmount;

    const payment = await db.payment.create({
      data: {
        projectId,
        milestoneId: body.milestoneId || null,
        title: body.title || `RA Bill Submission - ${body.raBillNumber || "RA-01"}`,
        amount: totalClaim,
        dueAmount: totalClaim,
        grossAmount,
        gstRate,
        gstAmount,
        raBillNumber: body.raBillNumber || null,
        invoiceNumber: body.invoiceNumber || null,
        invoiceDate: body.invoiceDate ? new Date(body.invoiceDate) : null,
        status: body.status || "PENDING_SCRUTINY",
        milestoneApproved: body.milestoneApproved ?? true,
        siteVerified: body.siteVerified ?? false,
        docsComplete: body.docsComplete ?? true,
        pendingReason: body.remarks || null,
      },
    });

    // Notifications: RA Bill / payment submission
    try {
      const projTitle = (await db.project.findUnique({ where: { id: projectId }, select: { title: true } }))?.title || projectId;
      const billNo = payment.raBillNumber || "RA Bill";
      const amtStr = `₹${totalClaim.toLocaleString("en-IN")}`;

      await notifyByRoles(["FINANCE_OFFICER"], {
        title: "🔔 New RA Bill Submitted — Audit Required",
        message: `RA Bill ${billNo} (${amtStr}) submitted for project '${projTitle}'. Pending financial audit and scrutiny.`,
        projectId,
      }, user.id);
      await notifyByRoles(["NODAL_OFFICER"], {
        title: "🔔 RA Bill Claim Submitted",
        message: `RA Bill ${billNo} (${amtStr}) submitted for project '${projTitle}'.`,
        projectId,
      }, user.id);
      await notifyByRoles(["ADMIN"], {
        title: "Payment Submission Logged",
        message: `RA Bill ${billNo} (${amtStr}) submitted by ${user.name || user.role} on '${projTitle}'.`,
        projectId,
      }, user.id);
    } catch (_) {}

    return NextResponse.json(payment, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create RA Bill payment record" }, { status: 500 });
  }
}
