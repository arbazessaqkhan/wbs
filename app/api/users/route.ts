import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireModulePermission } from "@/lib/session";
import { hashPassword } from "better-auth/crypto";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userType = searchParams.get("userType");
    const role = searchParams.get("role");
    const companyId = searchParams.get("companyId");
    const includeArchived = searchParams.get("includeArchived") === "true";

    const where: any = {};
    if (!includeArchived) {
      where.isArchived = false;
    }
    if (userType && userType !== "ALL") {
      where.userType = userType;
    }
    if (role && role !== "ALL") {
      where.role = role;
    }
    if (companyId) {
      where.companyId = companyId;
    }

    const users = await db.user.findMany({
      where,
      include: {
        company: { select: { id: true, name: true, code: true } },
        customRole: { select: { id: true, name: true } },
        projectsAssigned: {
          include: {
            project: { select: { id: true, code: true, title: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(users);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch users" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user: authUser, forbidden } = await requireModulePermission(req, "USERS", "canAdd");
    if (forbidden) return forbidden;

    const body = await req.json();
    const { name, email, password, role, userType, companyId, customRoleId, designation, department, phone, employeeId } = body;

    if (!name || !email) {
      return NextResponse.json({ error: "Missing required user fields" }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await db.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return NextResponse.json({ error: "A user with this email already exists" }, { status: 400 });
    }

    const user = await db.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        role: role || "CONTRACTOR",
        userType: userType || (role === "CONTRACTOR" ? "EXTERNAL_CONTRACTOR" : "INTERNAL_EMPLOYEE"),
        companyId: companyId || null,
        customRoleId: customRoleId || null,
        designation: designation?.trim() || null,
        department: department?.trim() || null,
        phone: phone?.trim() || null,
        employeeId: employeeId?.trim() || null,
        isActive: true,
      },
      include: {
        company: true,
        customRole: true,
      },
    });

    // If a password was provided, create the authentication Account record
    if (password && typeof password === "string" && password.trim().length >= 6) {
      const hashedPassword = await hashPassword(password.trim());
      await db.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: "credential",
          password: hashedPassword,
        },
      });
    }

    return NextResponse.json(user, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create user account" }, { status: 500 });
  }
}
