import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";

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
      } catch (_) { }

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

      // Send Communication Log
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

      // Send in-app Notification to all Nodal Officers and Admins
      try {
        const nodalAdminUsers = await db.user.findMany({
          where: {
            role: { in: ["ADMIN", "NODAL_OFFICER"] },
            isActive: true,
          },
          select: { id: true },
        });

        for (const targetUser of nodalAdminUsers) {
          await db.notification.create({
            data: {
              userId: targetUser.id,
              projectId,
              title: `Contractor Clarification Note Received`,
              message: `Contractor (${user.name}) submitted clarification on LD / Extension order: "${contractorExplanation.trim().slice(0, 100)}..."`,
            },
          });
        }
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
          // Project-wide shift
          const projectPhases = await db.phase.findMany({ where: { projectId }, orderBy: { sequenceOrder: "asc" } });
          if (projectPhases.length > 0) {
            const lastPhase = projectPhases[projectPhases.length - 1];
            if (lastPhase && lastPhase.plannedEnd) {
              const currentEnd = new Date(lastPhase.plannedEnd);
              const newEnd = new Date(currentEnd.getTime() + extDays * 24 * 60 * 60 * 1000);
              await db.phase.update({
                where: { id: lastPhase.id },
                data: {
                  plannedEnd: newEnd,
                  status: lastPhase.status === "DELAYED" || lastPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : lastPhase.status,
                },
              });
            }
            for (const p of projectPhases) {
              if (p.id !== lastPhase.id && (p.status === "DELAYED" || p.status === "LD_APPLICABLE")) {
                await db.phase.update({
                  where: { id: p.id },
                  data: { status: "IN_PROGRESS" },
                });
              }
            }
          }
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

    const parsedLdPct = parseFloat(String(ldPercentage || 0)) || 0;
    const parsedExtDays = parseInt(String(extensionDays || 0), 10) || 0;
    const isForceMajeureEvent = actionType === "FORCE_MAJEURE_EOT" || actionType === "COMPANY_EMPLOYER_EXTENSION";
    const isJkspdcWithLd = actionType === "JKSPDC_DELAY_EOT_WITH_LD" || (actionType === "JKSPDC_DELAY_EOT" && body.applyLd === true);
    const isJkspdcWithoutLd = actionType === "JKSPDC_DELAY_EOT_WITHOUT_LD" || (actionType === "JKSPDC_DELAY_EOT" && body.applyLd !== true);

    // Determine base value for LD calculation (Phase Value vs Project Contract Value)
    let baseValue = project.contractValue || 0;
    let targetPhaseObj: any = null;

    if (scope === "SPECIFIC_PHASE" && phaseId) {
      targetPhaseObj = await db.phase.findUnique({
        where: { id: phaseId },
        select: { id: true, phaseValue: true, plannedEnd: true, status: true },
      });
      if (ldCalculationBasis === "PHASE_VALUE" || ldCalculationBasis === "MILESTONE_VALUE") {
        if (targetPhaseObj?.phaseValue && targetPhaseObj.phaseValue > 0) {
          baseValue = targetPhaseObj.phaseValue;
        } else if (phaseValue && parseFloat(String(phaseValue)) > 0) {
          baseValue = parseFloat(String(phaseValue));
        }
      }
    }

    const maxCapAmount = (baseValue * (project.maxLdPercentage || 10.0)) / 100;

    // === CASE A: LD IMPOSITION ONLY (No Extension) ===
    if (actionType === "LD_IMPOSITION") {
      classification = "CONTRACTOR_DELAY_LD_IMPOSED";
      ldApplied = true;

      let targetPlannedEnd: Date | null = null;
      if (targetPhaseObj?.plannedEnd) {
        targetPlannedEnd = new Date(targetPhaseObj.plannedEnd);
      } else {
        const projectPhases = await db.phase.findMany({
          where: { projectId },
          orderBy: { sequenceOrder: "asc" },
          select: { plannedEnd: true },
        });
        const lastPhase = projectPhases.length > 0 ? projectPhases[projectPhases.length - 1] : null;
        if (lastPhase?.plannedEnd) targetPlannedEnd = new Date(lastPhase.plannedEnd);
      }

      const now = new Date();
      const isPastTargetDate = targetPlannedEnd ? now.getTime() > targetPlannedEnd.getTime() : false;
      const delayDays = isPastTargetDate && targetPlannedEnd
        ? Math.max(1, Math.ceil((now.getTime() - targetPlannedEnd.getTime()) / (1000 * 60 * 60 * 24)))
        : 7;
      const delayWeeks = Math.max(1, Math.ceil(delayDays / 7));

      if (customLdAmount && parseFloat(String(customLdAmount)) > 0) {
        computedLdAmount = parseFloat(String(customLdAmount));
      } else if (parsedLdPct > 0) {
        const perWeekRate = (baseValue * parsedLdPct) / 100;
        computedLdAmount = delayWeeks * perWeekRate;
      }
      computedLdAmount = Math.min(computedLdAmount, maxCapAmount);
      computedLdAmount = Math.round(computedLdAmount * 100) / 100;

      if (phaseId && scope === "SPECIFIC_PHASE") {
        try {
          await db.phase.update({
            where: { id: phaseId },
            data: { status: "LD_APPLICABLE" },
          });
        } catch (_) { }
      }
    } 
    // === CASE B: JKSPDC EXTENSION WITH LD (Extension Granted + LD Imposed) ===
    else if (isJkspdcWithLd) {
      classification = "JKSPDC_EXTENSION_WITH_LD";
      grantedExtensionDays = parsedExtDays;
      ldApplied = true;

      const delayWeeks = Math.max(1, Math.ceil(grantedExtensionDays / 7));
      if (customLdAmount && parseFloat(String(customLdAmount)) > 0) {
        computedLdAmount = parseFloat(String(customLdAmount));
      } else if (parsedLdPct > 0) {
        const perWeekRate = (baseValue * parsedLdPct) / 100;
        computedLdAmount = delayWeeks * perWeekRate;
      } else {
        // Default 0.5% per week if not specified
        const perWeekRate = (baseValue * 0.5) / 100;
        computedLdAmount = delayWeeks * perWeekRate;
      }
      computedLdAmount = Math.min(computedLdAmount, maxCapAmount);
      computedLdAmount = Math.round(computedLdAmount * 100) / 100;
    }
    // === CASE C: FORCE MAJEURE (Extension ONLY, 0 LD) ===
    else if (isForceMajeureEvent) {
      classification = "FORCE_MAJEURE_OR_EMPLOYER_DELAY_EOT";
      grantedExtensionDays = parsedExtDays;
      ldApplied = false;
      computedLdAmount = 0;
    }
    // === CASE D: JKSPDC EXTENSION WITHOUT LD (Pure Departmental EOT, 0 LD) ===
    else if (isJkspdcWithoutLd || actionType === "ADMIN_DIRECT_EOT") {
      classification = "JKSPDC_DEPARTMENT_DELAY_EOT";
      grantedExtensionDays = parsedExtDays;
      ldApplied = false;
      computedLdAmount = 0;
    }

    // === SHIFT SCHEDULE BASELINES FOR EXTENSIONS ===
    if (grantedExtensionDays > 0) {
      if (scope === "SPECIFIC_PHASE" && phaseId) {
        const allPhases = await db.phase.findMany({
          where: { projectId },
          orderBy: { sequenceOrder: "asc" },
        });

        const targetIndex = allPhases.findIndex((p) => p.id === phaseId);
        if (targetIndex !== -1) {
          const targetPhase = allPhases[targetIndex];
          if (targetPhase.plannedEnd) {
            const currentEnd = new Date(targetPhase.plannedEnd);
            const newPlannedEnd = new Date(currentEnd.getTime() + grantedExtensionDays * 24 * 60 * 60 * 1000);

            // 1. Extend target phase plannedEnd
            await db.phase.update({
              where: { id: phaseId },
              data: {
                plannedEnd: newPlannedEnd,
                status: ldApplied ? "LD_APPLICABLE" : (targetPhase.status === "DELAYED" || targetPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : targetPhase.status),
              },
            });

            // 2. Cascade shift downstream phases only if overlap occurs (when next phase plannedStart < newPlannedEnd)
            let prevEndMs = newPlannedEnd.getTime();
            for (let i = targetIndex + 1; i < allPhases.length; i++) {
              const nextP = allPhases[i];
              if (nextP.plannedStart && nextP.plannedEnd) {
                const nextStartMs = new Date(nextP.plannedStart).getTime();
                const nextEndMs = new Date(nextP.plannedEnd).getTime();

                if (nextStartMs < prevEndMs) {
                  // Predecessor finishes after next phase start: shift next phase start and end
                  const durationMs = Math.max(24 * 60 * 60 * 1000, nextEndMs - nextStartMs);
                  const newNextStart = new Date(prevEndMs + 24 * 60 * 60 * 1000);
                  const newNextEnd = new Date(newNextStart.getTime() + durationMs);

                  await db.phase.update({
                    where: { id: nextP.id },
                    data: {
                      plannedStart: newNextStart,
                      plannedEnd: newNextEnd,
                    },
                  });
                  prevEndMs = newNextEnd.getTime();
                }
              }
            }
          }
        }
      } else {
        // ENTIRE PROJECT: shift overall project completion date (last phase end date)
        const projectPhases = await db.phase.findMany({ where: { projectId }, orderBy: { sequenceOrder: "asc" } });
        if (projectPhases.length > 0) {
          const lastPhase = projectPhases[projectPhases.length - 1];
          if (lastPhase && lastPhase.plannedEnd) {
            const currentEnd = new Date(lastPhase.plannedEnd);
            const newPlannedEnd = new Date(currentEnd.getTime() + grantedExtensionDays * 24 * 60 * 60 * 1000);
            await db.phase.update({
              where: { id: lastPhase.id },
              data: {
                plannedEnd: newPlannedEnd,
                status: ldApplied ? "LD_APPLICABLE" : (lastPhase.status === "DELAYED" || lastPhase.status === "LD_APPLICABLE" ? "IN_PROGRESS" : lastPhase.status),
              },
            });
          }
        }
      }

      // Auto-align final completion phase if any preceding phase end exceeds it
      try {
        const allPhases = await db.phase.findMany({
          where: { projectId },
          orderBy: { sequenceOrder: "asc" },
        });
        if (allPhases.length > 1) {
          const lastPhase = allPhases[allPhases.length - 1];
          const maxPrevEnd = Math.max(
            ...allPhases
              .filter((p) => p.id !== lastPhase.id && p.plannedEnd)
              .map((p) => new Date(p.plannedEnd!).getTime())
          );

          if (lastPhase.plannedEnd) {
            const lastEndMs = new Date(lastPhase.plannedEnd).getTime();
            if (maxPrevEnd > lastEndMs) {
              const lastDuration = lastPhase.plannedStart && lastPhase.plannedEnd
                ? Math.max(7 * 24 * 60 * 60 * 1000, new Date(lastPhase.plannedEnd).getTime() - new Date(lastPhase.plannedStart).getTime())
                : 30 * 24 * 60 * 60 * 1000;
              const newLastStart = new Date(maxPrevEnd + 24 * 60 * 60 * 1000);
              const newLastEnd = new Date(newLastStart.getTime() + lastDuration);
              await db.phase.update({
                where: { id: lastPhase.id },
                data: {
                  plannedStart: newLastStart,
                  plannedEnd: newLastEnd,
                },
              });
            }
          }
        }
      } catch (_) {}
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
    } catch (_) { }

    // Communication Audit Log & Contractor In-App Notifications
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

      // Send in-app notification to all active contractor users
      const contractorUsers = await db.user.findMany({
        where: { role: "CONTRACTOR", isActive: true },
        select: { id: true },
      });
      for (const cUser of contractorUsers) {
        await db.notification.create({
          data: {
            userId: cUser.id,
            projectId,
            title: `Formal Order Issued: ${classification.replace(/_/g, " ")}`,
            message: `An official order was issued (${scope === "ENTIRE_PROJECT" ? "Entire Project" : "Phase WBS"}). Extension: +${grantedExtensionDays} Days, LD Penalty: ₹${computedLdAmount.toLocaleString("en-IN")}. You may view details and submit a clarification/justification if needed.`,
          },
        });
      }
    } catch (_) { }

    // Recalculate CPM schedule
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
