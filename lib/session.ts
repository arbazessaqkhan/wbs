import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { CAN, hasModulePermission, SystemModule, Operation } from "@/lib/rbac";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  userType?: string | null;
  employeeId?: string | null;
  designation?: string | null;
  department?: string | null;
  phone?: string | null;
  companyId?: string | null;
  company?: any;
  customRoleId?: string | null;
  customRole?: any;
}

export const ROLE_DEMO_EMAILS: Record<string, string> = {
  ADMIN: "admin@jkspdc.in",
  NODAL_OFFICER: "nodal.officer@jkspdc.in",
  CONTRACTOR: "contractor@hydrotech.in",
  SITE_ENGINEER: "site.eng@jkspdc.in",
  FINANCE_OFFICER: "finance@jkspdc.in",
  MANAGEMENT: "md@jkspdc.in",
};

/**
 * Gets the current user identity from:
 * 1. req.cookies (NextRequest)
 * 2. next/headers cookies() store
 * 3. better-auth session
 */
export async function getSessionUser(req: NextRequest): Promise<SessionUser | null> {
  // 1. Try NextRequest built-in cookies
  let demoUserIdCookie = req.cookies.get("demo_user_id")?.value;
  let demoRole = req.cookies.get("demo_role")?.value;
  let demoName = req.cookies.get("demo_name")?.value;

  // 2. Try async next/headers cookies() as fallback
  if (!demoRole) {
    try {
      const cookieStore = await cookies();
      demoUserIdCookie = demoUserIdCookie || cookieStore.get("demo_user_id")?.value;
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
    demoUserIdCookie = demoUserIdCookie || parsed.demo_user_id;
    demoRole = parsed.demo_role;
    demoName = parsed.demo_name;
  }

  if (demoRole || demoUserIdCookie) {
    const targetEmail = demoRole ? ROLE_DEMO_EMAILS[demoRole] : undefined;
    const demoEmail = targetEmail || (demoRole ? `${demoRole.toLowerCase().replace(/_/g, ".")}@jkspdc.in` : "user@jkspdc.in");
    const demoUserId = demoRole ? `demo-${demoRole}` : undefined;
    const name = demoName || (demoRole ? demoRole.replace(/_/g, " ") : "User");

    try {
      const { db } = await import("@/lib/db");

      let existingUser: any = null;

      // 1. If explicit user ID cookie exists, look up that exact active user first
      if (demoUserIdCookie) {
        existingUser = await db.user.findFirst({
          where: { id: demoUserIdCookie, isArchived: false },
          include: {
            company: true,
            customRole: {
              include: { permissions: true },
            },
          },
        });
      }

      // 2. If no user found by ID, look up by name/email/role fallback
      if (!existingUser) {
        const orConditions: any[] = [];
        if (targetEmail) orConditions.push({ email: targetEmail });
        if (demoUserId) orConditions.push({ id: demoUserId });
        if (demoName) orConditions.push({ name: demoName, isArchived: false });
        if (demoRole) orConditions.push({ role: demoRole, isArchived: false });

        if (orConditions.length > 0) {
          existingUser = await db.user.findFirst({
            where: { OR: orConditions },
            include: {
              company: true,
              customRole: {
                include: { permissions: true },
              },
            },
          });
        }
      }

      if (!existingUser) {
        const isContractor = demoRole === "CONTRACTOR";
        let defaultCompanyId: string | undefined = undefined;

        if (isContractor) {
          let defaultComp = await db.company.findFirst({ where: { name: "HydroTech Engineering Pvt Ltd" } });
          if (!defaultComp) {
            defaultComp = await db.company.create({
              data: {
                name: "HydroTech Engineering Pvt Ltd",
                code: "HYDRO-TECH-01",
                regNumber: "JK-REG-2024-8841",
                email: "contact@hydrotech.in",
                phone: "+91 94190 12345",
                address: "Industrial Complex, Phase II, Srinagar, J&K",
                status: "ACTIVE",
              },
            });
          }
          defaultCompanyId = defaultComp.id;
        }

        existingUser = await db.user.create({
          data: {
            id: demoUserId,
            name,
            email: demoEmail,
            role: demoRole,
            userType: isContractor ? "EXTERNAL_CONTRACTOR" : "INTERNAL_EMPLOYEE",
            designation: isContractor ? "Lead Project Contractor" : demoRole.replace("_", " "),
            department: isContractor ? "External Works" : "Engineering & Operations",
            companyId: defaultCompanyId,
          },
          include: {
            company: true,
            customRole: {
              include: { permissions: true },
            },
          },
        });
      }

      return {
        id: existingUser.id,
        name: existingUser.name,
        email: existingUser.email,
        role: existingUser.role,
        userType: existingUser.userType,
        employeeId: existingUser.employeeId,
        designation: existingUser.designation,
        department: existingUser.department,
        phone: existingUser.phone,
        companyId: existingUser.companyId,
        company: existingUser.company,
        customRoleId: existingUser.customRoleId,
        customRole: existingUser.customRole,
      };
    } catch (_) {
      return {
        id: demoUserId || demoUserIdCookie || "demo-user",
        name,
        email: demoEmail,
        role: demoRole || "NODAL_OFFICER",
        userType: demoRole === "CONTRACTOR" ? "EXTERNAL_CONTRACTOR" : "INTERNAL_EMPLOYEE",
        companyId: undefined,
        company: null,
      };
    }
  }

  // Fall back to real better-auth session
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (session?.user) {
      const { db } = await import("@/lib/db");
      const fullUser = await db.user.findUnique({
        where: { id: session.user.id },
        include: {
          company: true,
          customRole: { include: { permissions: true } },
        },
      });
      if (fullUser) {
        return {
          id: fullUser.id,
          name: fullUser.name,
          email: fullUser.email,
          role: fullUser.role,
          userType: fullUser.userType,
          employeeId: fullUser.employeeId,
          designation: fullUser.designation,
          department: fullUser.department,
          phone: fullUser.phone,
          companyId: fullUser.companyId,
          company: fullUser.company,
          customRoleId: fullUser.customRoleId,
          customRole: fullUser.customRole,
        };
      }
      return {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: (session.user as any).role || "NODAL_OFFICER",
      };
    }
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
): Promise<{ user: SessionUser; forbidden: null } | { user: null; forbidden: NextResponse }> {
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
      user: null,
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

/**
 * Server-side module operation permission guard.
 */
export async function requireModulePermission(
  req: NextRequest,
  module: SystemModule,
  operation: Operation
): Promise<{ user: SessionUser; forbidden: null } | { user: null; forbidden: NextResponse }> {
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

  if (user.role === "ADMIN") {
    return { user, forbidden: null };
  }

  let customPerms: Record<string, any> | null = null;
  if (user.customRole?.permissions) {
    customPerms = {};
    for (const p of user.customRole.permissions) {
      customPerms[p.module] = p;
    }
  }

  const allowed = hasModulePermission(user.role, module, operation, customPerms);
  if (!allowed) {
    return {
      user: null,
      forbidden: NextResponse.json(
        {
          error: `Forbidden. Role '${user.role}' lacks '${operation}' permission on '${module}'.`,
        },
        { status: 403 }
      ),
    };
  }

  return { user, forbidden: null };
}
