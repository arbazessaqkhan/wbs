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
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const certificates = await db.contractCompletionCertificate.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(certificates);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch completion certificates" }, { status: 500 });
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

    if (!body.actualCompletionDate || !body.scopeCovered) {
      return NextResponse.json({ error: "Missing required fields: actualCompletionDate, scopeCovered" }, { status: 400 });
    }

    const certType = body.certificateType || "PACKAGE_COMPLETION";
    const count = await db.contractCompletionCertificate.count({ where: { projectId } });
    const certificateNumber = body.certificateNumber || `CC-${project.code}-${String(count + 1).padStart(3, "0")}`;

    // Status: DRAFT by default, or RECOMMENDED if officer submits recommendation
    const isRecommendation = body.isRecommendation || body.status === "RECOMMENDED";
    const initialStatus = isRecommendation ? "RECOMMENDED" : "DRAFT";

    const cert = await db.contractCompletionCertificate.create({
      data: {
        projectId,
        workId: project.workId,
        certificateNumber,
        certificateType: certType,
        status: initialStatus,
        actualCompletionDate: new Date(body.actualCompletionDate),
        inspectionDate: body.inspectionDate ? new Date(body.inspectionDate) : null,
        contractualCompletionDate: project.contractualCompletionDate || null,
        scopeCovered: body.scopeCovered.trim(),
        outstandingExceptions: body.outstandingExceptions || null,
        exceptionsResolved: Boolean(body.exceptionsResolved),
        recommendedById: isRecommendation ? user.id : null,
        recommendedByName: isRecommendation ? user.name || "Officer" : null,
        recommendedAt: isRecommendation ? new Date() : null,
        recommendationRemarks: body.recommendationRemarks || body.remarks || null,
        documentUrl: body.documentUrl || null,
        remarks: body.remarks || null,
      },
    });

    return NextResponse.json(cert, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create completion certificate" }, { status: 400 });
  }
}

