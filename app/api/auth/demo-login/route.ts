import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { role } = await req.json();
    const targetRole = role || "NODAL_OFFICER";

    const emailMap: Record<string, string> = {
      NODAL_OFFICER: "nodal.officer@jkspdc.in",
      CONTRACTOR: "contractor@hydrotech.in",
      SITE_ENGINEER: "site.eng@jkspdc.in",
      FINANCE_OFFICER: "finance@jkspdc.in",
      MANAGEMENT: "md@jkspdc.in",
      ADMIN: "admin@jkspdc.in",
    };

    const nameMap: Record<string, string> = {
      NODAL_OFFICER: "Er. Ramesh Kumar (Nodal Officer)",
      CONTRACTOR: "HydroTech Engineering Pvt Ltd",
      SITE_ENGINEER: "Er. Altaf Hussain (Site Engineer)",
      FINANCE_OFFICER: "Sunil Sharma (Finance Officer)",
      MANAGEMENT: "Managing Director (MD Reviewer)",
      ADMIN: "System Administrator",
    };

    const targetEmail = emailMap[targetRole] || "nodal.officer@jkspdc.in";
    const targetName = nameMap[targetRole] || "Demo User";

    // Find or create user (no project seeding)
    let user = await db.user.findUnique({ where: { email: targetEmail } });
    if (!user) {
      user = await db.user.create({
        data: { email: targetEmail, name: targetName, role: targetRole },
      });
    }

    const response = NextResponse.json({ success: true, user, role: targetRole });

    response.cookies.set("demo_role", targetRole, {
      httpOnly: false,
      path: "/",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
    });

    response.cookies.set("demo_name", targetName, {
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
