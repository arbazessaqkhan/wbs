import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { Role, ProjectStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

// GET /api/projects - list all projects (filtered by role if needed)
export async function GET(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const projects = await db.project.findMany({
      include: {
        phases: {
          orderBy: { sequenceOrder: "asc" },
        },
        payments: true,
        documents: {
          take: 5,
          orderBy: { createdAt: "desc" },
        },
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

// POST /api/projects - Create new project shell (Admin / Nodal Officer)
export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { title, code, description, loaNumber, loaDate, contractorName, contractorEmail, contractValue, isEwsProject } = body;

    if (!title || !code || !loaNumber || !contractorName || !contractValue) {
      return NextResponse.json({ error: "Missing required project fields" }, { status: 400 });
    }

    // Default mandatory phases for LOA
    const defaultPhases = [
      { title: "Initial Contractor Submissions & WBS", type: "DOCUMENT_SUBMISSION", sequenceOrder: 1, isGatePhase: false },
      { title: "Design Stage & Approval", type: "DESIGN", sequenceOrder: 2, isGatePhase: true, designBy: "CONTRACTOR" },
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
        phases: {
          create: defaultPhases.map((p) => ({
            title: p.title,
            type: p.type as any,
            sequenceOrder: p.sequenceOrder,
            isGatePhase: p.isGatePhase,
            plannedStart: new Date(),
            plannedEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 * p.sequenceOrder), // Default 30 days per phase
          })),
        },
      },
      include: {
        phases: true,
      },
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create project" }, { status: 500 });
  }
}
