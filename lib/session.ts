import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { CAN, hasModulePermission, SystemModule, Operation, can } from "@/lib/rbac";
import { db } from "@/lib/db";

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

/**
 * Gets the current verified user identity strictly from the database-backed Better Auth session.
 * Rejects any client-controlled demo cookies, fake headers, or unauthenticated requests.
 */
export async function getSessionUser(req?: NextRequest): Promise<SessionUser | null> {
  try {
    let reqHeaders: Headers;
    if (req) {
      reqHeaders = req.headers;
    } else {
      reqHeaders = await headers();
    }

    const session = await auth.api.getSession({ headers: reqHeaders });
    if (!session?.user?.id) {
      return null;
    }

    const fullUser = await db.user.findUnique({
      where: { id: session.user.id },
      include: {
        company: true,
        customRole: {
          include: { permissions: true },
        },
      },
    });

    if (!fullUser || !fullUser.isActive || fullUser.isArchived) {
      return null;
    }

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
  } catch (err: any) {
    if (err?.digest === "DYNAMIC_SERVER_USAGE") throw err;
    console.error("getSessionUser error:", err);
    return null;
  }
}

/**
 * Server-side role guard.
 * Returns the user if allowed, or a 401 / 403 response.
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
  if (user.role === "ADMIN" || user.role.toUpperCase().includes("ADMIN")) {
    return { user, forbidden: null };
  }

  const isAllowed = can(user.role, action);
  if (!isAllowed) {
    const allowedRoles = CAN[action] || [];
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

  if (user.role === "ADMIN" || user.role.toUpperCase().includes("ADMIN")) {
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

/**
 * Server-side project access guard.
 * Ensures:
 * 1. Unauthenticated users are rejected with 401.
 * 2. ADMIN and MANAGEMENT have enterprise-wide access.
 * 3. Contractors and other roles can ONLY access projects they are assigned to (or their company/email).
 * 4. Contractors cannot access another contractor's project by changing URL, project ID or API request.
 */
export async function requireProjectAccess(
  req: NextRequest,
  projectId: string,
  requiredOperation?: Operation,
  targetModule: SystemModule = "PROJECTS"
): Promise<{ user: SessionUser; project: any; forbidden: null } | { user: null; project: null; forbidden: NextResponse }> {
  const user = await getSessionUser(req);

  if (!user) {
    return {
      user: null,
      project: null,
      forbidden: NextResponse.json(
        { error: "Unauthenticated. Please log in first." },
        { status: 401 }
      ),
    };
  }

  const project = await db.project.findUnique({
    where: { id: projectId },
    include: {
      assignedUsers: true,
      consortiumCompanies: true,
      company: true,
    },
  });

  if (!project) {
    return {
      user: null,
      project: null,
      forbidden: NextResponse.json(
        { error: "Project not found" },
        { status: 404 }
      ),
    };
  }

  const isAdminOrManagement =
    user.role === "ADMIN" ||
    user.role === "MANAGEMENT" ||
    user.role.toUpperCase().includes("ADMIN");

  if (!isAdminOrManagement) {
    const isAssignedUser = project.assignedUsers?.some((au: any) => au.userId === user.id);
    const isAssignedCompany =
      user.companyId &&
      (project.companyId === user.companyId ||
        project.consortiumCompanies?.some((c: any) => c.companyId === user.companyId));
    const isContractorEmail =
      project.contractorEmail &&
      user.email &&
      project.contractorEmail.toLowerCase() === user.email.toLowerCase();

    if (!isAssignedUser && !isAssignedCompany && !isContractorEmail) {
      return {
        user: null,
        project: null,
        forbidden: NextResponse.json(
          { error: "Access denied. You are not assigned to this project." },
          { status: 403 }
        ),
      };
    }
  }

  if (requiredOperation) {
    let customPerms: Record<string, any> | null = null;
    if (user.customRole?.permissions) {
      customPerms = {};
      for (const p of user.customRole.permissions) {
        customPerms[p.module] = p;
      }
    }

    const allowed = hasModulePermission(user.role, targetModule, requiredOperation, customPerms);
    if (!allowed) {
      return {
        user: null,
        project: null,
        forbidden: NextResponse.json(
          { error: `Forbidden. Role '${user.role}' lacks '${requiredOperation}' permission.` },
          { status: 403 }
        ),
      };
    }
  }

  return { user, project, forbidden: null };
}
