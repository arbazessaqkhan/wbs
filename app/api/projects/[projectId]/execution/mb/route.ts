import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  canUserAccessExecution,
  canUserRecordMeasurement,
  SUBMISSION_CHANNELS,
} from "@/lib/execution-rbac";
import {
  determineMeasurementMethod,
  evaluateMeasurementBillingEligibility,
} from "@/lib/measurement-units";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/execution/mb - List Measurement Book entries with cumulative calculations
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
      return NextResponse.json({ error: "Access denied to measurement book" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const scopeItemId = searchParams.get("scopeItemId");
    const mbNumber = searchParams.get("mbNumber");

    const whereClause: any = { projectId };
    if (scopeItemId) whereClause.scopeItemId = scopeItemId;
    if (mbNumber) whereClause.mbNumber = mbNumber;

    const entries = await db.measurementBookEntry.findMany({
      where: whereClause,
      orderBy: [{ entryDate: "asc" }, { pageNumber: "asc" }],
      include: {
        scopeItem: {
          select: {
            id: true,
            itemNumber: true,
            description: true,
            unit: true,
            quantity: true,
            acceptedRate: true,
            totalAmount: true,
          },
        },
        revisions: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    // Compute scope item-level measurement summaries
    const scopeItemAggregates: Record<
      string,
      {
        scopeItemId: string;
        itemNumber: string;
        description: string;
        unit: string;
        measurementMethod: string;
        formulaLabel: string;
        contractualQuantity: number;
        totalMeasuredQuantity: number;
        billableEligibleQuantity: number;
        unverifiedQuantity: number;
        unauthorizedExcessQuantity: number;
        balanceQuantity: number;
        hasExcess: boolean;
        excessQuantity: number;
        entriesCount: number;
      }
    > = {};

    const enrichedEntries = entries.map((e) => {
      const eligibility = evaluateMeasurementBillingEligibility(e);
      const unitDef = determineMeasurementMethod(e.unit);
      return {
        ...e,
        billingEligibility: eligibility,
        measurementMethod: unitDef.method,
        formulaLabel: unitDef.formulaLabel,
      };
    });

    enrichedEntries.forEach((e) => {
      const sId = e.scopeItemId;
      const contractualQty = e.scopeItem?.quantity || 0;
      const unitDef = determineMeasurementMethod(e.unit);

      if (!scopeItemAggregates[sId]) {
        scopeItemAggregates[sId] = {
          scopeItemId: sId,
          itemNumber: e.scopeItem?.itemNumber || "—",
          description: e.scopeItem?.description || "—",
          unit: e.unit,
          measurementMethod: unitDef.method,
          formulaLabel: unitDef.formulaLabel,
          contractualQuantity: contractualQty,
          totalMeasuredQuantity: 0,
          billableEligibleQuantity: 0,
          unverifiedQuantity: 0,
          unauthorizedExcessQuantity: 0,
          balanceQuantity: contractualQty,
          hasExcess: false,
          excessQuantity: 0,
          entriesCount: 0,
        };
      }

      if (e.status !== "SUPERSEDED") {
        const agg = scopeItemAggregates[sId];
        agg.totalMeasuredQuantity =
          Math.round((agg.totalMeasuredQuantity + e.measuredQuantity) * 1000) / 1000;
        agg.entriesCount += 1;

        // B4 control: distinguish verified/billable from unverified or unauthorized excess
        agg.billableEligibleQuantity =
          Math.round((agg.billableEligibleQuantity + e.billingEligibility.eligibleQuantity) * 1000) / 1000;

        if (e.billingEligibility.statusCategory === "UNVERIFIED_PENDING") {
          agg.unverifiedQuantity =
            Math.round((agg.unverifiedQuantity + e.measuredQuantity) * 1000) / 1000;
        } else if (e.billingEligibility.statusCategory === "UNAUTHORIZED_EXCESS") {
          agg.unauthorizedExcessQuantity =
            Math.round((agg.unauthorizedExcessQuantity + e.billingEligibility.ineligibleQuantity) * 1000) / 1000;
        }
      }
    });

    Object.values(scopeItemAggregates).forEach((agg) => {
      agg.balanceQuantity = Math.max(0, Math.round((agg.contractualQuantity - agg.totalMeasuredQuantity) * 1000) / 1000);
      if (agg.totalMeasuredQuantity > agg.contractualQuantity && agg.contractualQuantity > 0) {
        agg.hasExcess = true;
        agg.excessQuantity = Math.round((agg.totalMeasuredQuantity - agg.contractualQuantity) * 1000) / 1000;
      }
    });

    return NextResponse.json({
      entries: enrichedEntries,
      scopeItemAggregates: Object.values(scopeItemAggregates),
      summary: {
        totalEntries: entries.length,
        activeEntries: entries.filter((e) => e.status !== "SUPERSEDED").length,
        itemsMeasuredCount: Object.keys(scopeItemAggregates).length,
      },
    });
  } catch (err: any) {
    console.error("GET MB entries error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch MB entries" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/execution/mb - Record a new Measurement Book entry with cumulative reconciliation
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

    // Internal technical officer permission check
    if (!canUserRecordMeasurement(user, project)) {
      return NextResponse.json(
        { error: "Unauthorized: Only authorized Site Engineers or Nodal Officers can record Measurement Book entries" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      scopeItemId,
      mbNumber,
      pageNumber,
      entryDate,
      workLocation,
      description,
      dimensionLength,
      dimensionBreadth,
      dimensionDepth,
      dimensionParticulars,
      measuredQuantity,
      unit,
      documentUrl,
      measuredByName,
      measuredByDesignation,
      checkedByName,
      contractorRepresentative,
      contractorAcknowledged = false,
      submissionChannel = "JOINT_MEASUREMENT",
      isExcessAuthorized = false,
      excessAuthorizationRef,
      remarks,
    } = body;

    if (!scopeItemId) {
      return NextResponse.json({ error: "Scope item (BOQ) reference is required" }, { status: 400 });
    }

    if (!mbNumber || !mbNumber.trim()) {
      return NextResponse.json({ error: "MB Number is required (e.g. 'MB-BGL-01')" }, { status: 400 });
    }

    const parsedPage = typeof pageNumber === "number" ? pageNumber : parseInt(String(pageNumber).replace(/\D+/g, ""), 10);
    if (isNaN(parsedPage)) {
      return NextResponse.json({ error: "Page number is required" }, { status: 400 });
    }

    const numMeasured = parseFloat(measuredQuantity);
    if (isNaN(numMeasured) || numMeasured <= 0) {
      return NextResponse.json({ error: "Measured quantity must be a positive number" }, { status: 400 });
    }

    const scopeItem = await db.contractScopeItem.findFirst({
      where: { id: scopeItemId, projectId },
    });
    if (!scopeItem) {
      return NextResponse.json({ error: "Selected ContractScopeItem does not belong to this project" }, { status: 404 });
    }

    // 1. Calculate previous cumulative accepted quantity
    const priorEntries = await db.measurementBookEntry.aggregate({
      _sum: { measuredQuantity: true },
      where: {
        scopeItemId,
        projectId,
        status: { not: "SUPERSEDED" },
      },
    });

    const previousCumulativeQty = Math.round((priorEntries._sum.measuredQuantity || 0) * 1000) / 1000;
    const newCumulativeQty = Math.round((previousCumulativeQty + numMeasured) * 1000) / 1000;
    const contractualQty = scopeItem.quantity !== null ? scopeItem.quantity : null;
    const balanceQty = contractualQty !== null ? Math.max(0, Math.round((contractualQty - newCumulativeQty) * 1000) / 1000) : null;

    // 2. Excess Quantity Detection & Explicit Identification (Never silently allow excess)
    let hasExcess = false;
    let excessQty = 0;
    if (contractualQty !== null && newCumulativeQty > contractualQty) {
      hasExcess = true;
      excessQty = Math.round((newCumulativeQty - contractualQty) * 1000) / 1000;
    }

    const channel = SUBMISSION_CHANNELS.includes(submissionChannel) ? submissionChannel : "JOINT_MEASUREMENT";
    const dateVal = entryDate ? new Date(entryDate) : new Date();

    const entry = await db.measurementBookEntry.create({
      data: {
        projectId,
        workId: project.workId,
        scopeItemId,
        mbNumber: mbNumber.trim(),
        pageNumber: parsedPage,
        entryDate: dateVal,
        workLocation: workLocation ? workLocation.trim() : "Project Site",
        description: description ? description.trim() : scopeItem.description,
        dimensionLength: dimensionLength ? parseFloat(dimensionLength) : null,
        dimensionBreadth: dimensionBreadth ? parseFloat(dimensionBreadth) : null,
        dimensionDepth: dimensionDepth ? parseFloat(dimensionDepth) : null,
        dimensionParticulars: dimensionParticulars
          ? dimensionParticulars.trim()
          : (determineMeasurementMethod(unit || scopeItem.unit).formulaLabel || null),
        measuredQuantity: numMeasured,
        unit: unit ? unit.trim() : (scopeItem.unit || "unit"),
        previousCumulativeQty,
        cumulativeQuantity: newCumulativeQty,
        contractualQuantity: contractualQty,
        balanceQuantity: balanceQty,
        isExcessAuthorized: Boolean(hasExcess && isExcessAuthorized && excessAuthorizationRef),
        excessQuantity: excessQty,
        excessAuthorizationRef: hasExcess && excessAuthorizationRef ? excessAuthorizationRef.trim() : null,
        documentUrl: documentUrl || null,
        measuredById: user.id,
        measuredByName: measuredByName ? measuredByName.trim() : (user.name || user.email || "Site Engineer"),
        measuredByDesignation: measuredByDesignation ? measuredByDesignation.trim() : "Assistant Engineer",
        checkedById: checkedByName ? user.id : null,
        checkedByName: checkedByName ? checkedByName.trim() : null,
        checkedAt: checkedByName ? new Date() : null,
        contractorRepresentative: contractorRepresentative ? contractorRepresentative.trim() : null,
        contractorAcknowledged: Boolean(contractorAcknowledged),
        contractorAcknowledgedAt: contractorAcknowledged ? new Date() : null,
        submissionChannel: channel,
        enteredById: user.id,
        status: checkedByName ? "CHECKED" : "RECORDED",
        remarks: remarks ? remarks.trim() : null,
      },
      include: {
        scopeItem: true,
      },
    });

    return NextResponse.json(entry, { status: 201 });
  } catch (err: any) {
    console.error("POST MB entry error:", err);
    return NextResponse.json({ error: err.message || "Failed to record MB entry" }, { status: 500 });
  }
}
