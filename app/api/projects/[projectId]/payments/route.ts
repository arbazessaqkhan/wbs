import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";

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
    const { user, forbidden } = await requireRole(req, "createPayment");
    if (forbidden) return forbidden;
    const { projectId } = await params;
    const body = await req.json();

    const payment = await db.payment.create({
      data: {
        projectId,
        milestoneId: body.milestoneId || null,
        title: body.title,
        amount: parseFloat(body.amount),
        dueAmount: parseFloat(body.amount),
        status: body.status || "DUE",
      },
    });

    return NextResponse.json(payment, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create payment record" }, { status: 500 });
  }
}
