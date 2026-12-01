import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserManageContract } from "@/lib/contract-rbac";

export const dynamic = "force-dynamic";

// DELETE /api/projects/[projectId]/payment-terms/[termId] - Controlled supersession/deactivation of a payment term
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; termId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, termId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserManageContract(user, project)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const currentTerm = await db.contractPaymentTerm.findFirst({
      where: { id: termId, projectId },
    });
    if (!currentTerm) return NextResponse.json({ error: "Payment term not found" }, { status: 404 });

    // Extract optional reason and amendment reference from request body
    let reason = "Contractual payment schedule adjustment";
    let amendmentRef = "Authorized Payment Adjustment";
    try {
      const body = await req.json();
      if (body.reason && body.reason.trim()) reason = body.reason.trim();
      if (body.amendmentReference && body.amendmentReference.trim()) amendmentRef = body.amendmentReference.trim();
    } catch (_) {
      // Body is optional
    }

    const actor = user.name || user.email || user.role;

    // Controlled non-destructive supersession: preserve original record, actor, timestamp, and reason
    const supersededTerm = await db.contractPaymentTerm.update({
      where: { id: termId },
      data: {
        status: "SUPERSEDED",
        isActive: false,
        deactivatedAt: new Date(),
        deactivatedBy: actor,
        deactivationReason: reason,
        amendmentReference: amendmentRef,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Payment term successfully superseded; original record, actor, timestamp, and audit trail preserved",
      term: supersededTerm,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to supersede payment term" }, { status: 500 });
  }
}

