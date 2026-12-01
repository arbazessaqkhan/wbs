import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { evaluateAmcPerformance } from "@/lib/completion-management";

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

    const obligations = await db.contractAmcObligation.findMany({
      where: { projectId },
      include: {
        serviceVisits: {
          orderBy: { actualDate: "desc" },
          include: { linkedPayment: { select: { id: true, raBillNumber: true, invoiceNumber: true, amount: true } } },
        },
      },
      orderBy: { servicePeriodStart: "asc" },
    });

    const evaluated = obligations.map((ob) => ({
      ...ob,
      evaluation: evaluateAmcPerformance(ob, ob.serviceVisits),
    }));

    return NextResponse.json(evaluated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch AMC obligations" }, { status: 500 });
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

    if (!body.title || !body.scopeCovered || !body.servicePeriodStart || !body.servicePeriodEnd) {
      return NextResponse.json(
        { error: "Missing required fields: title, scopeCovered, servicePeriodStart, servicePeriodEnd" },
        { status: 400 }
      );
    }

    const count = await db.contractAmcObligation.count({ where: { projectId } });
    const amcRef = body.amcRef || `AMC-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const amc = await db.contractAmcObligation.create({
      data: {
        projectId,
        workId: project.workId,
        amcRef,
        title: body.title.trim(),
        scopeCovered: body.scopeCovered.trim(),
        servicePeriodStart: new Date(body.servicePeriodStart),
        servicePeriodEnd: new Date(body.servicePeriodEnd),
        intervalFrequency: body.intervalFrequency || "QUARTERLY",
        targetUptimePercentage: body.targetUptimePercentage ? parseFloat(body.targetUptimePercentage) : 95.0,
        maxResponseHours: body.maxResponseHours ? parseFloat(body.maxResponseHours) : null,
        maxResolutionHours: body.maxResolutionHours ? parseFloat(body.maxResolutionHours) : null,
        serviceContractValue: body.serviceContractValue ? parseFloat(body.serviceContractValue) : null,
        responsibleAgency: body.responsibleAgency || project.contractorName || "Contractor / OEM",
        responsibleAgencyContact: body.responsibleAgencyContact || null,
        verifyingOfficerName: body.verifyingOfficerName || user.name || "Nodal Officer",
        verifyingOfficerId: body.verifyingOfficerId || user.id,
        status: "ACTIVE",
      },
      include: { serviceVisits: true },
    });

    return NextResponse.json(amc, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create AMC obligation" }, { status: 400 });
  }
}

