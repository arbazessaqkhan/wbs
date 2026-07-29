import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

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
      email: `${cookies.demo_role.toLowerCase().replace("_", ".")}@jkspdc.in`,
      role: cookies.demo_role,
    };
  }

  return null;
}
