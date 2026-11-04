import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const DEFAULT_WORK_TYPES = [
  { value: "CAPITAL_WORKS", label: "Capital Works (New Project)", description: "Full lifecycle new capital development" },
  { value: "OPERATIONS_MAINTENANCE", label: "Operations & Maintenance (O&M)", description: "Routine maintenance and upkeep works" },
  { value: "INFRASTRUCTURE", label: "Civil Infrastructure & Modernization", description: "Civil upgrades, retrofitting & revamping" },
  { value: "ELECTRICAL_SITC", label: "Electrical & SITC Works", description: "Supply, installation, testing & commissioning" },
];

const STORAGE_FILE = path.join(process.cwd(), "lib", "custom-work-types.json");

function loadCustomWorkTypes(): Array<{ value: string; label: string; description: string }> {
  try {
    if (fs.existsSync(STORAGE_FILE)) {
      const data = fs.readFileSync(STORAGE_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (_) {}
  return [];
}

function saveCustomWorkTypes(types: Array<{ value: string; label: string; description: string }>) {
  try {
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(types, null, 2), "utf-8");
  } catch (_) {}
}

// GET /api/work-types - List all work types with project counts and default status
export async function GET() {
  try {
    // 1. Fetch project counts per work type
    const projects = await db.project.findMany({
      select: { workType: true },
    });

    const counts: Record<string, number> = {};
    projects.forEach((p) => {
      const wt = p.workType || "CAPITAL_WORKS";
      counts[wt] = (counts[wt] || 0) + 1;
    });

    const customTypes = loadCustomWorkTypes();
    const map = new Map<string, { value: string; label: string; description: string; count: number; isDefault: boolean }>();

    // Add default system categories
    DEFAULT_WORK_TYPES.forEach((d) => {
      map.set(d.value, {
        value: d.value,
        label: d.label,
        description: d.description,
        count: counts[d.value] || 0,
        isDefault: true,
      });
    });

    // Add saved custom work types
    customTypes.forEach((c) => {
      map.set(c.value, {
        value: c.value,
        label: c.label || c.value.replace(/_/g, " "),
        description: c.description || "Custom project work category",
        count: counts[c.value] || 0,
        isDefault: DEFAULT_WORK_TYPES.some((d) => d.value === c.value),
      });
    });

    // Add any legacy or newly assigned values found on project rows
    Object.keys(counts).forEach((wt) => {
      if (!map.has(wt)) {
        const formattedLabel = wt
          .split("_")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(" ");
        map.set(wt, {
          value: wt,
          label: formattedLabel,
          description: "Project work category",
          count: counts[wt],
          isDefault: DEFAULT_WORK_TYPES.some((d) => d.value === wt),
        });
      }
    });

    return NextResponse.json(Array.from(map.values()));
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch work types" }, { status: 500 });
  }
}

// POST /api/work-types - Create new work type
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { name, code, description } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Work type name is required" }, { status: 400 });
    }

    const value = (
      code ||
      name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
    );

    const label = name.trim();
    const newWorkType = {
      value,
      label,
      description: description?.trim() || "Custom project work category",
    };

    const customTypes = loadCustomWorkTypes();
    const existingIndex = customTypes.findIndex((c) => c.value === value);
    if (existingIndex >= 0) {
      customTypes[existingIndex] = newWorkType;
    } else {
      customTypes.push(newWorkType);
    }
    saveCustomWorkTypes(customTypes);

    return NextResponse.json({
      ...newWorkType,
      count: 0,
      isDefault: false,
    }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create work type" }, { status: 500 });
  }
}

// PUT /api/work-types - Edit existing work type
export async function PUT(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { value, label, description } = body;

    if (!value || typeof value !== "string") {
      return NextResponse.json({ error: "Work type identifier (value) is required" }, { status: 400 });
    }

    if (!label || typeof label !== "string" || !label.trim()) {
      return NextResponse.json({ error: "Work type display name (label) is required" }, { status: 400 });
    }

    const customTypes = loadCustomWorkTypes();
    const existingIndex = customTypes.findIndex((c) => c.value === value);

    const updated = {
      value,
      label: label.trim(),
      description: description?.trim() || "Custom project work category",
    };

    if (existingIndex >= 0) {
      customTypes[existingIndex] = updated;
    } else {
      customTypes.push(updated);
    }
    saveCustomWorkTypes(customTypes);

    return NextResponse.json({
      message: `Work type '${label}' updated successfully.`,
      workType: {
        ...updated,
        isDefault: DEFAULT_WORK_TYPES.some((d) => d.value === value),
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update work type" }, { status: 500 });
  }
}

// DELETE /api/work-types - Delete a work type (with safeguard / project reassignment)
export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = req.nextUrl.searchParams;
    let value = searchParams.get("value");
    let reassignTo = searchParams.get("reassignTo");

    if (!value) {
      try {
        const body = await req.json();
        value = body?.value;
        reassignTo = body?.reassignTo;
      } catch (_) {}
    }

    if (!value) {
      return NextResponse.json({ error: "Work type value is required to delete." }, { status: 400 });
    }

    const isSystemDefault = DEFAULT_WORK_TYPES.some((d) => d.value === value);
    if (isSystemDefault) {
      return NextResponse.json(
        { error: "Default system work types (Capital Works, O&M, Infrastructure, Electrical SITC) are protected by procurement governance and cannot be deleted." },
        { status: 400 }
      );
    }

    // Check how many projects currently use this work type
    const projectCount = await db.project.count({
      where: { workType: value },
    });

    if (projectCount > 0) {
      if (!reassignTo) {
        return NextResponse.json(
          {
            error: `Cannot delete: ${projectCount} project(s) are currently categorized under this work type. Select a fallback category to reassign them before deleting.`,
            projectCount,
            requiresReassignment: true,
          },
          { status: 400 }
        );
      }

      // Reassign projects to the fallback category
      await db.project.updateMany({
        where: { workType: value },
        data: { workType: reassignTo },
      });
    }

    // Remove from custom types file
    const customTypes = loadCustomWorkTypes();
    const filtered = customTypes.filter((c) => c.value !== value);
    saveCustomWorkTypes(filtered);

    return NextResponse.json({
      message: `Work type successfully deleted.${projectCount > 0 ? ` ${projectCount} project(s) were reassigned to '${reassignTo}'.` : ""}`,
      deletedValue: value,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete work type" }, { status: 500 });
  }
}
