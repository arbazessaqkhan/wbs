import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import {
  evaluateTechnicalAcceptance,
  assertCanApproveCompletionDecision,
} from "@/lib/completion-management";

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

    const acceptances = await db.contractTechnicalAcceptance.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(acceptances);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch technical acceptances" }, { status: 500 });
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

    if (!body.title || !body.acceptanceType) {
      return NextResponse.json({ error: "Missing required fields: title, acceptanceType" }, { status: 400 });
    }

    const count = await db.contractTechnicalAcceptance.count({ where: { projectId } });
    const acceptanceRef = body.acceptanceRef || `TA-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const record = await db.contractTechnicalAcceptance.create({
      data: {
        projectId,
        workId: project.workId,
        acceptanceRef,
        acceptanceType: body.acceptanceType,
        title: body.title.trim(),
        trialRunStart: body.trialRunStart ? new Date(body.trialRunStart) : null,
        trialRunEnd: body.trialRunEnd ? new Date(body.trialRunEnd) : null,
        trialRunHours: body.trialRunHours ? parseFloat(body.trialRunHours) : null,
        uninterruptedHoursTarget: body.uninterruptedHoursTarget ? parseFloat(body.uninterruptedHoursTarget) : null,
        uninterruptedHoursAchieved: body.uninterruptedHoursAchieved ? parseFloat(body.uninterruptedHoursAchieved) : null,
        performanceMetricsJson: JSON.stringify(body.performanceMetrics || {}),
        observations: body.observations || null,
        deviationsJson: JSON.stringify(body.deviations || []),
        isConditional: Boolean(body.isConditional),
        conditionsJson: JSON.stringify(body.conditions || []),
        resolutionDueDate: body.resolutionDueDate ? new Date(body.resolutionDueDate) : null,
        decisionStatus: "PROPOSED",
        witnessingOfficersJson: JSON.stringify(body.witnessingOfficers || []),
        supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
        createdById: user.id,
        createdByName: user.name || "Officer",
      },
    });

    return NextResponse.json(record, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to record technical acceptance" }, { status: 400 });
  }
}

