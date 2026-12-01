import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import { evaluateVariationFinancialImpact } from "@/lib/contract-administration";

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
      return NextResponse.json({ error: "Access denied to project variations" }, { status: 403 });
    }

    const variations = await db.contractVariation.findMany({
      where: { projectId },
      include: {
        items: {
          include: { scopeItem: { select: { id: true, itemNumber: true, description: true } } },
        },
      },
      orderBy: { variationDate: "desc" },
    });

    return NextResponse.json(variations);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch variations" }, { status: 500 });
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

    if (!body.title || !body.reason || !body.justification) {
      return NextResponse.json({ error: "Missing required variation fields (title, reason, justification)" }, { status: 400 });
    }

    const count = await db.contractVariation.count({ where: { projectId } });
    const variationRef = body.variationRef || `VO-${project.code}-${String(count + 1).padStart(3, "0")}`;

    const originatingParty = body.originatingParty || (user.role === "CONTRACTOR" ? "CONTRACTOR" : "JKSPDC_ENGINEER");

    // Evaluate financial impact with BigInt precision
    const { evaluatedItems, netFinancialImpactRupees } = evaluateVariationFinancialImpact(body.items || []);
    const timeImpactDays = parseInt(body.timeImpactDays || 0, 10);

    const variation = await db.contractVariation.create({
      data: {
        projectId,
        workId: project.workId,
        variationRef,
        variationDate: body.variationDate ? new Date(body.variationDate) : new Date(),
        title: body.title.trim(),
        originatingParty,
        reason: body.reason.trim(),
        justification: body.justification.trim(),
        contractualClauseRef: body.contractualClauseRef ? body.contractualClauseRef.trim() : null,
        status: body.status || "DRAFT", // SAFEGUARD: Starts in DRAFT or SUBMITTED
        financialImpact: netFinancialImpactRupees,
        timeImpactDays,
        relatedDelayEventId: body.relatedDelayEventId || null,
        relatedEotId: body.relatedEotId || null,
        previousContractValue: project.contractValue,
        supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
        createdById: user.id,
        createdByName: user.name || "User",
        items: {
          create: evaluatedItems.map((item) => ({
            scopeItemId: item.scopeItemId || null,
            itemAction: item.itemAction,
            itemNumber: item.itemNumber,
            description: item.description,
            unit: item.unit || null,
            originalQuantity: item.originalQuantity,
            revisedQuantity: item.revisedQuantity,
            quantityChange: item.quantityChange,
            originalRate: item.originalRate,
            revisedRate: item.revisedRate,
            effectiveRate: item.effectiveRate,
            originalAmount: item.originalAmount,
            revisedAmount: item.revisedAmount,
            amountChange: item.amountChange,
            technicalSpecification: item.technicalSpecification || null,
          })),
        },
      },
      include: { items: true },
    });

    return NextResponse.json(variation, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create variation" }, { status: 500 });
  }
}

