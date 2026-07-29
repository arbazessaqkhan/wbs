import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { CAN } from "@/lib/rbac";

/**
 * Gets the current user identity from either:
 * 1. A real better-auth session cookie (production login)
 * 2. A demo_role / demo_name cookie (demo mode)
 *
 * Returns null only if neither exists.
 */
export async function getSessionUser(req: NextRequest) {
  // Try real auth session first
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (session?.user) return session.user;
  } catch (_) {
    // ignore auth errors in demo mode
  }

  // Fall back to demo cookies
  const cookieHeader = req.headers.get("cookie") || "";
  const cookies = Object.fromEntries(
    cookieHeader.split(";").map((c) => {
      const [k, ...v] = c.trim().split("=");
      return [k, decodeURIComponent(v.join("="))];
    })
  );

  if (cookies.demo_role) {
    return {
      id: `demo-${cookies.demo_role}`,
      name: cookies.demo_name || cookies.demo_role,
      email: `${cookies.demo_role.toLowerCase().replace(/_/g, ".")}@jkspdc.in`,
      role: cookies.demo_role,
    };
  }

  return null;
}

/**
 * Server-side role guard.
 * Returns the user if they have the required permission, or a 403 response.
 *
 * Usage in API route:
 *   const { user, forbidden } = await requireRole(req, "createProject");
 *   if (forbidden) return forbidden;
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
