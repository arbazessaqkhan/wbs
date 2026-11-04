import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireModulePermission } from "@/lib/session";
import { MODULES, DEFAULT_ROLE_PERMISSIONS, ROLES } from "@/lib/rbac";

export const dynamic = "force-dynamic";

// GET /api/roles - fetch all system roles + custom roles with module-wise permissions
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    // Note: Allow unauthenticated GET so login page and topbar can display dynamic system & custom roles

    // 1. Fetch custom roles from database
    const dbRoles = await db.customRole.findMany({
      include: {
        permissions: true,
        _count: { select: { users: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    // 2. Format default system roles
    const systemRoleDescriptions: Record<string, string> = {
      ADMIN: "Full system superuser with unrestricted access across all modules and operations.",
      SITE_ENGINEER: "Field officer conducting on-site milestone inspections, technical checks, and site logs.",
      NODAL_OFFICER: "JKSPDC Project Owner managing WBS baselines, approvals, documents, and contractor supervision.",
      FINANCE_OFFICER: "Disbursement authority verifying RA bills, bank guarantees, and executing fund releases.",
      CONTRACTOR: "External executing agency proposing WBS schedules, uploading deliverables, and claiming bills.",
      MANAGEMENT: "Strategic executive overview (MD & Directors) for real-time progress, financial KPIs, and delay analytics.",
    };

    const systemRoles = Object.keys(ROLES).map((roleKey) => {
      const perms = DEFAULT_ROLE_PERMISSIONS[roleKey] || {};
      const permissionsArray = MODULES.map((m) => {
        const p = perms[m.id] || { canView: false, canAdd: false, canEdit: false, canDelete: false };
        return {
          module: m.id,
          moduleLabel: m.label,
          canView: p.canView,
          canAdd: p.canAdd,
          canEdit: p.canEdit,
          canDelete: p.canDelete,
        };
      });

      return {
        id: `sys-${roleKey}`,
        name: roleKey,
        label: roleKey.replace("_", " "),
        description: systemRoleDescriptions[roleKey] || "Standard system role",
        isSystem: true,
        permissions: permissionsArray,
      };
    });

    // 3. Format custom database roles
    const customRolesFormatted = dbRoles.map((r) => {
      const permMap: Record<string, any> = {};
      r.permissions.forEach((p) => {
        permMap[p.module] = p;
      });

      const permissionsArray = MODULES.map((m) => {
        const p = permMap[m.id] || { canView: false, canAdd: false, canEdit: false, canDelete: false };
        return {
          module: m.id,
          moduleLabel: m.label,
          canView: Boolean(p.canView),
          canAdd: Boolean(p.canAdd),
          canEdit: Boolean(p.canEdit),
          canDelete: Boolean(p.canDelete),
        };
      });

      return {
        id: r.id,
        name: r.name,
        label: r.name,
        description: r.description,
        isSystem: r.isSystem,
        userCount: r._count.users,
        permissions: permissionsArray,
      };
    });

    return NextResponse.json({
      modules: MODULES,
      roles: [...systemRoles, ...customRolesFormatted],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch roles" },
      { status: 500 }
    );
  }
}

// POST /api/roles - Create custom role with module permissions (Admin or ROLES canAdd)
export async function POST(req: NextRequest) {
  try {
    const { user, forbidden } = await requireModulePermission(req, "ROLES", "canAdd");
    if (forbidden) return forbidden;

    const body = await req.json();
    const { name, description, permissions } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "Role name is required" }, { status: 400 });
    }

    const cleanName = name.trim().toUpperCase().replace(/\s+/g, "_");

    // Prevent overwriting built-in system role names
    if (ROLES[cleanName as keyof typeof ROLES]) {
      return NextResponse.json(
        { error: `Cannot use '${cleanName}' as it is a reserved system role name.` },
        { status: 400 }
      );
    }

    const existing = await db.customRole.findUnique({ where: { name: cleanName } });
    if (existing) {
      return NextResponse.json({ error: `A role named '${cleanName}' already exists.` }, { status: 400 });
    }

    // Create role
    const createdRole = await db.customRole.create({
      data: {
        name: cleanName,
        description: description?.trim() || null,
        isSystem: false,
      },
    });

    // Create permissions
    if (Array.isArray(permissions) && permissions.length > 0) {
      for (const p of permissions) {
        if (p.module) {
          await db.rolePermission.create({
            data: {
              roleId: createdRole.id,
              module: p.module,
              canView: Boolean(p.canView),
              canAdd: Boolean(p.canAdd),
              canEdit: Boolean(p.canEdit),
              canDelete: Boolean(p.canDelete),
            },
          });
        }
      }
    }

    const fullRole = await db.customRole.findUnique({
      where: { id: createdRole.id },
      include: { permissions: true },
    });

    return NextResponse.json(fullRole, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to create role" },
      { status: 500 }
    );
  }
}
