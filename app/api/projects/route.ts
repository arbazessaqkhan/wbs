import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { promises as fs } from "fs";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { ProjectStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

// GET /api/projects - list all projects (active by default, or all if includeArchived=true)
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    const searchParams = req.nextUrl.searchParams;
    const includeArchived = searchParams.get("includeArchived") === "true";
    const onlyArchived = searchParams.get("archivedOnly") === "true";

    const whereCondition: any = {};
    if (onlyArchived) {
      whereCondition.isArchived = true;
    } else if (!includeArchived) {
      whereCondition.isArchived = false;
    }

    const projects = await db.project.findMany({
      where: whereCondition,
      include: {
        phases: {
          orderBy: { sequenceOrder: "asc" },
          include: { milestones: true },
        },
        payments: true,
        documents: { take: 5, orderBy: { createdAt: "desc" } },
        communications: { take: 5, orderBy: { createdAt: "desc" } },
        _count: {
          select: {
            phases: true,
            payments: true,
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

// POST /api/projects - ADMIN and NODAL_OFFICER only
export async function POST(req: NextRequest) {
  try {
    const { user, forbidden } = await requireRole(req, "createProject");
    if (forbidden) return forbidden;

    const contentType = req.headers.get('content-type') || '';
    let body: any = {};
    const files: File[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      // Extract fields
      const fieldNames = [
        'title',
        'code',
        'description',
        'loaNumber',
        'loaDate',
        'contractorName',
        'contractorEmail',
        'contractValue',
        'isEwsProject',
      ];
      fieldNames.forEach((f) => {
        const val = formData.get(f);
        if (val !== null) body[f] = typeof val === 'string' ? val : String(val);
      });
      // Files (multiple) under key 'documents'
      const docFiles = formData.getAll('documents');
      docFiles.forEach((file) => {
        if (file instanceof File) files.push(file);
      });
    } else {
      // fallback to JSON body
      body = await req.json();
    }

    const { title, code, description, loaNumber, loaDate, contractorName, contractorEmail, contractValue, isEwsProject } = body;
    if (!title || !code || !loaNumber || !contractorName || !contractValue) {
      return NextResponse.json({ error: "Missing required project fields" }, { status: 400 });
    }

    const defaultPhases = [
      { title: "Initial Contractor Submissions & WBS", type: "DOCUMENT_SUBMISSION", sequenceOrder: 1, isGatePhase: false },
      { title: "Design Stage & Approval", type: "DESIGN", sequenceOrder: 2, isGatePhase: true },
      { title: "Procurement & Material Approval", type: "PROCUREMENT", sequenceOrder: 3, isGatePhase: false },
      { title: "Supply & Dispatch", type: "SUPPLY", sequenceOrder: 4, isGatePhase: false },
      { title: "Supply, Installation, Testing & Commissioning (SITC)", type: "SITC", sequenceOrder: 5, isGatePhase: true },
      { title: "Final Inspection & Closure", type: "FINAL_CLOSURE", sequenceOrder: 6, isGatePhase: false },
    ];

    const project = await db.project.create({
      data: {
        title,
        code,
        description,
        loaNumber,
        loaDate: new Date(loaDate || Date.now()),
        contractorName,
        contractorEmail,
        contractValue: parseFloat(contractValue),
        isEwsProject: Boolean(isEwsProject),
        status: ProjectStatus.AWARD,
        isArchived: false,
        phases: {
          create: defaultPhases.map(p => ({
            title: p.title,
            type: p.type as any,
            sequenceOrder: p.sequenceOrder,
            isGatePhase: p.isGatePhase,
            plannedStart: new Date(),
            plannedEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 * p.sequenceOrder),
          })),
        },
      },
      include: { phases: true },
    });

    // Save uploaded LOA documents if any
    if (files.length > 0) {
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', project.id);
      await fs.mkdir(uploadDir, { recursive: true });
      const docCreates: any[] = [];
      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const timestamp = Date.now();
        const safeName = `${timestamp}-${file.name}`.replace(/\s+/g, '_');
        const filePath = path.join(uploadDir, safeName);
        await fs.writeFile(filePath, buffer);
        const fileUrl = `/uploads/${project.id}/${safeName}`;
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

    return NextResponse.json(project, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create project" }, { status: 500 });
  }
}
  try {
    const { user, forbidden } = await requireRole(req, "createProject");
    if (forbidden) return forbidden;

    const body = await req.json();
    const { title, code, description, loaNumber, loaDate, contractorName, contractorEmail, contractValue, isEwsProject } = body;

    if (!title || !code || !loaNumber || !contractorName || !contractValue) {
      return NextResponse.json({ error: "Missing required project fields" }, { status: 400 });
    }

    const defaultPhases = [
      { title: "Initial Contractor Submissions & WBS", type: "DOCUMENT_SUBMISSION", sequenceOrder: 1, isGatePhase: false },
      { title: "Design Stage & Approval", type: "DESIGN", sequenceOrder: 2, isGatePhase: true },
      { title: "Procurement & Material Approval", type: "PROCUREMENT", sequenceOrder: 3, isGatePhase: false },
      { title: "Supply & Dispatch", type: "SUPPLY", sequenceOrder: 4, isGatePhase: false },
      { title: "Supply, Installation, Testing & Commissioning (SITC)", type: "SITC", sequenceOrder: 5, isGatePhase: true },
      { title: "Final Inspection & Closure", type: "FINAL_CLOSURE", sequenceOrder: 6, isGatePhase: false },
    ];

    const project = await db.project.create({
      data: {
        title,
        code,
        description,
        loaNumber,
        loaDate: new Date(loaDate || Date.now()),
        contractorName,
        contractorEmail,
        contractValue: parseFloat(contractValue),
        isEwsProject: Boolean(isEwsProject),
        status: ProjectStatus.AWARD,
        isArchived: false,
        phases: {
          create: defaultPhases.map((p) => ({
            title: p.title,
            type: p.type as any,
            sequenceOrder: p.sequenceOrder,
            isGatePhase: p.isGatePhase,
            plannedStart: new Date(),
            plannedEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 * p.sequenceOrder),
          })),
        },
      },
      include: { phases: true },
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create project" }, { status: 500 });
  }
}
