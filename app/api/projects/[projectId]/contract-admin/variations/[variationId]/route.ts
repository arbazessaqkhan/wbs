import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import {
  assertCanApproveContractDecision,
  calculateRevisedCompletionDate,
} from "@/lib/contract-administration";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; variationId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, variationId } = await params;
    const variation = await db.contractVariation.findUnique({
      where: { id: variationId },
      include: {
        project: true,
        items: {
          include: { scopeItem: true },
        },
      },
    });

    if (!variation || variation.projectId !== projectId) {
      return NextResponse.json({ error: "Variation not found" }, { status: 404 });
    }

    if (!canUserAccessPackage(user, variation.project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    return NextResponse.json(variation);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch variation" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string; variationId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { projectId, variationId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { assignedUsers: true, consortiumCompanies: true, scopeItems: true },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (!canUserAccessPackage(user, project)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const variation = await db.contractVariation.findUnique({
      where: { id: variationId },
      include: { items: true },
    });
    if (!variation || variation.projectId !== projectId) {
      return NextResponse.json({ error: "Variation not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = body.action || "UPDATE";

    if (action === "SUBMIT") {
      const updated = await db.contractVariation.update({
        where: { id: variationId },
        data: { status: "SUBMITTED" },
      });
      return NextResponse.json(updated);
    }

    if (action === "TECHNICAL_ASSESSMENT") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot perform technical assessment of variations." }, { status: 403 });
      }

      const updated = await db.contractVariation.update({
        where: { id: variationId },
        data: {
          status: "TECHNICAL_ASSESSMENT",
          technicalAssessmentRemarks: body.technicalAssessmentRemarks || body.remarks,
          technicalAssessedBy: user.name || "Technical Officer",
          technicalAssessedAt: new Date(),
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "FINANCE_SCRUTINY") {
      if (user.role === "CONTRACTOR" || user.role === "SITE_ENGINEER") {
        return NextResponse.json({ error: `Role '${user.role}' cannot perform finance scrutiny.` }, { status: 403 });
      }

      const updated = await db.contractVariation.update({
        where: { id: variationId },
        data: {
          status: "FINANCE_SCRUTINY",
          financeScrutinyRemarks: body.financeScrutinyRemarks || body.remarks,
          financeScrutinizedBy: user.name || "Finance Officer",
          financeScrutinizedAt: new Date(),
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "RECOMMEND") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot recommend variation approvals." }, { status: 403 });
      }

      const updated = await db.contractVariation.update({
        where: { id: variationId },
        data: {
          status: "RECOMMENDED",
          recommendationRemarks: body.recommendationRemarks || body.remarks,
          recommendedBy: user.name || "Nodal Officer",
          recommendedAt: new Date(),
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "APPROVE_VARIATION" || action === "RATIFY" || action === "REJECT") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      const delegation = assertCanApproveContractDecision(actorWithDelegation, "APPROVE_VARIATION", {
        projectId,
        workId: project.workId,
        createdById: variation.createdById,
        financialImpactRupees: variation.financialImpact,
      });

      if (action === "REJECT") {
        const updated = await db.contractVariation.update({
          where: { id: variationId },
          data: {
            status: "REJECTED",
            decisionReference: body.decisionReference || `VO-REJ-${Date.now()}`,
            decisionIssuedBy: user.name || "Competent Authority",
            decisionIssuedAt: new Date(),
            decisionRemarks: body.decisionRemarks || body.remarks || "Variation order rejected by competent authority.",
            delegationRef: delegation.delegationOrderRef,
          },
        });
        return NextResponse.json(updated);
      }

      // APPROVE or RATIFY: Transactional application to Contract Value, Scope Items & Revisions
      const newContractValue = Math.round((variation.previousContractValue + variation.financialImpact) * 100) / 100;
      const statusToSet = action === "RATIFY" ? "RATIFIED" : "APPROVED";

      const updated = await db.$transaction(async (tx) => {
        // 1. Update Project contract value and completion date if time impact
        const projectUpdateData: any = {
          contractValue: newContractValue,
        };

        let revisedCompDate: Date | null = null;
        if (variation.timeImpactDays > 0) {
          const baseDate = project.contractualCompletionDate || new Date();
          revisedCompDate = calculateRevisedCompletionDate(baseDate, variation.timeImpactDays);
          projectUpdateData.contractualCompletionDate = revisedCompDate;
        }

        await tx.project.update({
          where: { id: projectId },
          data: projectUpdateData,
        });

        // 2. Synchronize ContractScopeItem records and create ContractScopeRevisions
        for (const item of variation.items) {
          if (item.itemAction === "REVISE_QUANTITY_RATE" && item.scopeItemId) {
            const existingScope = await tx.contractScopeItem.findUnique({
              where: { id: item.scopeItemId },
            });

            if (existingScope) {
              const newRevNumber = existingScope.revisionNumber + 1;

              // Create scope revision record
              await tx.contractScopeRevision.create({
                data: {
                  scopeItemId: existingScope.id,
                  projectId,
                  revisionNumber: newRevNumber,
                  changeType: item.quantityChange !== 0 ? "QUANTITY_REVISED" : "RATE_REVISED",
                  previousQuantity: existingScope.quantity,
                  newQuantity: item.revisedQuantity,
                  previousRate: existingScope.acceptedRate,
                  newRate: item.effectiveRate,
                  previousAmount: existingScope.totalAmount,
                  newAmount: item.revisedAmount,
                  amendmentRef: variation.variationRef,
                  reason: variation.reason,
                  authorizedBy: user.name || "Competent Authority",
                  approvalStatus: "APPROVED",
                  delegationAuthority: delegation.delegationOrderRef,
                  effectiveDate: variation.variationDate,
                },
              });

              // Update scope item
              await tx.contractScopeItem.update({
                where: { id: existingScope.id },
                data: {
                  quantity: item.revisedQuantity,
                  acceptedRate: item.effectiveRate,
                  totalAmount: item.revisedAmount,
                  revisionNumber: newRevNumber,
                  status: "AMENDED",
                  amendmentReference: variation.variationRef,
                  amendmentDate: variation.variationDate,
                },
              });
            }
          } else if (item.itemAction === "ADD_NEW_ITEM") {
            // Create new scope item
            const newScopeItem = await tx.contractScopeItem.create({
              data: {
                projectId,
                itemType: "BOQ_ITEM",
                itemNumber: item.itemNumber,
                description: item.description,
                unit: item.unit,
                quantity: item.revisedQuantity,
                acceptedRate: item.effectiveRate,
                totalAmount: item.amountChange,
                technicalSpecification: item.technicalSpecification,
                status: "ACCEPTED",
                amendmentReference: variation.variationRef,
                amendmentDate: variation.variationDate,
                sourceDocumentRef: body.decisionReference || variation.variationRef,
                createdById: user.id,
              },
            });

            // Link item to newly created scope item
            await tx.contractVariationItem.update({
              where: { id: item.id },
              data: { scopeItemId: newScopeItem.id },
            });

            // Create initial scope revision record
            await tx.contractScopeRevision.create({
              data: {
                scopeItemId: newScopeItem.id,
                projectId,
                revisionNumber: 1,
                changeType: "CREATED",
                previousQuantity: 0,
                newQuantity: item.revisedQuantity,
                previousRate: 0,
                newRate: item.effectiveRate,
                previousAmount: 0,
                newAmount: item.amountChange,
                amendmentRef: variation.variationRef,
                reason: `Added via Variation Order ${variation.variationRef}`,
                authorizedBy: user.name || "Competent Authority",
                approvalStatus: "APPROVED",
                delegationAuthority: delegation.delegationOrderRef,
                effectiveDate: variation.variationDate,
              },
            });
          } else if (item.itemAction === "OMIT_ITEM" && item.scopeItemId) {
            const existingScope = await tx.contractScopeItem.findUnique({
              where: { id: item.scopeItemId },
            });

            if (existingScope) {
              const newRevNumber = existingScope.revisionNumber + 1;

              await tx.contractScopeRevision.create({
                data: {
                  scopeItemId: existingScope.id,
                  projectId,
                  revisionNumber: newRevNumber,
                  changeType: "CANCELLED",
                  previousQuantity: existingScope.quantity,
                  newQuantity: 0,
                  previousRate: existingScope.acceptedRate,
                  newRate: existingScope.acceptedRate,
                  previousAmount: existingScope.totalAmount,
                  newAmount: 0,
                  amendmentRef: variation.variationRef,
                  reason: `Omitted via Variation Order ${variation.variationRef}`,
                  authorizedBy: user.name || "Competent Authority",
                  approvalStatus: "APPROVED",
                  delegationAuthority: delegation.delegationOrderRef,
                  effectiveDate: variation.variationDate,
                },
              });

              await tx.contractScopeItem.update({
                where: { id: existingScope.id },
                data: {
                  quantity: 0,
                  totalAmount: 0,
                  revisionNumber: newRevNumber,
                  status: "CANCELLED",
                  amendmentReference: variation.variationRef,
                  amendmentDate: variation.variationDate,
                },
              });
            }
          }
        }

        // 3. Mark variation as approved/ratified
        return await tx.contractVariation.update({
          where: { id: variationId },
          data: {
            status: statusToSet,
            revisedContractValue: newContractValue,
            previousCompletionDate: project.contractualCompletionDate,
            revisedCompletionDate: revisedCompDate,
            decisionReference: body.decisionReference || `VO-ORDER-${Date.now()}`,
            decisionIssuedBy: user.name || "Competent Authority",
            decisionIssuedAt: new Date(),
            decisionRemarks: body.decisionRemarks || body.remarks || "Contract variation formally approved and ratified.",
            delegationRef: delegation.delegationOrderRef,
          },
          include: { items: true },
        });
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process variation action" }, { status: 400 });
  }
}

