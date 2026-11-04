import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT /api/organization-units/[unitId] - update organization unit
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ unitId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only Admin can manage organizational hierarchy" }, { status: 403 });
    }

    const { unitId } = await params;
    const body = await req.json();
    const { name, code, type, discipline, description, parentId } = body;

    const existing = await db.organizationUnit.findUnique({ where: { id: unitId } });
    if (!existing) {
      return NextResponse.json({ error: "Organization unit not found" }, { status: 404 });
    }

    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (code) {
      const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "-");
      if (cleanCode !== existing.code) {
        const dup = await db.organizationUnit.findUnique({ where: { code: cleanCode } });
        if (dup) return NextResponse.json({ error: `Unit code '${cleanCode}' is already taken.` }, { status: 400 });
        updateData.code = cleanCode;
      }
    }
    if (type) updateData.type = type.trim();
    if (discipline !== undefined) updateData.discipline = discipline;
    if (description !== undefined) updateData.description = description?.trim() || null;
    if (parentId !== undefined) updateData.parentId = parentId === unitId ? null : parentId || null;

    const updated = await db.organizationUnit.update({
      where: { id: unitId },
      data: updateData,
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("PUT /api/organization-units/[unitId] error:", error);
    return NextResponse.json({ error: error.message || "Failed to update organization unit" }, { status: 500 });
  }
}

// DELETE /api/organization-units/[unitId] - delete unit
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ unitId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only Admin can delete organizational units" }, { status: 403 });
    }

    const { unitId } = await params;

    const existing = await db.organizationUnit.findUnique({
      where: { id: unitId },
      include: {
        children: true,
        _count: { select: { postings: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Organization unit not found" }, { status: 404 });
    }

    if (existing.children.length > 0) {
      return NextResponse.json(
        { error: `Cannot delete unit with ${existing.children.length} sub-units. Delete or move sub-units first.` },
        { status: 400 }
      );
    }

    await db.organizationUnit.delete({ where: { id: unitId } });

    return NextResponse.json({ success: true, message: "Organization unit deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/organization-units/[unitId] error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete organization unit" }, { status: 500 });
  }
}
