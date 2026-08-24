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
    const bankGuarantees = await db.bankGuarantee.findMany({
      where: { projectId },
      orderBy: { expiryDate: "asc" },
    });

    return NextResponse.json(bankGuarantees);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch bank guarantees" }, { status: 500 });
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

    if (!body.bgNumber || !body.issuingBank || !body.amount || !body.expiryDate) {
      return NextResponse.json({ error: "Missing required Bank Guarantee fields" }, { status: 400 });
    }

    const bg = await db.bankGuarantee.create({
      data: {
        projectId,
        bgNumber: body.bgNumber.trim(),
        type: body.type || "PERFORMANCE_BG",
        issuingBank: body.issuingBank.trim(),
        branchName: body.branchName ? body.branchName.trim() : null,
        amount: parseFloat(body.amount),
        issueDate: new Date(body.issueDate || new Date()),
        expiryDate: new Date(body.expiryDate),
        isVerified: body.isVerified ?? false,
        status: body.status || "ACTIVE",
      },
    });

    return NextResponse.json(bg, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create Bank Guarantee" }, { status: 500 });
  }
}
