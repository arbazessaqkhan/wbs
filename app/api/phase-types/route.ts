import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const DEFAULT_PHASE_TYPES = [
  { value: "TENDER_LOA", label: "Tender & LOA", description: "Tendering, bid evaluation & contract award" },
  { value: "DPR_DESIGN", label: "DPR & Design Approval", description: "Detailed project report & engineering design approval" },
  { value: "CIVIL_WORKS", label: "Civil Works & Foundation", description: "Excavation, structural & civil infrastructure execution" },
  { value: "PROCUREMENT", label: "Procurement & Supply", description: "Machinery, materials, equipment manufacturing & delivery" },
  { value: "INSTALLATION_COMMISSIONING", label: "SITC & Commissioning", description: "Supply, installation, testing & commissioning" },
  { value: "TESTING_TRIAL", label: "Testing & Trial Run", description: "Trial run, load testing & commercial synchronization" },
  { value: "DLP", label: "Defect Liability Period (DLP)", description: "Post-commissioning defect liability & warranty monitoring" },
  { value: "CLOSURE", label: "Final Completion & Closure", description: "Final billing, statutory clearance & project closure" },
];

const STORAGE_FILE = path.join(process.cwd(), "lib", "custom-phase-types.json");

function loadCustomPhaseTypes(): Array<{ value: string; label: string; description: string }> {
  try {
    if (fs.existsSync(STORAGE_FILE)) {
      const data = fs.readFileSync(STORAGE_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (_) {}
  return [];
}

function saveCustomPhaseTypes(types: Array<{ value: string; label: string; description: string }>) {
  try {
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(types, null, 2), "utf-8");
  } catch (_) {}
}

// GET /api/phase-types - List all phase work types with usage counts and default status
export async function GET() {
  try {
    // 1. Fetch phase counts per phase work type
    const phases = await db.phase.findMany({
      select: { type: true },
    });

    const counts: Record<string, number> = {};
    phases.forEach((p) => {
      const pt = p.type || "CIVIL_WORKS";
      counts[pt] = (counts[pt] || 0) + 1;
    });

    const customTypes = loadCustomPhaseTypes();
    const map = new Map<string, { value: string; label: string; description: string; count: number; isDefault: boolean }>();

    // Add default system categories
    DEFAULT_PHASE_TYPES.forEach((d) => {
      map.set(d.value, {
        value: d.value,
        label: d.label,
        description: d.description,
        count: counts[d.value] || 0,
        isDefault: true,
      });
    });

    // Add saved custom phase types
    customTypes.forEach((c) => {
      map.set(c.value, {
        value: c.value,
        label: c.label || c.value.replace(/_/g, " "),
        description: c.description || "Custom phase work type",
        count: counts[c.value] || 0,
        isDefault: DEFAULT_PHASE_TYPES.some((d) => d.value === c.value),
      });
    });

    // Add any legacy or newly assigned values found on phase rows
    Object.keys(counts).forEach((pt) => {
      if (!map.has(pt)) {
        const formattedLabel = pt
          .split("_")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(" ");
        map.set(pt, {
          value: pt,
          label: formattedLabel,
          description: "Phase work category",
          count: counts[pt],
          isDefault: DEFAULT_PHASE_TYPES.some((d) => d.value === pt),
        });
      }
    });

    return NextResponse.json(Array.from(map.values()));
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch phase types" }, { status: 500 });
  }
}

// POST /api/phase-types - Create new phase work type
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { name, code, description } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Phase work type name is required" }, { status: 400 });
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
    const newPhaseType = {
      value,
      label,
      description: description?.trim() || "Custom phase work type",
    };

    const customTypes = loadCustomPhaseTypes();
    const existingIndex = customTypes.findIndex((c) => c.value === value);
    if (existingIndex >= 0) {
      customTypes[existingIndex] = newPhaseType;
    } else {
      customTypes.push(newPhaseType);
    }
    saveCustomPhaseTypes(customTypes);

    return NextResponse.json({
      ...newPhaseType,
      count: 0,
      isDefault: false,
    }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create phase work type" }, { status: 500 });
  }
}

// PUT /api/phase-types - Edit existing phase work type label/description
export async function PUT(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { value, label, description } = body;

    if (!value || typeof value !== "string") {
      return NextResponse.json({ error: "Phase work type identifier (value) is required" }, { status: 400 });
    }

    if (!label || typeof label !== "string" || !label.trim()) {
      return NextResponse.json({ error: "Phase work type label cannot be empty" }, { status: 400 });
    }

    const customTypes = loadCustomPhaseTypes();
    const existingIndex = customTypes.findIndex((c) => c.value === value);

    const updatedItem = {
      value,
      label: label.trim(),
      description: description?.trim() || "Custom phase work type",
    };

    if (existingIndex >= 0) {
      customTypes[existingIndex] = updatedItem;
    } else {
      customTypes.push(updatedItem);
    }

    saveCustomPhaseTypes(customTypes);

    // Get current usage count
    const count = await db.phase.count({ where: { type: value } });

    return NextResponse.json({
      ...updatedItem,
      count,
      isDefault: DEFAULT_PHASE_TYPES.some((d) => d.value === value),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update phase work type" }, { status: 500 });
  }
}

// DELETE /api/phase-types - Delete custom phase work type (with optional phase reassignment)
export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const value = searchParams.get("value");
    const reassignTo = searchParams.get("reassignTo") || "CIVIL_WORKS";

    if (!value) {
      return NextResponse.json({ error: "Phase work type value is required" }, { status: 400 });
    }

    // Default system categories cannot be deleted
    const isDefault = DEFAULT_PHASE_TYPES.some((d) => d.value === value);
    if (isDefault) {
      return NextResponse.json({ error: "Default system phase work categories cannot be deleted." }, { status: 400 });
    }

    // Check if any phases are assigned to this type
    const phaseCount = await db.phase.count({ where: { type: value } });

    if (phaseCount > 0) {
      if (!reassignTo || reassignTo === value) {
        return NextResponse.json({
          error: `There are ${phaseCount} phase(s) currently using this work type. Please specify a fallback phase type to safely reassign them.`,
          count: phaseCount,
        }, { status: 409 });
      }

      // Reassign phases to fallback
      await db.phase.updateMany({
        where: { type: value },
        data: { type: reassignTo },
      });
    }

    // Remove from storage
    const customTypes = loadCustomPhaseTypes();
    const filtered = customTypes.filter((c) => c.value !== value);
    saveCustomPhaseTypes(filtered);

    return NextResponse.json({
      success: true,
      deletedValue: value,
      reassignedCount: phaseCount,
      reassignedTo: phaseCount > 0 ? reassignTo : null,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete phase work type" }, { status: 500 });
  }
}
