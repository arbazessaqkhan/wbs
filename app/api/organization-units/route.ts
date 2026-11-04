import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// Default Seed Units for JKSPDC if table is empty
const DEFAULT_JKSPDC_UNITS = [
  {
    name: "JKSPDC Corporate Headquarters",
    code: "JKSPDC-HQ",
    type: "WING",
    discipline: "GENERAL",
    description: "Apex Corporate Management, Planning & Finance Wings, Srinagar & Jammu",
    children: [
      {
        name: "Corporate Planning & Monitoring Wing",
        code: "HQ-PMW",
        type: "CIRCLE",
        discipline: "GENERAL",
        description: "Central project monitoring, procurement & contract management",
      },
      {
        name: "Corporate Finance & Accounts Wing",
        code: "HQ-FAW",
        type: "CIRCLE",
        discipline: "FINANCE",
        description: "Financial disbursements, budget releases & statutory audits",
      },
    ],
  },
  {
    name: "Baglihar Hydro Electric Project (BHEP) Complex",
    code: "BHEP-COMPLEX",
    type: "COMPLEX",
    discipline: "GENERAL",
    description: "900 MW Baglihar Hydro Electric Project Stages I & II, Chanderkote",
    children: [
      {
        name: "BHEP Electrical & SITC Division",
        code: "BHEP-ELEC-DIV",
        type: "DIVISION",
        discipline: "ELECTRICAL",
        description: "Turbine generators, transformers, switchyard & 400kV evacuation systems",
      },
      {
        name: "BHEP Civil & Dam Maintenance Division",
        code: "BHEP-CIVIL-DIV",
        type: "DIVISION",
        discipline: "CIVIL",
        description: "Gravity concrete dam, intake structures, head race tunnel & powerhouse cavern",
      },
      {
        name: "BHEP Mechanical & Hydro-Mechanical Division",
        code: "BHEP-MECH-DIV",
        type: "DIVISION",
        discipline: "MECHANICAL",
        description: "Spillway radial gates, penstocks, butterfly valves & cooling water auxiliaries",
      },
    ],
  },
  {
    name: "Upper Sindh Hydro Electric Project (USHP-II) Complex",
    code: "USHP2-COMPLEX",
    type: "COMPLEX",
    discipline: "GENERAL",
    description: "USHP-II Kangan Hydro Project generating units & canal system",
    children: [
      {
        name: "USHP-II Generation & Electrical Division",
        code: "USHP2-ELEC-DIV",
        type: "DIVISION",
        discipline: "ELECTRICAL",
        description: "Power house electrical generation and transmission",
      },
      {
        name: "USHP-II Civil Maintenance Division",
        code: "USHP2-CIVIL-DIV",
        type: "DIVISION",
        discipline: "CIVIL",
        description: "Water conductor canal, forebay and desilting basins maintenance",
      },
    ],
  },
];

// Helper to seed initial units
async function ensureSeedUnits() {
  const count = await db.organizationUnit.count();
  if (count > 0) return;

  for (const parent of DEFAULT_JKSPDC_UNITS) {
    const parentUnit = await db.organizationUnit.create({
      data: {
        name: parent.name,
        code: parent.code,
        type: parent.type,
        discipline: parent.discipline,
        description: parent.description,
      },
    });

    if (parent.children && parent.children.length > 0) {
      for (const child of parent.children) {
        await db.organizationUnit.create({
          data: {
            name: child.name,
            code: child.code,
            type: child.type,
            discipline: child.discipline,
            description: child.description,
            parentId: parentUnit.id,
          },
        });
      }
    }
  }
}

// GET /api/organization-units - list all or hierarchy tree
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    await ensureSeedUnits();

    const { searchParams } = new URL(req.url);
    const tree = searchParams.get("tree") === "true";
    const discipline = searchParams.get("discipline");

    const where: any = {};
    if (discipline && discipline !== "ALL") {
      where.discipline = discipline;
    }

    const units = await db.organizationUnit.findMany({
      where,
      include: {
        parent: {
          select: { id: true, name: true, code: true, type: true },
        },
        children: {
          select: { id: true, name: true, code: true, type: true, discipline: true },
        },
        _count: {
          select: {
            postings: { where: { isCurrent: true } },
          },
        },
        postings: {
          where: { isCurrent: true },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                employeeId: true,
                designation: true,
                role: true,
                department: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });

    if (tree) {
      // Build top-level roots with nested children
      const rootUnits = units.filter((u) => !u.parentId);
      const childMap = new Map<string, any[]>();
      units.forEach((u) => {
        if (u.parentId) {
          if (!childMap.has(u.parentId)) childMap.set(u.parentId, []);
          childMap.get(u.parentId)!.push(u);
        }
      });

      const attachChildren = (node: any): any => {
        const nested = childMap.get(node.id) || [];
        return {
          ...node,
          nestedChildren: nested.map(attachChildren),
        };
      };

      return NextResponse.json(rootUnits.map(attachChildren));
    }

    return NextResponse.json(units);
  } catch (error: any) {
    console.error("GET /api/organization-units error:", error);
    return NextResponse.json({ error: error.message || "Failed to load organization units" }, { status: 500 });
  }
}

// POST /api/organization-units - create organization unit
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only Admin can manage organizational hierarchy" }, { status: 403 });
    }

    const body = await req.json();
    const { name, code, type, discipline, description, parentId } = body;

    if (!name?.trim() || !code?.trim() || !type?.trim()) {
      return NextResponse.json({ error: "Unit Name, Unique Code, and Type are required." }, { status: 400 });
    }

    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "-");

    const existing = await db.organizationUnit.findUnique({
      where: { code: cleanCode },
    });
    if (existing) {
      return NextResponse.json({ error: `Unit with code '${cleanCode}' already exists.` }, { status: 400 });
    }

    const unit = await db.organizationUnit.create({
      data: {
        name: name.trim(),
        code: cleanCode,
        type: type.trim(),
        discipline: discipline || "GENERAL",
        description: description?.trim() || null,
        parentId: parentId || null,
      },
    });

    return NextResponse.json(unit, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/organization-units error:", error);
    return NextResponse.json({ error: error.message || "Failed to create organization unit" }, { status: 500 });
  }
}
