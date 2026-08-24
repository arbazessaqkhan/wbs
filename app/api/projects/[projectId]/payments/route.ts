import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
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
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { projectId } = await params;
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

    return NextResponse.json(payment, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create RA Bill payment record" }, { status: 500 });
  }
}
