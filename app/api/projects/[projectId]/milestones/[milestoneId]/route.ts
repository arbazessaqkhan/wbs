import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; milestoneId: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { milestoneId } = await params;
    const body = await req.json();

    const updateData: any = {};
    if (body.status) updateData.status = body.status;
    if (body.actualDate) updateData.actualDate = new Date(body.actualDate);
    
    // Site Engineer verification fields
    if (body.verifiedBySiteEng !== undefined) {
      updateData.verifiedBySiteEng = body.verifiedBySiteEng;
      updateData.siteEngVerifiedAt = body.verifiedBySiteEng ? new Date() : null;
    }
    if (body.siteEngRemarks) {
      updateData.siteEngRemarks = body.siteEngRemarks;
    }

    const milestone = await db.milestone.update({
      where: { id: milestoneId },
      data: updateData,
    });

    // Check if linked payment becomes eligible upon approval
    if (body.status === "APPROVED" || body.status === "COMPLETED") {
      const linkedPayments = await db.payment.findMany({
        where: { milestoneId },
      });
      for (const p of linkedPayments) {
        await db.payment.update({
          where: { id: p.id },
          data: {
            milestoneApproved: true,
            siteVerified: Boolean(milestone.verifiedBySiteEng),
            status: milestone.verifiedBySiteEng ? "ELIGIBLE" : "PENDING_APPROVAL",
          },
        });
      }
    }

    return NextResponse.json(milestone);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update milestone" }, { status: 500 });
  }
}
