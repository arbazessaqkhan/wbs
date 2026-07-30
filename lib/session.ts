import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { CAN } from "@/lib/rbac";

/**
 * Gets the current user identity from:
 * 1. req.cookies (NextRequest)
 * 2. next/headers cookies() store
 * 3. better-auth session
 */
export async function getSessionUser(req: NextRequest) {
  // 1. Try NextRequest built-in cookies
  let demoRole = req.cookies.get("demo_role")?.value;
  let demoName = req.cookies.get("demo_name")?.value;

  // 2. Try async next/headers cookies() as fallback
  if (!demoRole) {
    try {
      const cookieStore = await cookies();
      demoRole = cookieStore.get("demo_role")?.value;
      demoName = cookieStore.get("demo_name")?.value;
    } catch (_) {}
  }

  // 3. Try header split fallback
  if (!demoRole) {
    const cookieHeader = req.headers.get("cookie") || "";
    const parsed = Object.fromEntries(
      cookieHeader.split(";").map((c) => {
        const [k, ...v] = c.trim().split("=");
        return [k, decodeURIComponent(v.join("="))];
      })
    );
    demoRole = parsed.demo_role;
    demoName = parsed.demo_name;
  }

  if (demoRole) {
    const demoUserId = `demo-${demoRole}`;
    const demoEmail = `${demoRole.toLowerCase().replace(/_/g, ".")}@jkspdc.in`;
    const name = demoName || demoRole;

    try {
      const { db } = await import("@/lib/db");
      let existingUser = await db.user.findFirst({
        where: { OR: [{ id: demoUserId }, { email: demoEmail }] },
      });

      if (!existingUser) {
        existingUser = await db.user.create({
          data: {
            id: demoUserId,
            name,
            email: demoEmail,
            role: demoRole,
          },
        });
      }

      return {
        id: existingUser.id,
        name: existingUser.name,
        email: existingUser.email,
        role: existingUser.role,
      };
    } catch (_) {
      return {
        id: demoUserId,
        name,
        email: demoEmail,
        role: demoRole,
      };
    }
  }

  // Fall back to real better-auth session
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (session?.user) return session.user;
  } catch (_) {}

  return null;
}

/**
 * Server-side role guard.
 * Returns the user if allowed, or a 403 / 401 response.
 */
export async function requireRole(
  req: NextRequest,
  action: string
): Promise<{ user: any; forbidden: NextResponse | null }> {
  const user = await getSessionUser(req);

  if (!user) {
    return {
      user: null,
      forbidden: NextResponse.json(
        { error: "Unauthenticated. Please log in first." },
        { status: 401 }
      ),
    };
  }

  // ADMIN always has full access to all system endpoints
  if (user.role === "ADMIN") {
    return { user, forbidden: null };
  }

  const allowedRoles = CAN[action] || [];
  if (!allowedRoles.includes(user.role)) {
    return {
      user,
      forbidden: NextResponse.json(
        {
          error: `Access denied. Role '${user.role}' cannot perform '${action}'. Required: ${allowedRoles.join(" or ")}.`,
        },
        { status: 403 }
      ),
    };
  }

  return { user, forbidden: null };
}
