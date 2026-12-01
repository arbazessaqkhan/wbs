import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canUserAccessPackage } from "@/lib/contract-rbac";
import {
  assertCanApproveContractDecision,
  evaluateBankGuaranteeStatus,
} from "@/lib/contract-administration";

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
      return NextResponse.json({ error: "Access denied to project securities" }, { status: 403 });
    }

    const bgs = await db.bankGuarantee.findMany({
      where: { projectId },
      include: {
        lifecycleEvents: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { expiryDate: "asc" },
    });

    // Evaluate live status and alerts for each BG
    const evaluatedBgs = bgs.map((bg) => {
      const evaluation = evaluateBankGuaranteeStatus(bg);
      return {
        ...bg,
        evaluation,
      };
    });

    return NextResponse.json(evaluatedBgs);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch securities" }, { status: 500 });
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
    const action = body.action;

    if (!action) {
      return NextResponse.json({ error: "Missing required 'action' field" }, { status: 400 });
    }

    const bgId = body.bankGuaranteeId;
    if (!bgId && action !== "REGISTER_BG") {
      return NextResponse.json({ error: "Missing 'bankGuaranteeId'" }, { status: 400 });
    }

    const existingBg = bgId
      ? await db.bankGuarantee.findUnique({ where: { id: bgId } })
      : null;

    if (bgId && (!existingBg || existingBg.projectId !== projectId)) {
      return NextResponse.json({ error: "Bank Guarantee not found" }, { status: 404 });
    }

    // 1. REGISTER NEW BG
    if (action === "REGISTER_BG") {
      if (!body.bgNumber || !body.issuingBank || !body.amount || !body.expiryDate) {
        return NextResponse.json({ error: "Missing required fields for Bank Guarantee registration" }, { status: 400 });
      }

      const amount = parseFloat(body.amount);
      const newBg = await db.bankGuarantee.create({
        data: {
          projectId,
          workId: project.workId,
          bgNumber: body.bgNumber.trim(),
          type: body.instrumentCategory || body.type || "PERFORMANCE_BG",
          instrumentCategory: body.instrumentCategory || body.type || "PERFORMANCE_BG",
          issuingBank: body.issuingBank.trim(),
          branchName: body.branchName ? body.branchName.trim() : null,
          amount,
          originalAmount: amount,
          securedObligation: body.securedObligation ? body.securedObligation.trim() : null,
          beneficiary: body.beneficiary ? body.beneficiary.trim() : "JKSPDC Ltd",
          issueDate: new Date(body.issueDate || new Date()),
          expiryDate: new Date(body.expiryDate),
          claimExpiryDate: body.claimExpiryDate ? new Date(body.claimExpiryDate) : null,
          documentUrl: body.documentUrl ? body.documentUrl.trim() : null,
          remarks: body.remarks ? body.remarks.trim() : null,
          isVerified: false,
          status: "ACTIVE",
          lifecycleEvents: {
            create: {
              eventType: "REGISTRATION",
              newExpiryDate: new Date(body.expiryDate),
              newClaimExpiryDate: body.claimExpiryDate ? new Date(body.claimExpiryDate) : null,
              newAmount: amount,
              reason: body.reason || "Initial instrument registration",
              remarks: body.remarks || null,
              referenceNumber: body.bgNumber,
              performedById: user.id,
              performedByName: user.name || "User",
              performedByRole: user.role,
            },
          },
        },
        include: { lifecycleEvents: true },
      });

      return NextResponse.json(newBg, { status: 201 });
    }

    // 2. VERIFY INSTRUMENT
    if (action === "VERIFY") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot verify Bank Guarantees." }, { status: 403 });
      }

      const updated = await db.bankGuarantee.update({
        where: { id: bgId },
        data: {
          isVerified: true,
          verificationDate: new Date(),
          verifiedBy: user.name || "Finance Officer",
          lifecycleEvents: {
            create: {
              eventType: "VERIFICATION",
              reason: body.reason || "Bank Guarantee confirmed with issuing bank via SFMS/official confirmation.",
              remarks: body.remarks || null,
              referenceNumber: body.verificationRef || `VER-${Date.now()}`,
              performedById: user.id,
              performedByName: user.name || "Finance Officer",
              performedByRole: user.role,
            },
          },
        },
        include: { lifecycleEvents: true },
      });

      return NextResponse.json(updated);
    }

    // 3. RENEWAL / EXTENSION
    if (action === "RENEW_EXTENSION") {
      if (user.role === "CONTRACTOR" || user.role === "SITE_ENGINEER") {
        return NextResponse.json(
          { error: `Role '${user.role}' has no legal authority to record Bank Guarantee renewals.` },
          { status: 403 }
        );
      }

      if (!body.newExpiryDate) {
        return NextResponse.json({ error: "Missing 'newExpiryDate' for renewal" }, { status: 400 });
      }

      const extRef = body.extensionLetterRef || body.orderReference || body.referenceNumber;
      if (!extRef || !extRef.trim()) {
        return NextResponse.json(
          { error: "Bank Guarantee renewal requires a valid extension letter reference or order reference." },
          { status: 400 }
        );
      }

      const newExpiry = new Date(body.newExpiryDate);
      const newClaim = body.newClaimExpiryDate ? new Date(body.newClaimExpiryDate) : null;

      // SAFEGUARD: Renewal preserves previous instrument values and maintains historical records
      const updated = await db.bankGuarantee.update({
        where: { id: bgId },
        data: {
          status: "EXTENDED",
          expiryDate: newExpiry,
          claimExpiryDate: newClaim || existingBg!.claimExpiryDate,
          lifecycleEvents: {
            create: {
              eventType: "RENEWAL_EXTENSION",
              previousExpiryDate: existingBg!.expiryDate,
              newExpiryDate: newExpiry,
              previousClaimExpiryDate: existingBg!.claimExpiryDate,
              newClaimExpiryDate: newClaim || existingBg!.claimExpiryDate,
              previousAmount: existingBg!.amount,
              newAmount: existingBg!.amount, // Preserves original value
              reason: body.reason || "Validity extended per contractual requirement.",
              remarks: body.remarks || null,
              referenceNumber: extRef,
              orderReference: body.orderReference || extRef,
              performedById: user.id,
              performedByName: user.name || "Officer",
              performedByRole: user.role,
              supportingDocUrls: JSON.stringify(body.supportingDocUrls || []),
            },
          },
        },
        include: { lifecycleEvents: true },
      });

      return NextResponse.json(updated);
    }

    // 4. AMENDMENT / VALUE REDUCTION
    if (action === "AMENDMENT_VALUE_REDUCTION") {
      if (user.role === "CONTRACTOR" || user.role === "SITE_ENGINEER") {
        return NextResponse.json(
          { error: `Role '${user.role}' has no authority to amend or reduce Bank Guarantees.` },
          { status: 403 }
        );
      }

      const newAmount = parseFloat(body.newAmount);
      if (isNaN(newAmount) || newAmount < 0) {
        return NextResponse.json({ error: "Valid 'newAmount' is required" }, { status: 400 });
      }

      // SAFEGUARD: If reducing value, require documented milestone/order reference & explicit delegation
      let delegationRef: string | null = null;
      if (newAmount < existingBg!.amount) {
        const documentedRef = body.milestoneRef || body.orderReference || body.decisionReference || body.referenceNumber;
        if (!documentedRef || !documentedRef.trim()) {
          return NextResponse.json(
            { error: "Bank Guarantee value reduction requires a documented milestone or authorised decision reference." },
            { status: 400 }
          );
        }

        const actorWithDelegation = {
          id: user.id,
          name: user.name || "Officer",
          role: user.role,
          email: user.email,
          companyId: user.companyId,
          financialDelegation: body.delegation,
        };

        const reductionAmount = existingBg!.amount - newAmount;
        // ADMIN does NOT automatically possess authority to reduce guarantee protection without explicit delegation
        const delegation = assertCanApproveContractDecision(actorWithDelegation, "REDUCE_BG", {
          projectId,
          workId: project.workId,
          bgAmountRupees: reductionAmount,
        });
        delegationRef = delegation.delegationOrderRef;
      }

      const amendmentRef = body.amendmentRef || body.orderReference || body.referenceNumber || `AMD-${Date.now()}`;

      const updated = await db.bankGuarantee.update({
        where: { id: bgId },
        data: {
          amount: newAmount,
          status: "AMENDED",
          lifecycleEvents: {
            create: {
              eventType: "AMENDMENT_VALUE_REDUCTION",
              previousAmount: existingBg!.amount,
              newAmount,
              reason: body.reason || (newAmount < existingBg!.amount ? "Partial release / value reduction against documented milestone." : "Instrument amendment."),
              remarks: body.remarks || (delegationRef ? `Sanctioned under Delegation Order: ${delegationRef}` : null),
              referenceNumber: amendmentRef,
              orderReference: body.orderReference || body.milestoneRef || amendmentRef,
              performedById: user.id,
              performedByName: user.name || "Officer",
              performedByRole: user.role,
            },
          },
        },
        include: { lifecycleEvents: true },
      });

      return NextResponse.json(updated);
    }

    // 5. INVOCATION NOTICE
    if (action === "INVOCATION_NOTICE") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot issue Bank Guarantee invocation notices." }, { status: 403 });
      }

      const updated = await db.bankGuarantee.update({
        where: { id: bgId },
        data: {
          status: "INVOCATION_PENDING",
          invocationNoticeRef: body.noticeReference || `INV-NOTICE-${Date.now()}`,
          lifecycleEvents: {
            create: {
              eventType: "INVOCATION_NOTICE",
              reason: body.reason || "Default notice issued to bank and contractor.",
              remarks: body.remarks || null,
              referenceNumber: body.noticeReference || `INV-NOTICE-${Date.now()}`,
              performedById: user.id,
              performedByName: user.name || "Officer",
              performedByRole: user.role,
            },
          },
        },
        include: { lifecycleEvents: true },
      });

      return NextResponse.json(updated);
    }

    // 6. INVOKE APPROVED
    if (action === "INVOKE_APPROVED") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      const invokeAmount = parseFloat(body.invokedAmount || existingBg!.amount);
      const delegation = assertCanApproveContractDecision(actorWithDelegation, "INVOKE_BG", {
        projectId,
        workId: project.workId,
        bgAmountRupees: invokeAmount,
      });

      const updated = await db.bankGuarantee.update({
        where: { id: bgId },
        data: {
          status: "INVOKED",
          invokedAmount: invokeAmount,
          invocationDate: new Date(),
          invocationOrderRef: body.invocationOrderRef || `INV-ORDER-${Date.now()}`,
          lifecycleEvents: {
            create: {
              eventType: "INVOCATION_APPROVED",
              previousAmount: existingBg!.amount,
              newAmount: 0,
              reason: body.reason || "Competent authority approved invocation due to contractual breach / default.",
              remarks: body.remarks || null,
              referenceNumber: body.invocationOrderRef || `INV-ORDER-${Date.now()}`,
              orderReference: body.invocationOrderRef || `INV-ORDER-${Date.now()}`,
              performedById: user.id,
              performedByName: user.name || "Sanctioning Authority",
              performedByRole: user.role,
              delegationRef: delegation.delegationOrderRef,
            },
          },
        },
        include: { lifecycleEvents: true },
      });

      return NextResponse.json(updated);
    }

    // 7. RELEASE CLEARANCE
    if (action === "RELEASE_CLEARANCE") {
      if (user.role === "CONTRACTOR") {
        return NextResponse.json({ error: "Contractors cannot record contractual release clearances." }, { status: 403 });
      }

      const updated = await db.bankGuarantee.update({
        where: { id: bgId },
        data: {
          status: "RELEASE_PENDING",
          releaseClearanceRef: body.clearanceRef || `CLEARANCE-${Date.now()}`,
          lifecycleEvents: {
            create: {
              eventType: "RELEASE_CLEARANCE",
              reason: body.reason || "Technical and financial clearance recorded; obligations fulfilled.",
              remarks: body.remarks || null,
              referenceNumber: body.clearanceRef || `CLEARANCE-${Date.now()}`,
              performedById: user.id,
              performedByName: user.name || "Officer",
              performedByRole: user.role,
            },
          },
        },
        include: { lifecycleEvents: true },
      });

      return NextResponse.json(updated);
    }

    // 8. RELEASE APPROVED
    if (action === "RELEASE_APPROVED") {
      const actorWithDelegation = {
        id: user.id,
        name: user.name || "Officer",
        role: user.role,
        email: user.email,
        companyId: user.companyId,
        financialDelegation: body.delegation,
      };

      const releaseAmount = parseFloat(body.releasedAmount || existingBg!.amount);
      const delegation = assertCanApproveContractDecision(actorWithDelegation, "RELEASE_BG", {
        projectId,
        workId: project.workId,
        bgAmountRupees: releaseAmount,
      });

      const updated = await db.bankGuarantee.update({
        where: { id: bgId },
        data: {
          status: "RELEASED",
          releasedAmount: releaseAmount,
          releaseDate: new Date(),
          releaseAuthority: user.name || "Competent Authority",
          releaseOrderRef: body.releaseOrderRef || `REL-ORDER-${Date.now()}`,
          lifecycleEvents: {
            create: {
              eventType: "RELEASE_APPROVED",
              previousAmount: existingBg!.amount,
              newAmount: 0,
              reason: body.reason || "Competent authority approved complete exoneration and release of security.",
              remarks: body.remarks || null,
              referenceNumber: body.releaseOrderRef || `REL-ORDER-${Date.now()}`,
              orderReference: body.releaseOrderRef || `REL-ORDER-${Date.now()}`,
              performedById: user.id,
              performedByName: user.name || "Sanctioning Authority",
              performedByRole: user.role,
              delegationRef: delegation.delegationOrderRef,
            },
          },
        },
        include: { lifecycleEvents: true },
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: `Unknown action '${action}'` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process security action" }, { status: 400 });
  }
}

