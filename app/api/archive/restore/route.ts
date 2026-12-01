import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { can } from "@/lib/rbac";
import { notifyByRoles } from "@/lib/notify";

export const dynamic = "force-dynamic";

/**
 * POST /api/archive/restore
 * Centralized restoration handler for any archived entity with conflict checks and validation.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    if (!can(user.role, "restoreArchive")) {
      return NextResponse.json(
        { error: `Access denied. Role '${user.role}' lacks authorization to restore archived records.` },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { entityType, id } = body;

    if (!entityType || !id) {
      return NextResponse.json(
        { error: "Both entityType and id are required for record restoration." },
        { status: 400 }
      );
    }

    switch (entityType) {
      case "PROJECT": {
        const project = await db.project.findUnique({ where: { id } });
        if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
        if (!project.isArchived) {
          return NextResponse.json({ error: "Project is already active." }, { status: 400 });
        }

        // Unique conflict check on active projects
        const conflict = await db.project.findFirst({
          where: {
            code: project.code,
            isArchived: false,
            id: { not: id },
          },
        });

        if (conflict) {
          return NextResponse.json(
            {
              error: `Conflict detected: Active project '${conflict.title}' already uses code '${project.code}'. Update the conflicting code before restoring.`,
            },
            { status: 409 }
          );
        }

        const restored = await db.project.update({
          where: { id },
          data: {
            isArchived: false,
            archivedAt: null,
            status: "AWARD",
          },
        });

        try {
          await notifyByRoles(["NODAL_OFFICER", "MANAGEMENT"], {
            title: "✅ Project Restored from Archive",
            message: `Project '${restored.title}' (${restored.code}) was recovered by ${user.name}.`,
            projectId: id,
          }, user.id);
        } catch (_) {}

        return NextResponse.json({
          message: `Project '${restored.title}' restored to active catalog successfully.`,
          record: restored,
        });
      }

      case "EMPLOYEE": {
        const employee = await db.user.findUnique({ where: { id } });
        if (!employee) return NextResponse.json({ error: "Employee record not found" }, { status: 404 });
        if (!employee.isArchived) {
          return NextResponse.json({ error: "Employee is already in active service." }, { status: 400 });
        }

        // Email conflict check
        const conflict = await db.user.findFirst({
          where: {
            email: employee.email,
            isArchived: false,
            id: { not: id },
          },
        });

        if (conflict) {
          return NextResponse.json(
            {
              error: `Conflict detected: Active user '${conflict.name}' already uses email '${employee.email}'. Resolve email collision first.`,
            },
            { status: 409 }
          );
        }

        const restored = await db.user.update({
          where: { id },
          data: {
            isArchived: false,
            isActive: true,
            archivedAt: null,
          },
        });

        return NextResponse.json({
          message: `JKSPDC Employee '${restored.name}' restored to active duty successfully.`,
          record: restored,
        });
      }

      case "COMPANY": {
        const company = await db.company.findUnique({ where: { id } });
        if (!company) return NextResponse.json({ error: "Company not found" }, { status: 404 });
        if (!company.isArchived) {
          return NextResponse.json({ error: "Company is already active." }, { status: 400 });
        }

        // Code conflict check
        const conflict = await db.company.findFirst({
          where: {
            code: company.code,
            isArchived: false,
            id: { not: id },
          },
        });

        if (conflict) {
          return NextResponse.json(
            {
              error: `Conflict detected: Active company '${conflict.name}' already uses registration code '${company.code}'.`,
            },
            { status: 409 }
          );
        }

        const restored = await db.company.update({
          where: { id },
          data: {
            isArchived: false,
            archivedAt: null,
            status: "ACTIVE",
          },
        });

        return NextResponse.json({
          message: `Contractor firm '${restored.name}' restored to active register successfully.`,
          record: restored,
        });
      }

      case "USER": {
        const targetUser = await db.user.findUnique({ where: { id } });
        if (!targetUser) return NextResponse.json({ error: "User account not found" }, { status: 404 });
        if (!targetUser.isArchived) {
          return NextResponse.json({ error: "User account is already active." }, { status: 400 });
        }

        const conflict = await db.user.findFirst({
          where: {
            email: targetUser.email,
            isArchived: false,
            id: { not: id },
          },
        });

        if (conflict) {
          return NextResponse.json(
            {
              error: `Conflict detected: Active account '${conflict.name}' already uses email '${targetUser.email}'.`,
            },
            { status: 409 }
          );
        }

        const restored = await db.user.update({
          where: { id },
          data: {
            isArchived: false,
            isActive: true,
            archivedAt: null,
          },
        });

        return NextResponse.json({
          message: `Contractor user '${restored.name}' account restored successfully.`,
          record: restored,
        });
      }

      case "WORK": {
        const work = await db.work.findUnique({ where: { id } });
        if (!work) return NextResponse.json({ error: "Work record not found" }, { status: 404 });
        if (!work.isArchived) {
          return NextResponse.json({ error: "Work is already active in catalog." }, { status: 400 });
        }

        const conflict = await db.work.findFirst({
          where: {
            workReference: work.workReference,
            isArchived: false,
            id: { not: id },
          },
        });

        if (conflict) {
          return NextResponse.json(
            {
              error: `Conflict detected: Active Work '${conflict.title}' already uses reference '${work.workReference}'.`,
            },
            { status: 409 }
          );
        }

        const restored = await db.work.update({
          where: { id },
          data: {
            isArchived: false,
            archivedAt: null,
          },
        });

        await db.workAuditEvent.create({
          data: {
            workId: id,
            eventType: "WORK_RESTORED",
            actorUserId: user.id,
            actorNameSnapshot: user.name || "Administrator",
            summary: `Work record restored from Archive Vault by ${user.name}`,
          },
        });

        return NextResponse.json({
          message: `Work '${restored.title}' restored to active catalog successfully.`,
          record: restored,
        });
      }

      default:
        return NextResponse.json(
          { error: `Unsupported entity type '${entityType}'. Supported: PROJECT, EMPLOYEE, COMPANY, USER, WORK.` },
          { status: 400 }
        );
    }
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to restore record" },
      { status: 500 }
    );
  }
}
