import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { forbidden } = await requireRole(req, "attributeDelay");
    if (forbidden) return forbidden;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const phaseId = searchParams.get("phaseId");

    let whereClause: any = {};
    if (projectId) {
      const projectPhases = await db.phase.findMany({
        where: { projectId },
        select: { id: true },
      });
      const phaseIds = projectPhases.map((p) => p.id);

      whereClause = {
        OR: [
          { projectId },
          { phaseId: { in: phaseIds } }
        ]
      };
    } else if (phaseId) {
      whereClause.phaseId = phaseId;
    }

    const records = await db.delayAnalytics.findMany({
      where: whereClause,
      include: {
        phase: {
          select: { id: true, title: true, sequenceOrder: true, customLdPercentage: true, ldCalculationBasis: true, phaseValue: true },
        },
        project: {
          select: { id: true, title: true, code: true, contractValue: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Compute totals
    const totalLdAmount = records.reduce((sum, r) => (r.ldApplied ? sum + (r.ldAmount || 0) : sum), 0);
    const additionalEotDays = records.reduce((sum, r) => sum + (r.extensionDaysGranted || 0), 0);

    return NextResponse.json({
      records,
      totalLdAmount,
      additionalEotDays,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch delay records" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, forbidden } = await requireRole(req, "attributeDelay");
    if (forbidden) return forbidden;

    const body = await req.json();
    const {
      projectId,
      phaseId,
      actionType,
      scope = "SPECIFIC_PHASE",
      ldPercentage = 0,
      customLdAmount = 0,
      extensionDays = 0,
      reason,
      plannedDate,
      actualDate,
      requestedBy = "ADMIN",
      ldCalculationBasis = "TOTAL_CONTRACT_VALUE",
      phaseValue = 0,
      contractorExplanation,
      contractorDocumentUrl,
      recordId,
      adminDecisionRemarks,
    } = body;

    if (!projectId) {
      return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, contractValue: true, title: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // 1. CONTRACTOR SUBMITS TIME EXTENSION REQUEST
    if (actionType === "CONTRACTOR_EOT_REQUEST") {
      if (!reason || !reason.trim()) {
        return NextResponse.json({ error: "Reason for time extension is required" }, { status: 400 });
      }
      if (!extensionDays || parseInt(String(extensionDays)) <= 0) {
        return NextResponse.json({ error: "Requested extension days must be greater than 0" }, { status: 400 });
      }

      const parsedExtDays = parseInt(String(extensionDays), 10);
      const record = await db.delayAnalytics.create({
        data: {
          projectId,
          phaseId: scope === "SPECIFIC_PHASE" ? phaseId || null : null,
          plannedDate: plannedDate ? new Date(plannedDate) : new Date(),
          actualOrCurrentDate: actualDate ? new Date(actualDate) : new Date(),
          delayDays: parsedExtDays,
          classification: "CONTRACTOR_REQUESTED_EOT",
          reason: reason.trim(),
          scope,
          requestedBy: "CONTRACTOR",
          requestStatus: "PENDING",
          extensionDaysGranted: parsedExtDays,
          approvedByNodal: false,
          ldApplied: false,
          ldAmount: 0,
          contractorExplanation: reason.trim(),
          contractorDocumentUrl: contractorDocumentUrl || null,
        },
      });

      // Update extra fields via SQL fallback
      try {
        await db.$executeRawUnsafe(
          `UPDATE "DelayAnalytics" SET "projectId" = ?, "scope" = ?, "requestedBy" = 'CONTRACTOR', "requestStatus" = 'PENDING', "contractorExplanation" = ?, "contractorDocumentUrl" = ? WHERE "id" = ?`,
          projectId,
          scope,
          reason.trim(),
          contractorDocumentUrl || null,
          record.id
        );
      } catch (_) {}

      // Log Communication Audit
      try {
        await db.communication.create({
          data: {
            projectId,
            senderId: user.id,
            recipientRole: "NODAL_OFFICER",
            subject: `[Time Extension Request] Contractor Submitted +${parsedExtDays} Days EOT`,
            message: `Contractor (${user.name}) requested Time Extension of +${parsedExtDays} days.\nScope: ${scope}\nReason: ${reason.trim()}`,
          },
        });
      } catch (_) {}

      return NextResponse.json({ success: true, record, message: "Time Extension Request submitted successfully for review!" });
    }

    // 2. CONTRACTOR SUBMITS EXPLANATION FOR IMPOSED LD
    if (actionType === "CONTRACTOR_LD_EXPLANATION") {
      if (!recordId) {
        return NextResponse.json({ error: "Record ID is required for LD response" }, { status: 400 });
      }
      if (!contractorExplanation || !contractorExplanation.trim()) {
        return NextResponse.json({ error: "Justification / explanation for delay is required" }, { status: 400 });
      }

      await db.delayAnalytics.update({
        where: { id: recordId },
        data: {
          contractorExplanation: contractorExplanation.trim(),
          contractorDocumentUrl: contractorDocumentUrl || null,
          contractorRespondedAt: new Date(),
          requestStatus: "PENDING_ADMIN_REVIEW",
        },
      });

      try {
        await db.communication.create({
          data: {
            projectId,
            senderId: user.id,
            recipientRole: "NODAL_OFFICER",
            subject: `[Contractor LD Explanation] Response Submitted for LD Record`,
            message: `Contractor Explanation:\n${contractorExplanation.trim()}\nSupporting Doc: ${contractorDocumentUrl || "None"}`,
          },
        });
      } catch (_) {}

      return NextResponse.json({ success: true, message: "Contractor explanation for LD submitted successfully!" });
    }

    // 3. ADMIN REVIEW CONTRACTOR REQUEST (APPROVE / REJECT / WAIVE LD)
    if (actionType === "ADMIN_DECISION_ON_EOT_OR_LD") {
      if (!recordId) {
        return NextResponse.json({ error: "Record ID is required for review" }, { status: 400 });
      }

      const existingRecord = await db.delayAnalytics.findUnique({ where: { id: recordId } });
      if (!existingRecord) {
        return NextResponse.json({ error: "Record not found" }, { status: 404 });
      }

      const decisionStatus = body.requestStatus || "APPROVED_WITHOUT_LD"; // APPROVED_WITHOUT_LD, APPROVED_WITH_LD, REJECTED, WAIVED
      const isLdApplied = decisionStatus === "APPROVED_WITH_LD";
      const isLdWaived = decisionStatus === "WAIVED" || decisionStatus === "APPROVED_WITHOUT_LD";

      let newLdAmount = existingRecord.ldAmount;
      if (isLdWaived) {
        newLdAmount = 0;
      } else if (isLdApplied && (ldPercentage || customLdAmount)) {
        const baseValue = (ldCalculationBasis === "PHASE_VALUE" && phaseValue > 0) ? phaseValue : project.contractValue;
        if (customLdAmount && parseFloat(String(customLdAmount)) > 0) {
          newLdAmount = parseFloat(String(customLdAmount));
        } else if (ldPercentage && parseFloat(String(ldPercentage)) > 0) {
          newLdAmount = (baseValue * parseFloat(String(ldPercentage))) / 100;
        }
      }

      const extDays = parseInt(String(extensionDays || existingRecord.extensionDaysGranted || 0), 10);

      await db.delayAnalytics.update({
        where: { id: recordId },
        data: {
          requestStatus: decisionStatus,
          approvedByNodal: true,
          ldApplied: !isLdWaived && (isLdApplied || existingRecord.ldApplied),
          ldAmount: newLdAmount,
          extensionDaysGranted: extDays,
          adminDecisionRemarks: adminDecisionRemarks || reason || "Admin Decision Processed",
        },
      });

      // If extension approved, shift phase / project baseline
      if ((decisionStatus === "APPROVED_WITHOUT_LD" || decisionStatus === "APPROVED_WITH_LD") && extDays > 0) {
        if (existingRecord.phaseId) {
          const targetPhase = await db.phase.findUnique({ where: { id: existingRecord.phaseId } });
          if (targetPhase && targetPhase.plannedEnd) {
            const currentEnd = new Date(targetPhase.plannedEnd);
            const newEnd = new Date(currentEnd.getTime() + extDays * 24 * 60 * 60 * 1000);
            await db.phase.update({
              where: { id: existingRecord.phaseId },
              data: {
                plannedEnd: newEnd,
                status: targetPhase.status === "DELAYED" || targetPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : targetPhase.status,
              },
            });
          }
        } else {
          // Project-wide shift across all phases
          const projectPhases = await db.phase.findMany({ where: { projectId } });
          for (const p of projectPhases) {
            if (p.plannedEnd) {
              const currentEnd = new Date(p.plannedEnd);
              const newEnd = new Date(currentEnd.getTime() + extDays * 24 * 60 * 60 * 1000);
              await db.phase.update({
                where: { id: p.id },
                data: {
                  plannedEnd: newEnd,
                  status: p.status === "DELAYED" || p.status === "LD_APPLICABLE" ? "IN_PROGRESS" : p.status,
                },
              });
            }
          }
        }

        try {
          const { recalculateProjectCpm } = await import("@/lib/cpm");
          await recalculateProjectCpm(projectId);
        } catch (_) {}
      }

      return NextResponse.json({ success: true, message: `Admin Order Processed: ${decisionStatus}` });
    }

    // 4. ADMIN / NODAL DIRECT TIME EXTENSION & LD IMPOSITION / WAIVER
    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Contractual justification / reason is required" }, { status: 400 });
    }

    let classification = "NO_DELAY";
    let ldApplied = false;
    let computedLdAmount = 0;
    let grantedExtensionDays = 0;

    const parsedLdPct = parseFloat(String(ldPercentage || 0)) || 0;
    const parsedExtDays = parseInt(String(extensionDays || 0), 10) || 0;
    const isForceMajeureEvent = actionType === "FORCE_MAJEURE_EOT" || actionType === "COMPANY_EMPLOYER_EXTENSION";

    if (actionType === "LD_IMPOSITION") {
      classification = "CONTRACTOR_DELAY_LD_IMPOSED";
      ldApplied = true;

      let baseValue = project.contractValue || 0;
      if (scope === "SPECIFIC_PHASE" && phaseId && ldCalculationBasis === "PHASE_VALUE") {
        const targetPhase = await db.phase.findUnique({ where: { id: phaseId }, select: { phaseValue: true } });
        if (targetPhase?.phaseValue && targetPhase.phaseValue > 0) {
          baseValue = targetPhase.phaseValue;
        }
      }

      if (customLdAmount && parseFloat(String(customLdAmount)) > 0) {
        computedLdAmount = parseFloat(String(customLdAmount));
      } else if (parsedLdPct > 0) {
        computedLdAmount = (baseValue * parsedLdPct) / 100;
      }

      if (phaseId && scope === "SPECIFIC_PHASE") {
        try {
          await db.phase.update({
            where: { id: phaseId },
            data: { status: "LD_APPLICABLE" },
          });
        } catch (_) {}
      }
    } else if (actionType === "JKSPDC_DELAY_EOT" || isForceMajeureEvent || actionType === "ADMIN_DIRECT_EOT") {
      classification = isForceMajeureEvent
        ? "FORCE_MAJEURE_OR_EMPLOYER_DELAY_EOT"
        : actionType === "JKSPDC_DELAY_EOT"
        ? "JKSPDC_DEPARTMENT_DELAY_EOT"
        : "COMPANY_ADMIN_GRANTED_EOT";
      grantedExtensionDays = parsedExtDays;

      if (scope === "SPECIFIC_PHASE" && phaseId) {
        const targetPhase = await db.phase.findUnique({ where: { id: phaseId } });
        if (targetPhase && targetPhase.plannedEnd) {
          const currentEnd = new Date(targetPhase.plannedEnd);
          const newPlannedEnd = new Date(currentEnd.getTime() + grantedExtensionDays * 24 * 60 * 60 * 1000);
          await db.phase.update({
            where: { id: phaseId },
            data: {
              plannedEnd: newPlannedEnd,
              status: targetPhase.status === "DELAYED" || targetPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : targetPhase.status,
            },
          });
        }
      } else {
        // ENTIRE PROJECT (Force Majeure / Company Extension)
        const projectPhases = await db.phase.findMany({ where: { projectId } });
        for (const p of projectPhases) {
          if (p.plannedEnd) {
            const currentEnd = new Date(p.plannedEnd);
            const newPlannedEnd = new Date(currentEnd.getTime() + grantedExtensionDays * 24 * 60 * 60 * 1000);
            await db.phase.update({
              where: { id: p.id },
              data: {
                plannedEnd: newPlannedEnd,
                status: p.status === "DELAYED" || p.status === "LD_APPLICABLE" ? "IN_PROGRESS" : p.status,
              },
            });
          }
        }
      }
    }

    const pDate = plannedDate ? new Date(plannedDate) : new Date();
    const aDate = actualDate ? new Date(actualDate) : new Date();

    const record = await db.delayAnalytics.create({
      data: {
        projectId,
        phaseId: scope === "SPECIFIC_PHASE" ? phaseId || null : null,
        plannedDate: pDate,
        actualOrCurrentDate: aDate,
        delayDays: grantedExtensionDays,
        classification,
        reason: reason.trim(),
        scope,
        ldPercentage: parsedLdPct,
        ldApplied,
        ldAmount: computedLdAmount,
        extensionDaysGranted: grantedExtensionDays,
        approvedByNodal: user?.role === "NODAL_OFFICER" || user?.role === "ADMIN",
        requestedBy: requestedBy || "ADMIN",
        requestStatus: ldApplied ? "APPROVED_WITH_LD" : "APPROVED_WITHOUT_LD",
        ldCalculationBasis: ldCalculationBasis || "TOTAL_CONTRACT_VALUE",
        phaseValue: parseFloat(String(phaseValue || 0)) || 0,
        isForceMajeure: isForceMajeureEvent,
      },
    });

    try {
      await db.$executeRawUnsafe(
        `UPDATE "DelayAnalytics" SET "projectId" = ?, "scope" = ?, "ldPercentage" = ?, "requestedBy" = ?, "requestStatus" = ?, "ldCalculationBasis" = ?, "isForceMajeure" = ? WHERE "id" = ?`,
        projectId,
        scope,
        parsedLdPct,
        requestedBy || "ADMIN",
        ldApplied ? "APPROVED_WITH_LD" : "APPROVED_WITHOUT_LD",
        ldCalculationBasis || "TOTAL_CONTRACT_VALUE",
        isForceMajeureEvent ? 1 : 0,
        record.id
      );
    } catch (_) {}

    // Communication Audit Log
    try {
      await db.communication.create({
        data: {
          projectId,
          senderId: user.id,
          recipientRole: "CONTRACTOR",
          subject: `[LD & EOT Formal Order] ${classification.replace(/_/g, " ")}`,
          message: `Official Order (${user.name} - ${user.role}):\nClassification: ${classification}\nScope: ${scope}\nLD Imposed: ₹${computedLdAmount.toLocaleString("en-IN")}\nExtension Granted: ${grantedExtensionDays} Day(s)\nJustification: ${reason.trim()}`,
        },
      });
    } catch (_) {}

    // Recalculate CPM schedule
    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) {}

    return NextResponse.json({
      success: true,
      record: {
        ...record,
        projectId,
        scope,
        ldPercentage: parsedLdPct,
      },
      message: `Delay & Time Extension record processed successfully!`,
    });
  } catch (error: any) {
    console.error("Delay review submission error:", error);
    return NextResponse.json({ error: error.message || "Failed to process delay & extension review" }, { status: 500 });
  }
}
