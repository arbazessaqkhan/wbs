import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated. Please log in first." }, { status: 401 });
    }
    const { projectId } = await params;

    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        phases: {
          orderBy: { sequenceOrder: "asc" },
          include: {
            milestones: {
              orderBy: { plannedDate: "asc" },
            },
            documents: true,
            delayAnalytics: true,
          },
        },
        payments: {
          include: {
            milestone: true,
          },
        },
        bankGuarantees: {
          orderBy: { expiryDate: "asc" },
        },
        documents: {
          orderBy: { createdAt: "desc" },
          include: {
            uploadedBy: {
              select: { id: true, name: true, role: true, email: true },
            },
            approvedBy: {
              select: { id: true, name: true, role: true, email: true },
            },
          },
        },
        communications: {
          orderBy: { createdAt: "desc" },
          include: {
            sender: {
              select: { name: true, role: true },
            },
          },
        },
        pertNodes: {
          orderBy: { earliestStart: "asc" },
        },
        delayAnalytics: {
          orderBy: { createdAt: "desc" },
        },
        company: true,
        consortiumCompanies: {
          orderBy: { assignedAt: "asc" },
          include: {
            company: {
              select: { id: true, name: true, code: true, email: true, status: true },
            },
          },
        },
        assignedUsers: {
          orderBy: { assignedAt: "asc" },
          include: {
            user: {
              select: { id: true, name: true, email: true, role: true, designation: true, department: true, phone: true },
            },
          },
        },
        work: {
          select: {
            id: true,
            workReference: true,
            title: true,
            status: true,
            approvedEstimate: true,
          },
        },
        tender: {
          select: {
            id: true,
            tenderReference: true,
            nitNumber: true,
            title: true,
            status: true,
            stage: true,
            estimatedValue: true,
            awardedValue: true,
          },
        },
        scopeItems: {
          orderBy: { displayOrder: "asc" },
          include: {
            revisions: {
              orderBy: { revisionNumber: "desc" },
            },
          },
        },
        paymentTerms: {
          orderBy: { sequence: "asc" },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Strict Role-Based Project Access & Visibility Enforcement
    const isAdminOrManagement =
      user.role === "ADMIN" ||
      user.role === "MANAGEMENT" ||
      user.role.toUpperCase().includes("ADMIN");

    if (!isAdminOrManagement) {
      const isAssignedUser = project.assignedUsers?.some((au: any) => au.userId === user.id);
      const isAssignedCompany =
        user.companyId &&
        (project.companyId === user.companyId ||
          project.consortiumCompanies?.some((c: any) => c.companyId === user.companyId));
      const isContractorEmail =
        project.contractorEmail &&
        user.email &&
        project.contractorEmail.toLowerCase() === user.email.toLowerCase();

      if (!isAssignedUser && !isAssignedCompany && !isContractorEmail) {
        return NextResponse.json(
          { error: "Access denied. You are not assigned to this project." },
          { status: 403 }
        );
      }
    }

    return NextResponse.json(project);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch project detail" }, { status: 500 });
  }
}

// PUT /api/projects/[projectId] - Update project metadata or Archive/Restore
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const contentType = req.headers.get("content-type") || "";
    let body: any = {};
    const files: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const fieldNames = [
        "title",
        "code",
        "description",
        "loaNumber",
        "loaDate",
        "contractorName",
        "contractorEmail",
        "contractValue",
        "isEwsProject",
        "workType",
        "status",
        "companyId",
        "assignedCompanyIds",
        "assignedEmployeeIds",
        "action",
        "agreementNumber",
        "agreementDate",
        "agreementDocumentUrl",
        "contractCategory",
        "contractDescription",
        "currency",
        "engineerInChargeName",
        "engineerInChargeDesignation",
        "engineerInChargeOffice",
        "eicUserId",
        "commencementBasis",
        "commencementTriggerDate",
        "completionPeriodMonths",
        "completionPeriodDays",
        "commencementDate",
        "contractualCompletionDate",
        "commencementRemarks",
        "governingClauseRemarks",
        "commencementRequiresReview",
        "workId",
        "tenderId",
      ];
      fieldNames.forEach((f) => {
        const val = formData.get(f);
        if (val !== null) body[f] = typeof val === "string" ? val : String(val);
      });

      const docFiles = formData.getAll("documents");
      docFiles.forEach((file) => {
        if (file instanceof File) files.push(file);
      });
    } else {
      body = await req.json();
    }

    // Check action type for RBAC
    if (body.action === "archive") {
      const { user, forbidden } = await requireRole(req, "archiveProject");
      if (forbidden) return forbidden;

      const archived = await db.project.update({
        where: { id: projectId },
        data: {
          isArchived: true,
          archivedAt: new Date(),
          status: "ARCHIVED",
        },
      });
      // Notifications: project archived
      try {
        await notifyByRoles(["NODAL_OFFICER", "MANAGEMENT"], {
          title: "\ud83d\udcc2 Project Archived",
          message: `Project '${archived.title}' has been archived by ${user?.name || "Admin"}.`,
          projectId,
        }, user?.id);
        await notifyByRoles(["CONTRACTOR"], {
          title: "\u26a0\ufe0f Your Project Has Been Archived",
          message: `Project '${archived.title}' has been archived. Contact JKSPDC for further details.`,
          projectId,
        }, user?.id);
      } catch (_) {}
      return NextResponse.json(archived);
    }

    if (body.action === "restore") {
      const { user, forbidden } = await requireRole(req, "restoreProject");
      if (forbidden) return forbidden;

      const target = await db.project.findUnique({ where: { id: projectId } });
      if (!target) return NextResponse.json({ error: "Project not found" }, { status: 404 });

      // Unique constraint check: ensure no active project shares this code
      const conflict = await db.project.findFirst({
        where: {
          code: target.code,
          isArchived: false,
          id: { not: projectId },
        },
      });

      if (conflict) {
        return NextResponse.json(
          {
            error: `Cannot restore project. An active project ('${conflict.title}') already uses project code '${target.code}'. Resolve conflict before restoring.`,
          },
          { status: 409 }
        );
      }

      const restored = await db.project.update({
        where: { id: projectId },
        data: {
          isArchived: false,
          archivedAt: null,
          status: "AWARD",
        },
      });
      // Notifications: project restored
      try {
        await notifyByRoles(["NODAL_OFFICER", "MANAGEMENT"], {
          title: "✅ Project Restored",
          message: `Project '${restored.title}' has been restored and is active again.`,
          projectId,
        }, user?.id);
        await notifyByRoles(["CONTRACTOR"], {
          title: "✅ Your Project Has Been Restored",
          message: `Project '${restored.title}' has been reactivated. Work can resume as per schedule.`,
          projectId,
        }, user?.id);
      } catch (_) {}
      return NextResponse.json(restored);
    }

    // Standard edit
    const { user, forbidden } = await requireRole(req, "editProject");
    if (forbidden) return forbidden;

    const {
      title,
      code,
      description,
      loaNumber,
      loaDate,
      contractorName,
      contractorEmail,
      contractValue,
      isEwsProject,
      workType,
      status,
      companyId,
    } = body;

    let parsedCompanyIds: string[] | undefined = undefined;
    if (body.assignedCompanyIds !== undefined) {
      if (Array.isArray(body.assignedCompanyIds)) {
        parsedCompanyIds = body.assignedCompanyIds;
      } else if (typeof body.assignedCompanyIds === "string") {
        try {
          parsedCompanyIds = JSON.parse(body.assignedCompanyIds);
        } catch (_) {
          parsedCompanyIds = body.assignedCompanyIds.split(",").map((s: string) => s.trim()).filter(Boolean);
        }
      }
    }

    let parsedEmployeeIds: string[] | undefined = undefined;
    if (body.assignedEmployeeIds !== undefined) {
      if (Array.isArray(body.assignedEmployeeIds)) {
        parsedEmployeeIds = body.assignedEmployeeIds;
      } else if (typeof body.assignedEmployeeIds === "string") {
        try {
          parsedEmployeeIds = JSON.parse(body.assignedEmployeeIds);
        } catch (_) {
          parsedEmployeeIds = body.assignedEmployeeIds.split(",").map((s: string) => s.trim()).filter(Boolean);
        }
      }
    }

    const updateData: any = {};
    if (title !== undefined) updateData.title = title.trim();

    if (code !== undefined) {
      const projectCode = String(code).trim().toUpperCase();
      const existingCode = await db.project.findFirst({
        where: { code: projectCode, id: { not: projectId } },
        select: { id: true, title: true, isArchived: true },
      });
      if (existingCode) {
        return NextResponse.json(
          {
            error: `Project code '${projectCode}' is already taken by project '${existingCode.title}'${
              existingCode.isArchived ? " (currently in Archive Vault)" : ""
            }. Please enter a unique project code.`,
          },
          { status: 409 }
        );
      }
      updateData.code = projectCode;
    }

    if (description !== undefined) updateData.description = description ? description.trim() : null;
    if (loaNumber !== undefined) updateData.loaNumber = loaNumber.trim();
    if (loaDate !== undefined) updateData.loaDate = new Date(loaDate);
    if (contractorName !== undefined) updateData.contractorName = contractorName.trim();
    if (contractorEmail !== undefined) updateData.contractorEmail = contractorEmail ? contractorEmail.trim() : null;

    if (contractValue !== undefined && contractValue !== null && contractValue !== "") {
      const parsedVal = typeof contractValue === "number" ? contractValue : parseFloat(contractValue);
      if (!isNaN(parsedVal)) {
        if (parsedVal < 0) {
          return NextResponse.json({ error: "Contract value cannot be negative." }, { status: 400 });
        }
        // Check if existing phases total more than the new reduced contract value
        const existingPhases = await db.phase.findMany({
          where: { projectId },
          select: { phaseValue: true },
        });
        const currentPhasesTotal = existingPhases.reduce((sum, p) => sum + (p.phaseValue || 0), 0);
        if (currentPhasesTotal > parsedVal) {
          return NextResponse.json(
            {
              error: `Cannot reduce contract value to ₹${parsedVal.toLocaleString("en-IN")} because existing phases total ₹${currentPhasesTotal.toLocaleString("en-IN")}. Please adjust phase valuations first.`,
            },
            { status: 400 }
          );
        }
        updateData.contractValue = parsedVal;
      }
    }

    if (isEwsProject !== undefined) updateData.isEwsProject = String(isEwsProject) === "true" || isEwsProject === true;
    if (workType !== undefined) updateData.workType = workType;
    if (status !== undefined) updateData.status = status;
    if (companyId !== undefined) {
      updateData.companyId = companyId || (parsedCompanyIds && parsedCompanyIds.length > 0 ? parsedCompanyIds[0] : null);
    } else if (parsedCompanyIds && parsedCompanyIds.length > 0) {
      updateData.companyId = parsedCompanyIds[0];
    }

    // Delivery B2: Contract Identity, Commencement, and Scope Management
    if (body.agreementNumber !== undefined) updateData.agreementNumber = body.agreementNumber ? body.agreementNumber.trim() : null;
    if (body.agreementDate !== undefined) updateData.agreementDate = body.agreementDate ? new Date(body.agreementDate) : null;
    if (body.agreementDocumentUrl !== undefined) updateData.agreementDocumentUrl = body.agreementDocumentUrl ? body.agreementDocumentUrl.trim() : null;
    if (body.contractCategory !== undefined) updateData.contractCategory = body.contractCategory ? body.contractCategory.trim() : null;
    if (body.contractDescription !== undefined) updateData.contractDescription = body.contractDescription ? body.contractDescription.trim() : null;
    if (body.currency !== undefined) updateData.currency = body.currency || "INR";
    if (body.engineerInChargeName !== undefined) updateData.engineerInChargeName = body.engineerInChargeName ? body.engineerInChargeName.trim() : null;
    if (body.engineerInChargeDesignation !== undefined) updateData.engineerInChargeDesignation = body.engineerInChargeDesignation ? body.engineerInChargeDesignation.trim() : null;
    if (body.engineerInChargeOffice !== undefined) updateData.engineerInChargeOffice = body.engineerInChargeOffice ? body.engineerInChargeOffice.trim() : null;
    if (body.eicUserId !== undefined) updateData.eicUserId = body.eicUserId ? body.eicUserId.trim() : null;

    if (body.commencementBasis !== undefined) updateData.commencementBasis = body.commencementBasis ? body.commencementBasis.trim() : null;
    if (body.commencementTriggerDate !== undefined) updateData.commencementTriggerDate = body.commencementTriggerDate ? new Date(body.commencementTriggerDate) : null;
    if (body.completionPeriodMonths !== undefined) updateData.completionPeriodMonths = body.completionPeriodMonths !== null && body.completionPeriodMonths !== "" ? parseFloat(body.completionPeriodMonths) : null;
    if (body.completionPeriodDays !== undefined) updateData.completionPeriodDays = body.completionPeriodDays !== null && body.completionPeriodDays !== "" ? parseInt(body.completionPeriodDays, 10) : null;
    if (body.commencementDate !== undefined) updateData.commencementDate = body.commencementDate ? new Date(body.commencementDate) : null;
    if (body.contractualCompletionDate !== undefined) updateData.contractualCompletionDate = body.contractualCompletionDate ? new Date(body.contractualCompletionDate) : null;
    if (body.commencementRemarks !== undefined) updateData.commencementRemarks = body.commencementRemarks ? body.commencementRemarks.trim() : null;
    if (body.governingClauseRemarks !== undefined) updateData.governingClauseRemarks = body.governingClauseRemarks ? body.governingClauseRemarks.trim() : null;
    if (body.commencementRequiresReview !== undefined) updateData.commencementRequiresReview = String(body.commencementRequiresReview) === "true" || body.commencementRequiresReview === true;

    if (body.workId !== undefined) updateData.workId = body.workId ? body.workId.trim() : null;
    if (body.tenderId !== undefined) updateData.tenderId = body.tenderId ? body.tenderId.trim() : null;

    const updated = await db.project.update({
      where: { id: projectId },
      data: updateData,
    });

    // Update assigned companies (consortium) if provided
    if (parsedCompanyIds && Array.isArray(parsedCompanyIds)) {
      await db.projectCompany.deleteMany({ where: { projectId } });
      for (let i = 0; i < parsedCompanyIds.length; i++) {
        const cId = parsedCompanyIds[i];
        await db.projectCompany.create({
          data: {
            projectId,
            companyId: cId,
            role: "CONTRACTOR",
          },
        });
      }
    }

    // Save uploaded LOA documents if any
    if (files.length > 0) {
      const { getStorageProvider } = await import("@/lib/cloud/storage");
      const storage = await getStorageProvider();
      const docCreates: any[] = [];
      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const timestamp = Date.now();
        const safeName = `${timestamp}-${file.name}`.replace(/\s+/g, "_");
        const key = `${projectId}/${safeName}`;
        const fileUrl = await storage.upload(key, buffer, file.type || "application/octet-stream");
        docCreates.push({
          projectId,
          title: file.name,
          category: "LOA_DOCUMENT",
          fileUrl,
          uploadedById: user.id,
        });
      }
      await db.document.createMany({ data: docCreates });
    }

    // Update assigned JKSPDC employees if provided
    if (parsedEmployeeIds && Array.isArray(parsedEmployeeIds)) {
      const internalUsers = await db.user.findMany({
        where: { userType: "INTERNAL_EMPLOYEE" },
        select: { id: true },
      });
      const internalIds = internalUsers.map((u) => u.id);
      await db.projectUser.deleteMany({
        where: {
          projectId,
          userId: { in: internalIds },
        },
      });

      for (const empId of parsedEmployeeIds) {
        const empUser = await db.user.findUnique({ where: { id: empId } });
        if (empUser && !empUser.isArchived) {
          await db.projectUser.upsert({
            where: {
              projectId_userId: { projectId, userId: empId },
            },
            update: { role: empUser.role },
            create: {
              projectId,
              userId: empId,
              role: empUser.role,
            },
          });
        }
      }
    }

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update project" }, { status: 500 });
  }
}

// DELETE /api/projects/[projectId] - Soft-archive (default) or Hard permanent delete (?hard=true)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const { searchParams } = new URL(req.url);
    const isHardDelete = searchParams.get("hard") === "true";

    const project = await db.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (isHardDelete) {
      const { user, forbidden } = await requireRole(req, "deleteProject");
      if (forbidden) return forbidden;

      // Financial safeguard: check disbursed/released payments
      const releasedPaymentsCount = await db.payment.count({
        where: {
          projectId,
          status: "RELEASED",
        },
      });

      if (releasedPaymentsCount > 0) {
        return NextResponse.json(
          {
            error: `Cannot permanently delete project '${project.title}'. It contains ${releasedPaymentsCount} released financial payment record(s). Public financial governance and CAG audit guidelines mandate that funded projects must be archived, not expunged.`,
            releasedPaymentsCount,
          },
          { status: 400 }
        );
      }

      // Fetch phase IDs to perform explicit cascading cleanup
      const phases = await db.phase.findMany({
        where: { projectId },
        select: { id: true },
      });
      const phaseIds = phases.map((p) => p.id);

      // Delete all related data in transaction
      await db.$transaction([
        db.pertNode.deleteMany({ where: { projectId } }),
        db.notification.deleteMany({ where: { projectId } }),
        db.projectCompany.deleteMany({ where: { projectId } }),
        db.projectUser.deleteMany({ where: { projectId } }),
        db.bankGuarantee.deleteMany({ where: { projectId } }),
        db.payment.deleteMany({ where: { projectId } }),
        db.document.deleteMany({ where: { projectId } }),
        db.communication.deleteMany({ where: { projectId } }),
        db.chatMessage.deleteMany({ where: { projectId } }),
        db.delayAnalytics.deleteMany({
          where: {
            OR: [
              { projectId },
              { phaseId: { in: phaseIds } },
              { milestone: { phaseId: { in: phaseIds } } },
            ],
          },
        }),
        db.milestone.deleteMany({ where: { phaseId: { in: phaseIds } } }),
        db.phase.deleteMany({ where: { projectId } }),
        db.project.delete({ where: { id: projectId } }),
      ]);

      return NextResponse.json({ message: `Project '${project.title}' permanently deleted from system.` });
    }

    // Default: Soft-archive
    const { user, forbidden } = await requireRole(req, "archiveProject");
    if (forbidden) return forbidden;

    const archived = await db.project.update({
      where: { id: projectId },
      data: {
        isArchived: true,
        archivedAt: new Date(),
        status: "ARCHIVED",
      },
    });

    try {
      await notifyByRoles(["NODAL_OFFICER", "MANAGEMENT"], {
        title: "📁 Project Archived",
        message: `Project '${archived.title}' has been moved to Archive Vault by ${user?.name || "Admin"}.`,
        projectId,
      }, user?.id);
    } catch (_) {}

    return NextResponse.json({
      message: `Project '${archived.title}' moved to Archive Vault successfully.`,
      project: archived,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process project deletion" }, { status: 500 });
  }
}
