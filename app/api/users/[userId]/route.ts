import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT /api/users/[userId] — Update user account (Admin only)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { user: authUser, forbidden } = await requireRole(req, "manageUsers");
    if (forbidden) return forbidden;

    const { userId } = await params;
    const body = await req.json();

    const updateData: any = {};
    if (body.name) updateData.name = body.name;
    if (body.email) updateData.email = body.email;
    if (body.role) updateData.role = body.role;

    const updatedUser = await db.user.update({
      where: { id: userId },
      data: updateData,
    });

    return NextResponse.json(updatedUser);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update user account" }, { status: 500 });
  }
}

// DELETE /api/users/[userId] — Delete user account (Admin only)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { user: authUser, forbidden } = await requireRole(req, "manageUsers");
    if (forbidden) return forbidden;

    const { userId } = await params;

    await db.user.delete({
      where: { id: userId },
    });

    return NextResponse.json({ message: "User account deleted successfully" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete user account" }, { status: 500 });
  }
}
