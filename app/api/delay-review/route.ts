import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { notifyByRoles, notifyUser } from "@/lib/notify";

export const dynamic = "force-dynamic";

async function safeCreateDelayAnalytics(dataObj: any) {
  try {
    const prismaPayload: any = {
      plannedDate: dataObj.plannedDate || new Date(),
      actualOrCurrentDate: dataObj.actualOrCurrentDate || new Date(),
      delayDays: dataObj.delayDays || 0,
      classification: dataObj.classification || "NO_DELAY",
      reason: dataObj.reason || "",
      scope: dataObj.scope || "SPECIFIC_PHASE",
      ldPercentage: dataObj.ldPercentage || 0,
      ldApplied: !!dataObj.ldApplied,
      ldAmount: dataObj.ldAmount || 0,
      extensionDaysGranted: dataObj.extensionDaysGranted || 0,
      approvedByNodal: !!dataObj.approvedByNodal,
      requestedBy: dataObj.requestedBy || "ADMIN",
      requestStatus: dataObj.requestStatus || "PENDING",
      ldCalculationBasis: dataObj.ldCalculationBasis || "TOTAL_CONTRACT_VALUE",
      phaseValue: dataObj.phaseValue || 0,
      contractorExplanation: dataObj.contractorExplanation || null,
      contractorDocumentUrl: dataObj.contractorDocumentUrl || null,
      isForceMajeure: !!dataObj.isForceMajeure,
    };

    if (dataObj.projectId) {
      prismaPayload.project = { connect: { id: dataObj.projectId } };
    }
    if (dataObj.phaseId) {
      prismaPayload.phase = { connect: { id: dataObj.phaseId } };
    }

    return await db.delayAnalytics.create({
      data: prismaPayload,
    });
  } catch (err: any) {
    console.warn("Prisma relation connect creation failed, executing SQL raw insert:", err?.message || err);
    
    const recordId = "delay_" + Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
    const pDate = dataObj.plannedDate ? new Date(dataObj.plannedDate).toISOString() : new Date().toISOString();
    const aDate = dataObj.actualOrCurrentDate ? new Date(dataObj.actualOrCurrentDate).toISOString() : new Date().toISOString();

    await db.$executeRawUnsafe(
      `INSERT INTO "DelayAnalytics" (
        "id", "projectId", "phaseId", "plannedDate", "actualOrCurrentDate", "delayDays", 
        "classification", "reason", "scope", "ldPercentage", "ldApplied", "ldAmount", 
        "extensionDaysGranted", "approvedByNodal", "requestedBy", "requestStatus", 
        "ldCalculationBasis", "phaseValue", "contractorExplanation", "contractorDocumentUrl", 
        "isForceMajeure", "createdAt", "updatedAt"
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      recordId,
      dataObj.projectId || null,
      dataObj.phaseId || null,
      pDate,
      aDate,
      dataObj.delayDays || 0,
      dataObj.classification || "NO_DELAY",
      dataObj.reason || "",
      dataObj.scope || "SPECIFIC_PHASE",
      dataObj.ldPercentage || 0,
      dataObj.ldApplied ? 1 : 0,
      dataObj.ldAmount || 0,
      dataObj.extensionDaysGranted || 0,
      dataObj.approvedByNodal ? 1 : 0,
      dataObj.requestedBy || "ADMIN",
      dataObj.requestStatus || "PENDING",
      dataObj.ldCalculationBasis || "TOTAL_CONTRACT_VALUE",
      dataObj.phaseValue || 0,
      dataObj.contractorExplanation || null,
      dataObj.contractorDocumentUrl || null,
      dataObj.isForceMajeure ? 1 : 0,
      new Date().toISOString(),
      new Date().toISOString()
    );

    const created = await db.delayAnalytics.findUnique({ where: { id: recordId } });
    return created || { id: recordId, ...dataObj };
  }
}

async function shiftPhaseSchedule(projectId: string, targetPhaseId: string, extDays: number, ldApplied: boolean = false) {
  if (!extDays || extDays === 0) return;

  const targetPhase = await db.phase.findUnique({ where: { id: targetPhaseId } });
  if (!targetPhase || !targetPhase.plannedEnd) return;

  const shiftMs = extDays * 24 * 60 * 60 * 1000;
  const newTargetEnd = new Date(new Date(targetPhase.plannedEnd).getTime() + shiftMs);

  // Extend only the target phase plannedEnd by granted extension days.
  // Downstream phase planned dates remain fixed as scheduled.
  await db.phase.update({
    where: { id: targetPhaseId },
    data: {
      plannedEnd: newTargetEnd,
      status: ldApplied ? "LD_APPLICABLE" : (targetPhase.status === "DELAYED" || targetPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : targetPhase.status),
    },
  });
}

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
      select: { id: true, contractValue: true, title: true, maxLdPercentage: true },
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
      const dataObj: any = {
        projectId,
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
      };
      if (scope === "SPECIFIC_PHASE" && phaseId) {
        dataObj.phaseId = phaseId;
      }
      if (contractorDocumentUrl) {
        dataObj.contractorDocumentUrl = contractorDocumentUrl;
      }

      const record = await safeCreateDelayAnalytics(dataObj);

      try {
        await db.$executeRawUnsafe(
          `UPDATE "DelayAnalytics" SET "projectId" = ?, "scope" = ?, "requestedBy" = 'CONTRACTOR', "requestStatus" = 'PENDING', "contractorExplanation" = ?, "contractorDocumentUrl" = ? WHERE "id" = ?`,
          projectId,
          scope,
          reason.trim(),
          contractorDocumentUrl || null,
          record.id
        );
      } catch (_) { }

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
      } catch (_) { }

      return NextResponse.json({ success: true, record, message: "Time Extension Request submitted successfully for review!" });
    }

    // 2. CONTRACTOR SUBMITS CLARIFICATION / EXPLANATION / NOTE
    if (actionType === "CONTRACTOR_LD_EXPLANATION") {
      if (!recordId) {
        return NextResponse.json({ error: "Record ID is required for clarification response" }, { status: 400 });
      }
      if (!contractorExplanation || !contractorExplanation.trim()) {
        return NextResponse.json({ error: "Justification / clarification note is required" }, { status: 400 });
      }

      const updated = await db.delayAnalytics.update({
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
            subject: `[Contractor Clarification] Response Submitted for LD / EOT Record`,
            message: `Contractor (${user.name}) Clarification Note:\n${contractorExplanation.trim()}\nSupporting Doc: ${contractorDocumentUrl || "None"}`,
          },
        });
      } catch (_) { }

      try {
        await notifyByRoles(["NODAL_OFFICER", "ADMIN"], {
          title: "💬 Contractor Dispute / Clarification Received",
          message: `Contractor (${user.name}) submitted clarification on LD / Extension order: "${contractorExplanation.trim().slice(0, 100)}..."`,
          projectId,
        }, user.id);
      } catch (_) { }

      return NextResponse.json({ success: true, message: "Clarification note and document attachment submitted successfully for review!" });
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

      const decisionStatus = body.requestStatus || "APPROVED_WITHOUT_LD";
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

      if ((decisionStatus === "APPROVED_WITHOUT_LD" || decisionStatus === "APPROVED_WITH_LD") && extDays !== 0) {
        if (existingRecord.phaseId && existingRecord.scope === "SPECIFIC_PHASE") {
          await shiftPhaseSchedule(projectId, existingRecord.phaseId, extDays, isLdApplied);
        }

        try {
          const { recalculateProjectCpm } = await import("@/lib/cpm");
          await recalculateProjectCpm(projectId);
        } catch (_) { }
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

    let parsedLdPct = parseFloat(String(ldPercentage || 0)) || 0;
    const parsedExtDays = parseInt(String(extensionDays || 0), 10) || 0;
    const isForceMajeureEvent = actionType === "FORCE_MAJEURE_EOT" || actionType === "COMPANY_EMPLOYER_EXTENSION" || body.noLdCauseType === "FORCE_MAJEURE";
    const isJkspdcWithLd = actionType === "JKSPDC_DELAY_EOT_WITH_LD" || (actionType === "JKSPDC_DELAY_EOT" && body.applyLd === true);
    const isJkspdcWithoutLd = actionType === "JKSPDC_DEPARTMENT_DELAY_EOT" || actionType === "JKSPDC_DELAY_EOT_WITHOUT_LD" || (actionType === "JKSPDC_DELAY_EOT" && body.applyLd !== true);

    let baseValue = project.contractValue || 0;
    let targetPhaseObj: any = null;

    if (scope === "SPECIFIC_PHASE" && phaseId) {
      targetPhaseObj = await db.phase.findUnique({
        where: { id: phaseId },
        select: { id: true, phaseValue: true, plannedEnd: true, status: true },
      });
      const parsedPhaseVal = parseFloat(String(phaseValue || 0)) || 0;
      if (ldCalculationBasis === "PHASE_VALUE" || ldCalculationBasis === "MILESTONE_VALUE") {
        if (parsedPhaseVal > 0) {
          baseValue = parsedPhaseVal;
        } else if (targetPhaseObj?.phaseValue && targetPhaseObj.phaseValue > 0) {
          baseValue = targetPhaseObj.phaseValue;
        }
      }
    }

    const maxCapAmount = (baseValue * (project.maxLdPercentage || 10.0)) / 100;

    if (actionType === "INSTANT_FLAT_LD") {
      classification = "INSTANT_FLAT_LD_PENALTY";
      const rawFlat = parseFloat(String(customLdAmount || 0));
      if (rawFlat <= 0) {
        return NextResponse.json({ error: "Please enter a valid flat LD penalty amount greater than ₹0." }, { status: 400 });
      }
      ldApplied = true;
      computedLdAmount = Math.min(rawFlat, maxCapAmount);
      computedLdAmount = Math.round(computedLdAmount * 100) / 100;
      grantedExtensionDays = 0;
      parsedLdPct = 0;
    } else if (isForceMajeureEvent) {
      classification = "FORCE_MAJEURE_OR_EMPLOYER_DELAY_EOT";
      grantedExtensionDays = parsedExtDays;
      ldApplied = false;
      computedLdAmount = 0;
      parsedLdPct = 0;
    } else if (actionType === "LD_IMPOSITION") {
      classification = "CONTRACTOR_DELAY_LD_IMPOSED";
      if (parsedLdPct > 0 || (customLdAmount && parseFloat(String(customLdAmount)) > 0)) {
        ldApplied = true;
        if (customLdAmount && parseFloat(String(customLdAmount)) > 0) {
          computedLdAmount = parseFloat(String(customLdAmount));
        } else if (parsedLdPct > 0) {
          computedLdAmount = (baseValue * parsedLdPct) / 100;
        }
        computedLdAmount = Math.min(computedLdAmount, maxCapAmount);
        computedLdAmount = Math.round(computedLdAmount * 100) / 100;
      } else {
        ldApplied = false;
        computedLdAmount = 0;
      }
    } else if (isJkspdcWithLd || isJkspdcWithoutLd || actionType === "ADMIN_DIRECT_EOT") {
      grantedExtensionDays = parsedExtDays;
      if (parsedLdPct > 0 || (customLdAmount && parseFloat(String(customLdAmount)) > 0)) {
        classification = "JKSPDC_EXTENSION_WITH_LD";
        ldApplied = true;

        if (customLdAmount && parseFloat(String(customLdAmount)) > 0) {
          computedLdAmount = parseFloat(String(customLdAmount));
        } else {
          computedLdAmount = (baseValue * parsedLdPct) / 100;
        }
        computedLdAmount = Math.min(computedLdAmount, maxCapAmount);
        computedLdAmount = Math.round(computedLdAmount * 100) / 100;
      } else {
        classification = "JKSPDC_DEPARTMENT_DELAY_EOT";
        ldApplied = false;
        computedLdAmount = 0;
        parsedLdPct = 0;
      }
    }

    if (phaseId && scope === "SPECIFIC_PHASE") {
      try {
        await db.phase.update({
          where: { id: phaseId },
          data: {
            status: ldApplied ? "LD_APPLICABLE" : undefined,
            customLdPercentage: parsedLdPct > 0 ? parsedLdPct : undefined,
            ldCalculationBasis: ldCalculationBasis || undefined,
            phaseValue: parseFloat(String(phaseValue || 0)) > 0 ? parseFloat(String(phaseValue)) : undefined,
          },
        });
      } catch (_) { }
    }

    if (grantedExtensionDays !== 0 && scope === "SPECIFIC_PHASE" && phaseId) {
      await shiftPhaseSchedule(projectId, phaseId, grantedExtensionDays, ldApplied);
    }

    const pDate = plannedDate ? new Date(plannedDate) : new Date();
    const aDate = actualDate ? new Date(actualDate) : new Date();

    const dataObj: any = {
      projectId,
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
      requestStatus: actionType === "LD_IMPOSITION" ? "APPROVED_WITH_LD" : ldApplied ? "APPROVED_WITH_LD" : "APPROVED_WITHOUT_LD",
      ldCalculationBasis: ldCalculationBasis || "TOTAL_CONTRACT_VALUE",
      phaseValue: parseFloat(String(phaseValue || 0)) || 0,
      isForceMajeure: isForceMajeureEvent,
    };
    if (scope === "SPECIFIC_PHASE" && phaseId) {
      dataObj.phaseId = phaseId;
    }

    const record = await safeCreateDelayAnalytics(dataObj);

    try {
      await db.$executeRawUnsafe(
        `UPDATE "DelayAnalytics" SET "projectId" = ?, "phaseId" = ?, "scope" = ?, "ldPercentage" = ?, "requestedBy" = ?, "requestStatus" = ?, "ldCalculationBasis" = ?, "isForceMajeure" = ? WHERE "id" = ?`,
        projectId,
        scope === "SPECIFIC_PHASE" && phaseId ? phaseId : null,
        scope,
        parsedLdPct,
        requestedBy || "ADMIN",
        ldApplied ? "APPROVED_WITH_LD" : "APPROVED_WITHOUT_LD",
        ldCalculationBasis || "TOTAL_CONTRACT_VALUE",
        isForceMajeureEvent ? 1 : 0,
        record.id
      );
    } catch (_) { }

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

      // Comprehensive Notifications by Role for LD / EOT Orders
      const projTitle = (await db.project.findUnique({ where: { id: projectId }, select: { title: true } }))?.title || projectId;
      const isInstant = classification === "INSTANT_FLAT_LD_PENALTY";
      const hasLd = computedLdAmount > 0;
      const scopeLabel = scope === "ENTIRE_PROJECT" ? "Entire Project" : "Phase WBS";

      if (isInstant) {
        // Instant Flat LD Penalty
        await notifyByRoles(["CONTRACTOR"], {
          title: "⚡ Immediate LD Penalty Imposed",
          message: `An immediate LD penalty of ₹${computedLdAmount.toLocaleString("en-IN")} has been imposed on ${scopeLabel} for project '${projTitle}'. Recovery applies to next payment.`,
          projectId,
        }, user.id);
        await notifyByRoles(["FINANCE_OFFICER"], {
          title: "⚡ Action Required — Instant LD Deduction",
          message: `Immediate LD penalty of ₹${computedLdAmount.toLocaleString("en-IN")} must be deducted from the next RA Bill for project '${projTitle}'.`,
          projectId,
        }, user.id);
        await notifyByRoles(["NODAL_OFFICER", "ADMIN", "MANAGEMENT"], {
          title: "⚡ Instant LD Issued",
          message: `Instant LD penalty ₹${computedLdAmount.toLocaleString("en-IN")} issued on '${projTitle}' (${scopeLabel}) by ${user.name || user.role}.`,
          projectId,
        }, user.id);
      } else if (hasLd) {
        // Scheduled LD / EOT with LD
        await notifyByRoles(["CONTRACTOR"], {
          title: "⚠️ Time Extension Granted with LD Penalty",
          message: `Extension of +${grantedExtensionDays} days granted with LD penalty ₹${computedLdAmount.toLocaleString("en-IN")} on ${scopeLabel} for '${projTitle}'. Deducted if deadline lapses.`,
          projectId,
        }, user.id);
        await notifyByRoles(["FINANCE_OFFICER"], {
          title: "📋 LD Deduction Tracking",
          message: `Scheduled LD penalty ₹${computedLdAmount.toLocaleString("en-IN")} tracked for '${projTitle}' (${scopeLabel}). Active upon deadline expiry.`,
          projectId,
        }, user.id);
        await notifyByRoles(["NODAL_OFFICER", "ADMIN", "MANAGEMENT"], {
          title: "⚠️ EOT with LD Order Issued",
          message: `Extension +${grantedExtensionDays}d with LD ₹${computedLdAmount.toLocaleString("en-IN")} issued for '${projTitle}'.`,
          projectId,
        }, user.id);
      } else {
        // EOT Without LD
        await notifyByRoles(["CONTRACTOR"], {
          title: "⏱️ Time Extension Granted (No Penalty)",
          message: `Time extension of +${grantedExtensionDays} day(s) granted for '${projTitle}' (${scopeLabel}) with zero financial penalty.`,
          projectId,
        }, user.id);
        await notifyByRoles(["NODAL_OFFICER", "ADMIN", "MANAGEMENT", "FINANCE_OFFICER"], {
          title: "⏱️ EOT Granted (No LD)",
          message: `Time extension of +${grantedExtensionDays} day(s) granted for '${projTitle}' without LD penalty.`,
          projectId,
        }, user.id);
      }
    } catch (_) { }

    try {
      const { recalculateProjectCpm } = await import("@/lib/cpm");
      await recalculateProjectCpm(projectId);
    } catch (_) { }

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
// File updated

