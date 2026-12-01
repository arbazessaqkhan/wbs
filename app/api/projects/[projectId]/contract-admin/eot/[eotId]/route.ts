import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import {
  assertCanApproveContractDecision,
  calculateRevisedCompletionDate,
} from "@/lib/contract-administration";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; eotId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, eotId } = await params;
    const eot = await db.contractEotRequest.findUnique({
      where: { id: eotId },
      include: { project: true },
    });

    if (!eot || eot.projectId !== projectId) {
      return NextResponse.json({ error: "EOT request not found" }, { status: 404 });
    }

    if (!canUserAccessPackage(user, eot.project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    return NextResponse.json(eot);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch EOT request" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; eotId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, eotId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true, phases: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const eot = await db.contractEotRequest.findUnique({
      where: { id: eotId },
    });
    if (!eot || eot.projectId !== projectId) {
      return NextResponse.json({ error: "EOT request not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = body.action || "UPDATE";

    if (action === "TECHNICAL_SCRUTINY") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot perform technical scrutiny." }, { status: 403 });
      }

      const updated = await db.contractEotRequest.update({
        where: { id: eotId },
        data: {
          status: "TECHNICAL_REVIEW",
          technicalScrutinyRemarks: body.technicalScrutinyRemarks || body.remarks,
          technicalScrutinizedBy: user.name || "Technical Officer",
          technicalScrutinizedAt: new Date(),
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "RECOMMEND") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot recommend EOT approvals." }, { status: 403 });
      }

      const recDays = parseInt(body.recommendedDays || 0, 10);
      const updated = await db.contractEotRequest.update({
        where: { id: eotId },
        data: {
          status: "RECOMMENDED",
          recommendationRemarks: body.recommendationRemarks || body.remarks,
          recommendedDays: recDays,
          recommendedBy: user.name || "Nodal Officer",
          recommendedAt: new Date(),
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "APPROVE" || action === "PARTLY_APPROVE" || action === "REJECT") {
      // Pass per-request delegation if provided
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      // Enforce authorization and segregation-of-duties safeguards
      const delegation = assertCanApproveContractDecision(actorWithDelegation, "APPROVE_EOT", {
        projectId,
        workId: project.workId,
        createdById: eot.createdById,
      });

      if (action === "REJECT") {
        const updated = await db.contractEotRequest.update({
          where: { id: eotId },
          data: {
            status: "REJECTED",
            decision: "REJECTED",
            approvedExtensionDays: 0,
            decisionReference: body.decisionReference || `EOT-REJ-${Date.now()}`,
            decisionIssuedBy: user.name || "Authorised Officer",
            decisionIssuedAt: new Date(),
            decisionRemarks: body.decisionRemarks || body.remarks || "EOT application rejected by competent authority.",
            delegationRef: delegation.delegationOrderRef,
          },
        });
        return NextResponse.json(updated);
      }

      // APPROVE or PARTLY_APPROVE
      const approvedDays = parseInt(body.approvedExtensionDays, 10);
      if (isNaN(approvedDays) || approvedDays <= 0) {
        return NextResponse.json({ error: "Approved extension days must be a positive integer" }, { status: 400 });
      }

      const baseCompletionDate = project.contractualCompletionDate ||
        (project.phases && project.phases.length > 0 && project.phases[project.phases.length - 1]?.plannedEnd
          ? project.phases[project.phases.length - 1].plannedEnd!
          : new Date());

      const revisedDate = calculateRevisedCompletionDate(baseCompletionDate, approvedDays);

      const decision = action === "PARTLY_APPROVE" || approvedDays < eot.requestedExtensionDays
        ? "PARTLY_APPROVED"
        : "APPROVED";

      const updated = await db.$transaction(async (tx) => {
        const updatedEot = await tx.contractEotRequest.update({
          where: { id: eotId },
          data: {
            status: decision,
            decision,
            approvedExtensionDays: approvedDays,
            previousCompletionDate: baseCompletionDate,
            revisedContractualCompletionDate: revisedDate,
            decisionReference: body.decisionReference || `EOT-SANCTION-${Date.now()}`,
            decisionIssuedBy: user.name || "Authorised Officer",
            decisionIssuedAt: new Date(),
            decisionRemarks: body.decisionRemarks || body.remarks || "Extension of time sanctioned by competent authority.",
            delegationRef: delegation.delegationOrderRef,
          },
        });

        // Update Project's contractual completion date
        await tx.project.update({
          where: { id: projectId },
          data: {
            contractualCompletionDate: revisedDate,
          },
        });

        return updatedEot;
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process EOT action" }, { status: 400 });
  }
}

