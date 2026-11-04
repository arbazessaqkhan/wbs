import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword } from "better-auth/crypto";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { role, userId, email, password } = body;

    let targetUser: any = null;

    // 1. Direct Email & Password Sign-In
    if (email && typeof email === "string" && email.trim()) {
      const cleanEmail = email.trim().toLowerCase();
      targetUser = await db.user.findFirst({
        where: { email: cleanEmail, isArchived: false },
        include: { company: true, customRole: true },
      });

      if (!targetUser) {
        return NextResponse.json(
          { error: `No active account found for email '${cleanEmail}'. Please check your email or contact the administrator.` },
          { status: 404 }
        );
      }

      if (!targetUser.isActive) {
        return NextResponse.json(
          { error: "This user account has been deactivated. Please contact the administrator." },
          { status: 403 }
        );
      }

      // Check password if an account credential was registered
      if (password && typeof password === "string") {
        const account = await db.account.findFirst({
          where: { userId: targetUser.id, providerId: "credential" },
        });

        if (account && account.password) {
          try {
            const isValid = await verifyPassword({
              password: password.trim(),
              hash: account.password,
            });
            if (!isValid) {
              return NextResponse.json({ error: "Invalid password. Please try again." }, { status: 401 });
            }
          } catch (_) {
            // If crypto mismatch or plain-text legacy
            if (account.password !== password.trim()) {
              return NextResponse.json({ error: "Invalid password. Please try again." }, { status: 401 });
            }
          }
        }
      }
    }

    // 2. Direct User ID Sign-In
    else if (userId && typeof userId === "string") {
      targetUser = await db.user.findUnique({
        where: { id: userId },
        include: { company: true, customRole: true },
      });
      if (!targetUser || targetUser.isArchived) {
        return NextResponse.json({ error: "User account not found or archived" }, { status: 404 });
      }
    }

    // 3. Dynamic Role Sign-In (Supports standard & all custom roles made by user)
    else {
      const targetRole = role ? String(role).trim() : "ADMIN";

      // A) Check if an actual registered user with this role already exists in DB
      targetUser = await db.user.findFirst({
        where: { role: targetRole, isArchived: false, isActive: true },
        include: { company: true, customRole: true },
        orderBy: { createdAt: "asc" },
      });

      // B) If no user exists with this role, check CustomRole in DB to get its label/description
      if (!targetUser) {
        const customRole = await db.customRole.findFirst({
          where: { name: targetRole },
        });

        const roleSlug = targetRole.toLowerCase().replace(/[^a-z0-9]+/g, ".");
        const roleName = customRole?.name
          ? customRole.name.replace(/_/g, " ")
          : targetRole.replace(/_/g, " ");

        const generatedEmail = `${roleSlug}@jkspdc.in`;

        // Check if user with that generated email exists
        targetUser = await db.user.findUnique({
          where: { email: generatedEmail },
          include: { company: true, customRole: true },
        });

        if (!targetUser) {
          targetUser = await db.user.create({
            data: {
              name: `${roleName} (Official)`,
              email: generatedEmail,
              role: targetRole,
              customRoleId: customRole ? customRole.id : null,
              designation: roleName,
              department: "JKSPDC Operations",
              userType: targetRole === "CONTRACTOR" ? "EXTERNAL_CONTRACTOR" : "INTERNAL_EMPLOYEE",
              isActive: true,
            },
            include: { company: true, customRole: true },
          });
        }
      }
    }

    if (!targetUser) {
      return NextResponse.json({ error: "Failed to resolve user account" }, { status: 500 });
    }

    const effectiveRole = targetUser.role;
    const effectiveName = targetUser.name || effectiveRole;

    const response = NextResponse.json({
      success: true,
      user: {
        id: targetUser.id,
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role,
      },
      role: effectiveRole,
    });

    response.cookies.set("demo_role", effectiveRole, {
      httpOnly: false,
      path: "/",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
    });

    response.cookies.set("demo_name", effectiveName, {
      httpOnly: false,
      path: "/",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
    });

    response.cookies.set("demo_user_id", targetUser.id, {
      httpOnly: false,
      path: "/",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to log in" }, { status: 500 });
  }
}
