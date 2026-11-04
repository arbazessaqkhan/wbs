import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireModulePermission } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT /api/roles/[id] - update custom role & permissions
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, forbidden } = await requireModulePermission(req, "ROLES", "canEdit");
    if (forbidden) return forbidden;

    const { id } = await params;
    if (id.startsWith("sys-")) {
      return NextResponse.json({ error: "Built-in system roles cannot be modified." }, { status: 400 });
    }

    const body = await req.json();
    const { description, permissions } = body;

    const role = await db.customRole.findUnique({ where: { id } });
    if (!role) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }

    if (description !== undefined) {
      await db.customRole.update({
        where: { id },
        data: { description: description?.trim() || null },
      });
    }

    // Upsert permissions
    if (Array.isArray(permissions)) {
      for (const p of permissions) {
        if (p.module) {
          await db.rolePermission.upsert({
            where: {
              roleId_module: {
                roleId: id,
                module: p.module,
              },
            },
            update: {
              canView: Boolean(p.canView),
              canAdd: Boolean(p.canAdd),
              canEdit: Boolean(p.canEdit),
              canDelete: Boolean(p.canDelete),
            },
            create: {
              roleId: id,
              module: p.module,
              canView: Boolean(p.canView),
              canAdd: Boolean(p.canAdd),
              canEdit: Boolean(p.canEdit),
              canDelete: Boolean(p.canDelete),
            },
          });
        }
      }
    }

    const updated = await db.customRole.findUnique({
      where: { id },
      include: { permissions: true },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update role" },
      { status: 500 }
    );
  }
}

// DELETE /api/roles/[id] - delete custom role
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, forbidden } = await requireModulePermission(req, "ROLES", "canDelete");
    if (forbidden) return forbidden;

    const { id } = await params;
    if (id.startsWith("sys-")) {
      return NextResponse.json({ error: "Built-in system roles cannot be deleted." }, { status: 400 });
    }

    // Check if any users have this custom role assigned
    const userCount = await db.user.count({ where: { customRoleId: id } });
    if (userCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete role: ${userCount} user(s) currently assigned to this role.` },
        { status: 400 }
      );
    }

    await db.customRole.delete({ where: { id } });
    return NextResponse.json({ message: "Role deleted successfully" });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to delete role" },
      { status: 500 }
    );
  }
}
