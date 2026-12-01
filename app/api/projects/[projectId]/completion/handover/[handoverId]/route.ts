import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { assertCanApproveCompletionDecision } from "@/lib/completion-management";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; handoverId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, handoverId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const handover = await db.contractHandover.findUnique({
      where: { id: handoverId },
    });
    if (!handover || handover.projectId !== projectId) {
      return NextResponse.json({ error: "Handover record not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = body.action || "ACKNOWLEDGE";

    // 1. RECEIVING OFFICER ACKNOWLEDGEMENT
    if (action === "ACKNOWLEDGE" || body.status === "ACKNOWLEDGED") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot acknowledge receipt of handover on behalf of JKSPDC." }, { status: 403 });
      }

      const updated = await db.contractHandover.update({
        where: { id: handoverId },
        data: {
          status: "ACKNOWLEDGED",
          acknowledgementRemarks: body.acknowledgementRemarks || body.remarks || "Physical taking over and inventory verified on site.",
          receivingOfficerId: user.id,
          receivingOfficerName: user.name || handover.receivingOfficerName,
        },
      });

      return NextResponse.json(updated);
    }

    // 2. FORMAL HANDOVER ACCEPTANCE
    if (action === "FORMAL_ACCEPTANCE" || body.status === "FORMALLY_ACCEPTED") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      const delegation = assertCanApproveCompletionDecision(actorWithDelegation, "ACCEPT_HANDOVER", {
        projectId,
        workId: project.workId,
      });

      const updated = await db.contractHandover.update({
        where: { id: handoverId },
        data: {
          status: "FORMALLY_ACCEPTED",
          formalAcceptanceRef: body.formalAcceptanceRef || `TOC-ACCEPT-${Date.now()}`,
          formalAcceptedAt: new Date(),
          formalAcceptedBy: user.name || "Competent Handover Authority",
          delegationRef: delegation.delegationOrderRef,
          handoverRemarks: body.handoverRemarks || handover.handoverRemarks,
        },
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update handover record" }, { status: 400 });
  }
}

