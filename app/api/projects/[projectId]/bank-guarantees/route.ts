import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";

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

    // Notifications: BG created
    try {
      const projTitle = (await db.project.findUnique({ where: { id: projectId }, select: { title: true } }))?.title || projectId;
      const amtStr = `₹${parseFloat(body.amount).toLocaleString("en-IN")}`;
      const expiryStr = new Date(body.expiryDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });

      await notifyByRoles(["NODAL_OFFICER", "FINANCE_OFFICER"], {
        title: "🏦 Bank Guarantee Registered",
        message: `BG #${bg.bgNumber} (${amtStr}, ${bg.issuingBank}) registered for project '${projTitle}'. Expiry date: ${expiryStr}.`,
        projectId,
      }, user.id);
      await notifyByRoles(["ADMIN"], {
        title: "Bank Guarantee Registered",
        message: `BG #${bg.bgNumber} (${amtStr}) registered by ${user.name || user.role} for '${projTitle}'.`,
        projectId,
      }, user.id);
    } catch (_) {}

    return NextResponse.json(bg, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create Bank Guarantee" }, { status: 500 });
  }
}
