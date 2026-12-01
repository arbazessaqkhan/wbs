import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  canUserAccessExecution,
  canUserInspect,
  INSPECTION_TYPES,
  COMPLIANCE_RESULTS,
  SUBMISSION_CHANNELS,
} from "@/lib/execution-rbac";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/execution/inspections - List historical site inspections and NCRs
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessExecution(user, project)) {
      return NextResponse.json({ error: "Access denied to project inspections" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const filterNcr = searchParams.get("ncrOnly") === "true";
    const filterOpen = searchParams.get("openOnly") === "true";

    const whereClause: any = { projectId };
    if (filterNcr) whereClause.isNcrIssued = true;
    if (filterOpen) whereClause.isClosed = false;

    const inspections = await db.siteInspection.findMany({
      where: whereClause,
      orderBy: { inspectionDate: "desc" },
      include: {
        auditLogs: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    const totalCount = inspections.length;
    const ncrCount = inspections.filter((i) => i.isNcrIssued).length;
    const openNcrCount = inspections.filter((i) => i.isNcrIssued && !i.isClosed).length;
    const compliantCount = inspections.filter((i) => i.complianceResult === "COMPLIANT").length;

    return NextResponse.json({
      inspections,
      summary: {
        totalInspections: totalCount,
        compliantInspections: compliantCount,
        ncrsIssued: ncrCount,
        openNcrs: openNcrCount,
        closedNcrs: ncrCount - openNcrCount,
      },
    });
  } catch (err: any) {
    console.error("GET site inspections error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch inspections" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/execution/inspections - Record a site inspection / issue NCR
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserInspect(user, project)) {
      return NextResponse.json(
        { error: "Unauthorized: Only authorized technical staff can record site inspections" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      inspectionRef,
      inspectionDate,
      phaseId,
      milestoneId,
      scopeItemId,
      location,
      inspectionType = "ROUTINE_QUALITY",
      inspectingOfficerName,
      inspectingOfficerDesignation,
      participants,
      observations,
      complianceResult = "COMPLIANT",
      documentUrls = [],
      isNcrIssued = false,
      ncrNumber,
      ncrDescription,
      correctiveActionRequired,
      responsibleParty,
      targetClosureDate,
      submissionChannel = "OFFICIAL_LETTER",
      remarks,
    } = body;

    if (!observations || !observations.trim()) {
      return NextResponse.json({ error: "Technical observations are required" }, { status: 400 });
    }

    if (!location || !location.trim()) {
      return NextResponse.json({ error: "Inspection location is required" }, { status: 400 });
    }

    // Auto-generate ref if not provided
    const now = Date.now();
    const ref = inspectionRef && inspectionRef.trim()
      ? inspectionRef.trim()
      : `INSP-${project.code || "PKG"}-${now.toString().slice(-6)}`;

    const type = INSPECTION_TYPES.includes(inspectionType) ? inspectionType : "ROUTINE_QUALITY";
    const compResult = COMPLIANCE_RESULTS.includes(complianceResult) ? complianceResult : "COMPLIANT";
    const shouldIssueNcr = isNcrIssued || compResult === "NON_COMPLIANT";
    const generatedNcrNum = shouldIssueNcr
      ? (ncrNumber ? ncrNumber.trim() : `NCR-${ref.replace("INSP-", "")}`)
      : null;

    const channel = SUBMISSION_CHANNELS.includes(submissionChannel) ? submissionChannel : "OFFICIAL_LETTER";
    const actor = user.name || user.email || "Inspecting Officer";

    const inspection = await db.$transaction(async (tx) => {
      const created = await tx.siteInspection.create({
        data: {
          inspectionRef: ref,
          inspectionDate: inspectionDate ? new Date(inspectionDate) : new Date(),
          projectId,
          workId: project.workId,
          phaseId: phaseId || null,
          milestoneId: milestoneId || null,
          scopeItemId: scopeItemId || null,
          location: location.trim(),
          inspectionType: type,
          inspectingOfficerId: user.id,
          inspectingOfficerName: inspectingOfficerName ? inspectingOfficerName.trim() : actor,
          inspectingOfficerDesignation: inspectingOfficerDesignation ? inspectingOfficerDesignation.trim() : "Site Engineer / Quality Lead",
          participants: participants ? (typeof participants === "string" ? participants.trim() : JSON.stringify(participants)) : null,
          observations: observations.trim(),
          complianceResult: compResult,
          documentUrls: Array.isArray(documentUrls) ? JSON.stringify(documentUrls) : typeof documentUrls === "string" ? documentUrls : "[]",
          isNcrIssued: shouldIssueNcr,
          ncrNumber: generatedNcrNum,
          ncrDescription: shouldIssueNcr ? (ncrDescription ? ncrDescription.trim() : observations.trim()) : null,
          correctiveActionRequired: shouldIssueNcr && correctiveActionRequired ? correctiveActionRequired.trim() : null,
          responsibleParty: responsibleParty ? responsibleParty.trim() : (project.contractorName || "Contractor"),
          targetClosureDate: targetClosureDate ? new Date(targetClosureDate) : null,
          isClosed: false,
          verificationStatus: "VERIFIED",
          submissionChannel: channel,
          enteredById: user.id,
          remarks: remarks ? remarks.trim() : null,
        },
      });

      // Emit initial audit log
      await tx.inspectionAuditLog.create({
        data: {
          inspectionId: created.id,
          action: shouldIssueNcr ? "NCR_ISSUED" : "CREATED",
          actorName: actor,
          actorRole: user.role,
          details: shouldIssueNcr
            ? `Inspection logged with Non-Conformance Report #${generatedNcrNum}. Corrective action assigned.`
            : `Routine quality inspection recorded: Result = ${compResult}`,
        },
      });

      return created;
    });

    return NextResponse.json(inspection, { status: 201 });
  } catch (err: any) {
    console.error("POST site inspection error:", err);
    return NextResponse.json({ error: err.message || "Failed to record site inspection" }, { status: 500 });
  }
}

