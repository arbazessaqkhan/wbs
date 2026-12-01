import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";

export const dynamic = "force-dynamic";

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

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied to project EOT requests" }, { status: 403 });
    }

    const eots = await db.contractEotRequest.findMany({
      where: { projectId },
      orderBy: { receivedDate: "desc" },
    });

    return NextResponse.json(eots);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch EOT requests" }, { status: 500 });
  }
}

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
      include: { assignedUsers: true, consortiumCompanies: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await req.json();

    if (!body.justification || !body.requestedExtensionDays) {
      return NextResponse.json({ error: "Missing required EOT fields (justification, requestedExtensionDays)" }, { status: 400 });
    }

    const requestedDays = parseInt(body.requestedExtensionDays, 10);
    if (isNaN(requestedDays) || requestedDays <= 0) {
      return NextResponse.json({ error: "Requested extension days must be a positive integer" }, { status: 400 });
    }

    const count = await db.contractEotRequest.count({ where: { projectId } });
    const eotRef = body.eotRef || `EOT-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const submissionType = body.submissionType || (user.role === "CONTRACTOR" ? "CONTRACTOR_APPLICATION" : "OFFICIAL_LETTER_RECORD");
    const applicationRef = body.applicationRef || eotRef;

    const eot = await db.contractEotRequest.create({
      data: {
        projectId,
        workId: project.workId,
        eotRef,
        submissionType,
        applicationRef: applicationRef.trim(),
        receivedDate: body.receivedDate ? new Date(body.receivedDate) : new Date(),
        requestedExtensionDays: requestedDays,
        requestedRevisedCompletionDate: body.requestedRevisedCompletionDate ? new Date(body.requestedRevisedCompletionDate) : null,
        justification: body.justification.trim(),
        governingClauseRef: body.governingClauseRef ? body.governingClauseRef.trim() : null,
        supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
        relatedDelayEventIds: JSON.stringify(body.relatedDelayEventIds || []),
        status: "SUBMITTED",
        decision: "PENDING",
        createdById: user.id,
        createdByName: user.name || "User",
      },
    });

    return NextResponse.json(eot, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to submit EOT request" }, { status: 500 });
  }
}

