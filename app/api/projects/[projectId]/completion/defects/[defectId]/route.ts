import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { assertCanApproveCompletionDecision } from "@/lib/completion-management";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; defectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, defectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const defect = await db.postCompletionDefect.findUnique({
      where: { id: defectId },
    });
    if (!defect || defect.projectId !== projectId) {
      return NextResponse.json({ error: "Defect record not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = body.action || "UPDATE";

    // 1. CONTRACTOR REPORTS RECTIFICATION COMPLETE
    // SAFEGUARD: Contractor marking complete does NOT automatically close defect!
    if (action === "CONTRACTOR_REPORT_COMPLETION" || body.status === "CONTRACTOR_COMPLETED") {
      const updated = await db.postCompletionDefect.update({
        where: { id: defectId },
        data: {
          status: "CONTRACTOR_COMPLETED",
          contractorActionTaken: body.actionTaken || body.contractorActionTaken || "Defect rectified on site by agency.",
          contractorReportedDate: new Date(),
          reinspectionResult: "PENDING",
        },
      });

      return NextResponse.json(updated);
    }

    // 2. REINSPECTION CONDUCTED BY JKSPDC
    if (action === "REINSPECT") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot conduct formal JKSPDC reinspection." }, { status: 403 });
      }

      const result = body.reinspectionResult || "SATISFACTORY";
      const newStatus = result === "SATISFACTORY" ? "REINSPECTION_PENDING" : "IN_RECTIFICATION";

      const updated = await db.postCompletionDefect.update({
        where: { id: defectId },
        data: {
          reinspectionDate: new Date(),
          reinspectedBy: user.name || "Reinspecting Officer",
          reinspectionResult: result,
          status: newStatus,
        },
      });

      return NextResponse.json(updated);
    }

    // 3. AUTHORIZED FORMAL CLOSURE
    // SAFEGUARD: Defect requires explicit authorized closure decision & delegation
    if (action === "CLOSE_DEFECT" || body.status === "CLOSED") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      const delegation = assertCanApproveCompletionDecision(actorWithDelegation, "CLOSE_DEFECT", {
        projectId,
        workId: project.workId,
      });

      const updated = await db.postCompletionDefect.update({
        where: { id: defectId },
        data: {
          status: "CLOSED",
          closedAt: new Date(),
          closedById: user.id,
          closedByName: user.name || "Competent Officer",
          closureDecisionRef: body.closureDecisionRef || `DEC-DEF-CLOSE-${Date.now()}`,
          reinspectionResult: "SATISFACTORY",
        },
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update defect record" }, { status: 400 });
  }
}

