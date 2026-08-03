import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { promises as fs } from "fs";
import { db } from "@/lib/db";
import { getSessionUser, requireRole } from "@/lib/session";
import { ProjectStatus } from "@prisma/client";
import { getStorageProvider } from "@/lib/cloud/storage";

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

    const workType = body.workType || "CAPITAL_WORKS";
    const { getDefaultPhasesForWorkType } = await import("@/lib/wbs-defaults");
    const presetPhases = getDefaultPhasesForWorkType(workType);

    let runningDate = new Date();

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
        workType,
        status: ProjectStatus.AWARD,
        isArchived: false,
        phases: {
          create: presetPhases.map((p, idx) => {
            const pStart = new Date(runningDate);
            const pEnd = new Date(runningDate.getTime() + p.durationDays * 24 * 60 * 60 * 1000);
            runningDate = pEnd;
            return {
              title: p.title,
              type: p.type,
              sequenceOrder: idx + 1,
              isGatePhase: p.isGatePhase,
              plannedStart: pStart,
              plannedEnd: pEnd,
              nextResponsibleRole: "CONTRACTOR",
            };
          }),
        },
      },
      include: { phases: true },
    });

    // Save uploaded LOA documents if any
    if (files.length > 0) {
      const storage = await getStorageProvider();
      const docCreates: any[] = [];
      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const timestamp = Date.now();
        const safeName = `${timestamp}-${file.name}`.replace(/\s+/g, '_');
        const key = `${project.id}/${safeName}`;
        const fileUrl = await storage.upload(key, buffer, file.type || 'application/octet-stream');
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
// Duplicate POST block removed
