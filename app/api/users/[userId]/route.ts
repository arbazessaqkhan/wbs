import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { hashPassword } from "better-auth/crypto";

export const dynamic = "force-dynamic";

// GET /api/users/[userId]
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;
    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        company: true,
        customRole: { include: { permissions: true } },
        projectsAssigned: { include: { project: true } },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch user" }, { status: 500 });
  }
}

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
          archivedAt: new Date(),
        },
      });
      return NextResponse.json(archived);
    }

    // Restore action
    if (body.action === "restore") {
      const target = await db.user.findUnique({ where: { id: userId } });
      if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

      // Unique conflict check
      const conflict = await db.user.findFirst({
        where: {
          email: target.email,
          isArchived: false,
          id: { not: userId },
        },
      });

      if (conflict) {
        return NextResponse.json(
          { error: `Cannot restore account. Email '${target.email}' is currently in use by active user '${conflict.name}'.` },
          { status: 409 }
        );
      }

      const restored = await db.user.update({
        where: { id: userId },
        data: {
          isArchived: false,
          isActive: true,
          archivedAt: null,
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
    if (body.name) updateData.name = body.name.trim();
    if (body.email) updateData.email = body.email.trim().toLowerCase();
    if (body.role) updateData.role = body.role;
    if (body.userType) updateData.userType = body.userType;
    if (body.companyId !== undefined) updateData.companyId = body.companyId || null;
    if (body.customRoleId !== undefined) updateData.customRoleId = body.customRoleId || null;
    if (body.designation !== undefined) updateData.designation = body.designation?.trim() || null;
    if (body.department !== undefined) updateData.department = body.department?.trim() || null;
    if (body.phone !== undefined) updateData.phone = body.phone?.trim() || null;
    if (body.isActive !== undefined) updateData.isActive = body.isActive;

    const updatedUser = await db.user.update({
      where: { id: userId },
      data: updateData,
      include: {
        company: true,
        customRole: true,
      },
    });

    // If password provided in update, update or create Account credential
    if (body.password && typeof body.password === "string" && body.password.trim().length >= 6) {
      const hashedPassword = await hashPassword(body.password.trim());
      const existingAccount = await db.account.findFirst({
        where: { userId, providerId: "credential" },
      });
      if (existingAccount) {
        await db.account.update({
          where: { id: existingAccount.id },
          data: { password: hashedPassword },
        });
      } else {
        await db.account.create({
          data: {
            userId,
            accountId: userId,
            providerId: "credential",
            password: hashedPassword,
          },
        });
      }
    }

    return NextResponse.json(updatedUser);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update user account" }, { status: 500 });
  }
}

// DELETE /api/users/[userId] — Hard permanent delete user account with safeguards (Admin only)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { user: authUser, forbidden } = await requireRole(req, "manageUsers");
    if (forbidden) return forbidden;

    const { userId } = await params;

    const targetUser = await db.user.findUnique({
      where: { id: userId },
      include: {
        _count: {
          select: {
            documents: true,
            approvedDocs: true,
            sentMessages: true,
            projectsAssigned: true,
          },
        },
      },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Safeguard: Check if user owns vital historical records
    const uploadedDocs = targetUser._count.documents;
    const approvedDocs = targetUser._count.approvedDocs;
    const assignments = targetUser._count.projectsAssigned;

    if (uploadedDocs > 0 || approvedDocs > 0 || assignments > 0) {
      return NextResponse.json(
        {
          error: `Cannot permanently delete user '${targetUser.name}'. Account owns or approved ${uploadedDocs + approvedDocs} document(s) and is assigned to ${assignments} project(s). To preserve historical audit compliance, user must be soft-archived rather than hard deleted.`,
        },
        { status: 400 }
      );
    }

    // Clean up foreign key references, then delete user
    await db.$transaction([
      db.document.updateMany({ where: { approvedById: userId }, data: { approvedById: null } }),
      db.communication.deleteMany({ where: { senderId: userId } }),
      db.projectUser.deleteMany({ where: { userId } }),
      db.notification.deleteMany({ where: { userId } }),
      db.session.deleteMany({ where: { userId } }),
      db.account.deleteMany({ where: { userId } }),
      db.user.delete({ where: { id: userId } }),
    ]);

    return NextResponse.json({ success: true, message: "User account and related session data permanently deleted." });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to hard-delete user" }, { status: 500 });
  }
}
