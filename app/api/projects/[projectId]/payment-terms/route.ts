import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage, canUserManageContract, PAYMENT_CALCULATION_BASES } from "@/lib/contract-rbac";

export const dynamic = "force-dynamic";

// GET /api/projects/[projectId]/payment-terms - List payment schedule terms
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

    const terms = await db.contractPaymentTerm.findMany({
      where: { projectId },
      orderBy: { sequence: "asc" },
    });

    return NextResponse.json(terms);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch payment terms" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/payment-terms - Add a payment schedule term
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

    // Strict authorization
    if (!canUserManageContract(user, project)) {
      return NextResponse.json(
        { error: "Unauthorized: Only authorized JKSPDC officers can define contract payment terms" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      milestoneName,
      sequence = 1,
      percentage,
      fixedAmount,
      calculationBasis = "PERCENTAGE_OF_CONTRACT_VALUE",
      applicableItemGroup,
      triggerEvent,
      requiredEvidence,
      contractReference,
      remarks,
    } = body;

    if (!milestoneName || !milestoneName.trim()) {
      return NextResponse.json({ error: "Milestone/Payment event name is required" }, { status: 400 });
    }

    if (!triggerEvent || !triggerEvent.trim()) {
      return NextResponse.json({ error: "Trigger event or contractual condition is required" }, { status: 400 });
    }

    const term = await db.contractPaymentTerm.create({
      data: {
        projectId,
        milestoneName: milestoneName.trim(),
        sequence: parseInt(sequence, 10) || 1,
        percentage: percentage !== undefined && percentage !== null && percentage !== "" ? parseFloat(percentage) : null,
        fixedAmount: fixedAmount !== undefined && fixedAmount !== null && fixedAmount !== "" ? parseFloat(fixedAmount) : null,
        calculationBasis: PAYMENT_CALCULATION_BASES.includes(calculationBasis) ? calculationBasis : "PERCENTAGE_OF_CONTRACT_VALUE",
        applicableItemGroup: applicableItemGroup ? applicableItemGroup.trim() : null,
        triggerEvent: triggerEvent.trim(),
        requiredEvidence: requiredEvidence ? requiredEvidence.trim() : null,
        contractReference: contractReference ? contractReference.trim() : null,
        remarks: remarks ? remarks.trim() : null,
      },
    });

    return NextResponse.json(term, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create payment term" }, { status: 500 });
  }
}

