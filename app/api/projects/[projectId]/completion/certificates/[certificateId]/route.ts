import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { assertCanApproveCompletionDecision } from "@/lib/completion-management";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; certificateId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, certificateId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const cert = await db.contractCompletionCertificate.findUnique({
      where: { id: certificateId },
    });
    if (!cert || cert.projectId !== projectId) {
      return NextResponse.json({ error: "Certificate record not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = body.action || "UPDATE";

    // 1. RECOMMEND CERTIFICATE
    if (action === "RECOMMEND" || body.status === "RECOMMENDED") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot officially recommend completion certificates." }, { status: 403 });
      }

      const updated = await db.contractCompletionCertificate.update({
        where: { id: certificateId },
        data: {
          status: "RECOMMENDED",
          recommendedById: user.id,
          recommendedByName: user.name || "Officer",
          recommendedAt: new Date(),
          recommendationRemarks: body.recommendationRemarks || body.remarks || "Recommended for formal issuance following site inspection.",
        },
      });

      return NextResponse.json(updated);
    }

    // 2. FORMAL CERTIFICATE ISSUANCE
    if (action === "ISSUE" || body.status === "ISSUED") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      // Segregation of duties & explicit delegation assertion
      const delegation = assertCanApproveCompletionDecision(actorWithDelegation, "ISSUE_COMPLETION_CERTIFICATE", {
        projectId,
        workId: project.workId,
        createdById: cert.recommendedById || null, // Submitter/Recommender cannot formally issue certificate
      });

      const updated = await db.contractCompletionCertificate.update({
        where: { id: certificateId },
        data: {
          status: "ISSUED",
          issuedById: user.id,
          issuedByName: user.name || "Competent Authority",
          issuedByRole: user.role,
          issuedByDesignation: body.designation || (user.role === "ADMIN" ? "Chief Engineer / Authorized Authority" : "Superintending Engineer"),
          issuedAt: new Date(),
          approvingAuthority: body.approvingAuthority || user.name || "Managing Director / Chief Engineer, JKSPDC",
          delegationRef: delegation.delegationOrderRef,
          remarks: body.remarks || cert.remarks,
          documentUrl: body.documentUrl || cert.documentUrl,
        },
      });

      return NextResponse.json(updated);
    }

    // 3. SUPERSEDE / CANCEL
    if (action === "SUPERSEDE" || action === "CANCEL") {
      const targetStatus = action === "SUPERSEDE" ? "SUPERSEDED" : "CANCELLED";
      const updated = await db.contractCompletionCertificate.update({
        where: { id: certificateId },
        data: {
          status: targetStatus,
          supersededByRef: body.supersededByRef || null,
          cancellationReason: body.cancellationReason || body.reason || null,
        },
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update completion certificate" }, { status: 400 });
  }
}

