import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { ProjectStatus } from "@prisma/client";
import { getStorageProvider } from "@/lib/cloud/storage";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

// GET /api/projects - list projects with Role & Company Isolation (Requirement 5)
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const searchParams = req.nextUrl.searchParams;
    const includeArchived = searchParams.get("includeArchived") === "true";
    const onlyArchived = searchParams.get("archivedOnly") === "true";

    const whereCondition: any = {};
    if (onlyArchived) {
      whereCondition.isArchived = true;
    } else if (!includeArchived) {
      whereCondition.isArchived = false;
    }

    // Strict Role-Based Visibility & Project Assignment Isolation
    // 1. ADMIN and MANAGEMENT (MD): Strategic enterprise oversight across all projects
    // 2. ALL OTHER ROLES (Engineers, Nodal Officers, Contractors, Finance, Custom Roles):
    //    Must ONLY access projects they are explicitly assigned to (or their assigned company)
    const isAdminOrManagement =
      user.role === "ADMIN" ||
      user.role === "MANAGEMENT" ||
      user.role.toUpperCase().includes("ADMIN");

    if (!isAdminOrManagement) {
      const accessConditions: any[] = [
        {
          assignedUsers: {
            some: { userId: user.id },
          },
        },
      ];

      if (user.companyId) {
        accessConditions.push({ companyId: user.companyId });
        accessConditions.push({
          consortiumCompanies: {
            some: { companyId: user.companyId },
          },
        });
      }

      if (user.company?.name) {
        accessConditions.push({ contractorName: user.company.name });
      }

      if (user.email) {
        accessConditions.push({ contractorEmail: user.email });
      }

      whereCondition.OR = accessConditions;
    }

    const projects = await db.project.findMany({
      where: whereCondition,
      include: {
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
              select: { id: true, name: true, email: true, role: true, designation: true, department: true },
            },
          },
        },
        phases: {
          orderBy: { sequenceOrder: "asc" },
          include: { milestones: true, delayAnalytics: true },
        },
        delayAnalytics: true,
        payments: true,
        bankGuarantees: {
          orderBy: { expiryDate: "asc" },
        },
        documents: {
          orderBy: { createdAt: "desc" },
          include: {
            uploadedBy: { select: { id: true, name: true, role: true } },
          },
        },
        communications: { take: 5, orderBy: { createdAt: "desc" } },
        _count: {
          select: {
            phases: true,
            payments: true,
            bankGuarantees: true,
            documents: true,
            communications: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(projects);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch projects" }, { status: 500 });
  }
}

// POST /api/projects - ADMIN and NODAL_OFFICER only (Requirement 4 & 5)
export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    const { user, forbidden } = await requireRole(req, "createProject");
    if (forbidden) return forbidden;

    const contentType = req.headers.get("content-type") || "";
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
        "companyId",
        "assignedCompanyIds",
        "assignedEmployeeIds",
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

    let companyIds: string[] = [];
    if (body.assignedCompanyIds) {
      try {
        companyIds = typeof body.assignedCompanyIds === "string" ? JSON.parse(body.assignedCompanyIds) : body.assignedCompanyIds;
      } catch (_) {}
    } else if (body.companyId) {
      companyIds = [body.companyId];
    }
    const primaryCompanyId = companyIds.length > 0 ? companyIds[0] : (body.companyId || null);

    const {
      title,
      code,
      description,
      loaNumber,
      loaDate,
      contractValue,
      isEwsProject,
    } = body;
    const companyId = primaryCompanyId;

    let contractorName = body.contractorName;
    let contractorEmail = body.contractorEmail;

    // If companyId was selected, auto-populate contractorName and email from Company if not explicitly set
    if (companyId) {
      const company = await db.company.findUnique({ where: { id: companyId } });
      if (!company || company.isArchived) {
        return NextResponse.json({ error: "Selected contractor firm is archived or unavailable for new awards." }, { status: 400 });
      }
      if (!contractorName) contractorName = company.name;
      if (!contractorEmail) contractorEmail = company.email;
    }

    if (!title || !code || !loaNumber || !contractorName || !contractValue) {
      return NextResponse.json({ error: "Missing required project fields" }, { status: 400 });
    }

    const projectCode = String(code).trim().toUpperCase();

    // Check code uniqueness
    const existingCode = await db.project.findUnique({
      where: { code: projectCode },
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

    const workType = body.workType || "CAPITAL_WORKS";

    // Create the Project
    const project = await db.project.create({
      data: {
        title: title.trim(),
        code: projectCode,
        description: description?.trim() || null,
        loaNumber: loaNumber.trim(),
        loaDate: new Date(loaDate || Date.now()),
        contractorName: contractorName.trim(),
        contractorEmail: contractorEmail?.trim() || null,
        contractValue: parseFloat(contractValue),
        isEwsProject: Boolean(isEwsProject),
        workType,
        companyId: companyId || null,
        workId: body.workId || null,
        tenderId: body.tenderId || null,
        status: ProjectStatus.AWARD,
        isArchived: false,
      },
      include: {
        phases: true,
        company: true,
      },
    });

    // Parse assigned JKSPDC employees
    let employeeIds: string[] = [];
    if (body.assignedEmployeeIds) {
      try {
        if (Array.isArray(body.assignedEmployeeIds)) {
          employeeIds = body.assignedEmployeeIds;
        } else if (typeof body.assignedEmployeeIds === "string") {
          employeeIds = body.assignedEmployeeIds.startsWith("[")
            ? JSON.parse(body.assignedEmployeeIds)
            : body.assignedEmployeeIds.split(",").map((s: string) => s.trim()).filter(Boolean);
        }
      } catch (_) {}
    }

    // Create ProjectUser assignments for active JKSPDC employees only
    for (const empId of employeeIds) {
      const empUser = await db.user.findUnique({ where: { id: empId } });
      if (empUser && !empUser.isArchived && empUser.isActive) {
        await db.projectUser.upsert({
          where: {
            projectId_userId: {
              projectId: project.id,
              userId: empId,
            },
          },
          update: { role: empUser.role },
          create: {
            projectId: project.id,
            userId: empId,
            role: empUser.role,
          },
        });
      }
    }

    // Link all consortium partner companies into ProjectCompany and assign their active users
    for (let i = 0; i < companyIds.length; i++) {
      const cId = companyIds[i];
      const comp = await db.company.findUnique({ where: { id: cId } });
      if (comp && !comp.isArchived) {
        await db.projectCompany.upsert({
          where: {
            projectId_companyId: {
              projectId: project.id,
              companyId: cId,
            },
          },
          update: { role: "CONTRACTOR" },
          create: {
            projectId: project.id,
            companyId: cId,
            role: "CONTRACTOR",
          },
        });

        // Also assign active users from each consortium partner company to ProjectUser
        const compUsers = await db.user.findMany({ where: { companyId: cId, isArchived: false, isActive: true } });
        for (const cu of compUsers) {
          await db.projectUser.upsert({
            where: {
              projectId_userId: {
                projectId: project.id,
                userId: cu.id,
              },
            },
            update: { role: cu.role },
            create: {
              projectId: project.id,
              userId: cu.id,
              role: cu.role,
            },
          });
        }
      }
    }

    // Save uploaded LOA documents if any
    if (files.length > 0) {
      const storage = await getStorageProvider();
      const docCreates: any[] = [];
      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const timestamp = Date.now();
        const safeName = `${timestamp}-${file.name}`.replace(/\s+/g, "_");
        const key = `${project.id}/${safeName}`;
        const fileUrl = await storage.upload(key, buffer, file.type || "application/octet-stream");
        docCreates.push({
          projectId: project.id,
          title: file.name,
          category: "LOA_DOCUMENT",
          fileUrl,
          uploadedById: user.id,
        });
      }
      await db.document.createMany({ data: docCreates });
    }

    // Notifications: project created
    try {
      await notifyByRoles(
        ["NODAL_OFFICER"],
        {
          title: "🔔 New Project Registered — Action Required",
          message: `New project '${project.title}' (LOA: ${project.loaNumber}, Contractor: ${project.contractorName}) has been registered. Please initiate WBS phase setup.`,
          projectId: project.id,
        },
        user.id
      );
      await notifyByRoles(
        ["ADMIN", "MANAGEMENT"],
        {
          title: "📋 New Project Onboarded",
          message: `Project '${project.title}' (₹${project.contractValue.toLocaleString("en-IN")}, LOA: ${project.loaNumber}) has been registered by ${user.name || user.role}.`,
          projectId: project.id,
        },
        user.id
      );
    } catch (_) {}

    const projectWithAssignments = await db.project.findUnique({
      where: { id: project.id },
      include: {
        company: true,
        assignedUsers: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true, designation: true } },
          },
        },
      },
    });

    return NextResponse.json(projectWithAssignments || project, { status: 201 });
  } catch (error: any) {
    console.error("Failed to create project:", error);
    if (error.code === "P2002" || error.message?.includes("Unique constraint")) {
      return NextResponse.json(
        { error: `A project with code '${body?.code || ""}' already exists. Please enter a unique project code.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message || "Failed to create project" }, { status: 500 });
  }
}
