import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT /api/users/[userId] — Update user, soft delete (archive), or restore account (Admin only)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { user: authUser, forbidden } = await requireRole(req, "manageUsers");
    if (forbidden) return forbidden;

    const { userId } = await params;
    const body = await req.json();

    // Soft delete / archive action
    if (body.action === "archive") {
      const archived = await db.user.update({
        where: { id: userId },
        data: {
          isArchived: true,
          isActive: false,
        },
      });
      return NextResponse.json(archived);
    }

    // Restore action
    if (body.action === "restore") {
      const restored = await db.user.update({
        where: { id: userId },
        data: {
          isArchived: false,
          isActive: true,
        },
      });
      return NextResponse.json(restored);
    }

    // Toggle active/inactive
    if (body.action === "toggleActive") {
      const existing = await db.user.findUnique({ where: { id: userId } });
      if (!existing) return NextResponse.json({ error: "User not found" }, { status: 404 });

      const updated = await db.user.update({
        where: { id: userId },
        data: {
          isActive: !existing.isActive,
        },
      });
      return NextResponse.json(updated);
    }

    // Standard edit
    const updateData: any = {};
    if (body.name) updateData.name = body.name;
    if (body.email) updateData.email = body.email;
    if (body.role) updateData.role = body.role;
    if (body.isActive !== undefined) updateData.isActive = body.isActive;

    const updatedUser = await db.user.update({
      where: { id: userId },
      data: updateData,
    });

    return NextResponse.json(updatedUser);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update user account" }, { status: 500 });
  }
}

// DELETE /api/users/[userId] — Hard permanent delete user account (Admin only)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { user: authUser, forbidden } = await requireRole(req, "manageUsers");
    if (forbidden) return forbidden;

    const { userId } = await params;

    // Clean up all foreign key references, then delete user
    await db.$transaction([
      // Nullify document approvals referencing this user
      db.document.updateMany({ where: { approvedById: userId }, data: { approvedById: null } }),
      // Delete documents uploaded by this user
      db.document.deleteMany({ where: { uploadedById: userId } }),
      // Delete communications sent by this user
      db.communication.deleteMany({ where: { senderId: userId } }),
      // Delete join table & notifications
      db.projectUser.deleteMany({ where: { userId } }),
      db.notification.deleteMany({ where: { userId } }),
      // Delete auth records
      db.session.deleteMany({ where: { userId } }),
      db.account.deleteMany({ where: { userId } }),
      // Finally delete the user
      db.user.delete({ where: { id: userId } }),
    ]);

    return NextResponse.json({ message: "User account permanently deleted from system." });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete user account" }, { status: 500 });
  }
}
