import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { evaluateWarrantyObligation } from "@/lib/completion-management";
import { addMonths, addDays } from "date-fns";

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

    const obligations = await db.contractWarrantyObligation.findMany({
      where: { projectId },
      include: {
        defects: { orderBy: { detectedDate: "desc" } },
        linkedBankGuarantee: { select: { id: true, bgNumber: true, amount: true, status: true } },
      },
      orderBy: { startDate: "asc" },
    });

    const evaluated = obligations.map((ob) => ({
      ...ob,
      evaluation: evaluateWarrantyObligation(ob),
    }));

    return NextResponse.json(evaluated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch warranty obligations" }, { status: 500 });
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

    if (!body.title || !body.contractClause || !body.triggeringEvent || !body.triggerReference || !body.startDate) {
      return NextResponse.json(
        { error: "Missing required fields: title, contractClause, triggeringEvent, triggerReference, startDate" },
        { status: 400 }
      );
    }

    const durationMonths = parseFloat(body.durationMonths || 12);
    const startDate = new Date(body.startDate);
    const endDate = body.endDate ? new Date(body.endDate) : addMonths(startDate, Math.floor(durationMonths));

    const record = await db.contractWarrantyObligation.create({
      data: {
        projectId,
        workId: project.workId,
        obligationType: body.obligationType || "DLP",
        title: body.title.trim(),
        scopeItem: body.scopeItem || null,
        contractClause: body.contractClause.trim(),
        triggeringEvent: body.triggeringEvent,
        triggerReference: body.triggerReference.trim(),
        startDate,
        durationMonths,
        durationDays: body.durationDays ? parseInt(body.durationDays, 10) : null,
        endDate,
        responsiblePartyName: body.responsiblePartyName || project.contractorName || "Contractor",
        responsiblePartyEmail: body.responsiblePartyEmail || project.contractorEmail || null,
        responsibleOfficerName: body.responsibleOfficerName || user.name || "Nodal Officer",
        responsibleOfficerId: body.responsibleOfficerId || user.id,
        linkedRetentionAmount: body.linkedRetentionAmount ? parseFloat(body.linkedRetentionAmount) : null,
        linkedBankGuaranteeId: body.linkedBankGuaranteeId || null,
        status: body.status || "ACTIVE",
        inspectionScheduleJson: JSON.stringify(body.inspectionSchedule || []),
        remarks: body.remarks || null,
      },
      include: { defects: true },
    });

    return NextResponse.json(record, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create warranty obligation" }, { status: 400 });
  }
}

