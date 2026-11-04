import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT /api/employee-postings/[postingId] - update posting
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ postingId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only Admin can modify employee postings" }, { status: 403 });
    }

    const { postingId } = await params;
    const body = await req.json();
    const { designation, postingOrderNo, postingOrderDate, startDate, endDate, isCurrent, remarks } = body;

    const existing = await db.employeePosting.findUnique({ where: { id: postingId } });
    if (!existing) {
      return NextResponse.json({ error: "Posting record not found" }, { status: 404 });
    }

    const updateData: any = {};
    if (designation !== undefined) updateData.designation = designation;
    if (postingOrderNo !== undefined) updateData.postingOrderNo = postingOrderNo;
    if (postingOrderDate !== undefined) updateData.postingOrderDate = postingOrderDate ? new Date(postingOrderDate) : null;
    if (startDate !== undefined) updateData.startDate = new Date(startDate);
    if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null;
    if (isCurrent !== undefined) updateData.isCurrent = Boolean(isCurrent);
    if (remarks !== undefined) updateData.remarks = remarks;

    const updated = await db.employeePosting.update({
      where: { id: postingId },
      data: updateData,
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("PUT /api/employee-postings/[postingId] error:", error);
    return NextResponse.json({ error: error.message || "Failed to update posting" }, { status: 500 });
  }
}

// DELETE /api/employee-postings/[postingId] - delete posting
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ postingId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only Admin can delete posting records" }, { status: 403 });
    }

    const { postingId } = await params;

    const existing = await db.employeePosting.findUnique({ where: { id: postingId } });
    if (!existing) {
      return NextResponse.json({ error: "Posting record not found" }, { status: 404 });
    }

    await db.employeePosting.delete({ where: { id: postingId } });

    return NextResponse.json({ success: true, message: "Posting record removed successfully" });
  } catch (error: any) {
    console.error("DELETE /api/employee-postings/[postingId] error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete posting" }, { status: 500 });
  }
}
