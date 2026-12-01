import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { recordBillPaymentDisbursement } from "@/lib/bill-workflow";
import { toBigIntPaise, bigIntPaiseToRupees } from "@/lib/financial-precision";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; paymentId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { paymentId } = await params;
    const payment = await db.payment.findUnique({
      where: { id: paymentId },
      include: {
        disbursements: {
          orderBy: { paymentDate: "desc" },
        },
      },
    });

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const authorizedNet = payment.netDisbursableAmount || payment.amount || 0;
    const totalDisbursed = (payment.disbursements || []).reduce(
      (sum, d) => sum + (d.disbursedAmount || 0),
      0
    );
    const remainingPayable = Math.max(0, Math.round((authorizedNet - totalDisbursed) * 100) / 100);

    return NextResponse.json({
      paymentId: payment.id,
      billNumber: payment.raBillNumber,
      authorizedNetPayable: authorizedNet,
      totalDisbursed: Math.round(totalDisbursed * 100) / 100,
      remainingPayable,
      status: payment.status,
      disbursements: payment.disbursements,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch disbursements" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; paymentId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { paymentId } = await params;
    const body = await req.json();

    if (!body.voucherNumber || !body.voucherNumber.trim()) {
      return NextResponse.json({ error: "Voucher / Sanction payment number is required" }, { status: 400 });
    }
    const rawAmt = body.disbursedAmount !== undefined ? body.disbursedAmount : body.amount;
    const disbursedAmount = parseFloat(rawAmt);
    if (isNaN(disbursedAmount) || disbursedAmount <= 0) {
      return NextResponse.json({ error: "Disbursed amount must be greater than zero" }, { status: 400 });
    }

    const result = await db.$transaction(async (tx) => {
      return await recordBillPaymentDisbursement(
        paymentId,
        {
          voucherNumber: body.voucherNumber.trim(),
          paymentDate: body.paymentDate || body.disbursementDate || new Date().toISOString().split("T")[0],
          disbursedAmount,
          bankTxnRef: body.bankTxnRef?.trim() || null,
          paymentMode: body.paymentMode || "PFMS",
          payingOffice: body.payingOffice || "JKSPDC Central Accounts Division",
          payingAuthority: body.payingAuthority || user.name || user.email,
          supportingEvidence: body.supportingEvidence || null,
          remarks: body.remarks || null,
        },
        user,
        tx
      );
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    const isExceeded = error.message && (error.message.includes("Disbursement exceeds") || error.message.includes("exceeds"));
    const isDuplicate = error.message && (error.message.includes("Duplicate") || error.message.includes("already registered"));
    return NextResponse.json(
      { error: error.message || "Failed to record payment disbursement" },
      { status: isExceeded ? 400 : isDuplicate ? 409 : 500 }
    );
  }
}
