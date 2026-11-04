import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireModulePermission } from "@/lib/session";
import { hashPassword } from "better-auth/crypto";

export const dynamic = "force-dynamic";

// PUT /api/employees/[id] - update JKSPDC employee, archive, or restore
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    // Archive action
    if (body.action === "archive") {
      const { user, forbidden } = await requireModulePermission(req, "EMPLOYEES", "canDelete");
      if (forbidden) return forbidden;

      const employee = await db.user.findUnique({ where: { id } });
      if (!employee) return NextResponse.json({ error: "Employee not found" }, { status: 404 });

      const updated = await db.user.update({
        where: { id },
        data: {
          isArchived: true,
          isActive: false,
          archivedAt: new Date(),
        },
      });

      return NextResponse.json({
        message: `Employee '${employee.name}' archived successfully. Historical records preserved.`,
        employee: updated,
      });
    }

    // Restore action
    if (body.action === "restore") {
      const { user, forbidden } = await requireModulePermission(req, "EMPLOYEES", "canEdit");
      if (forbidden) return forbidden;

      const employee = await db.user.findUnique({ where: { id } });
      if (!employee) return NextResponse.json({ error: "Employee not found" }, { status: 404 });

      // Unique conflict check on active accounts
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
            error: `Cannot restore employee. An active account ('${conflict.name}') already uses email '${employee.email}'.`,
          },
          { status: 409 }
        );
      }

      const updated = await db.user.update({
        where: { id },
        data: {
          isArchived: false,
          isActive: true,
          archivedAt: null,
        },
      });

      return NextResponse.json({
        message: `Employee '${employee.name}' restored to active duty successfully.`,
        employee: updated,
      });
    }

    // Standard edit
    const { user, forbidden } = await requireModulePermission(req, "EMPLOYEES", "canEdit");
    if (forbidden) return forbidden;

    const { name, employeeId, designation, department, phone, role, customRoleId, isActive, password } = body;

    const updated = await db.user.update({
      where: { id },
      data: {
        ...(name && { name: name.trim() }),
        ...(employeeId && { employeeId: employeeId.trim() }),
        ...(designation !== undefined && { designation: designation?.trim() || null }),
        ...(department !== undefined && { department: department?.trim() || null }),
        ...(phone !== undefined && { phone: phone?.trim() || null }),
        ...(role && { role }),
        ...(customRoleId !== undefined && { customRoleId: customRoleId || null }),
        ...(isActive !== undefined && { isActive }),
      },
      include: {
        customRole: true,
      },
    });

    if (password && typeof password === "string" && password.trim().length >= 6) {
      const hashedPassword = await hashPassword(password.trim());
      const existingAccount = await db.account.findFirst({
        where: { userId: id, providerId: "credential" },
      });

      if (existingAccount) {
        await db.account.update({
          where: { id: existingAccount.id },
          data: { password: hashedPassword },
        });
      } else {
        await db.account.create({
          data: {
            userId: id,
            accountId: id,
            providerId: "credential",
            password: hashedPassword,
          },
        });
      }
    }

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update employee" },
      { status: 500 }
    );
  }
}

// DELETE /api/employees/[id] - Soft-archive (default) or Restricted Permanent Delete (?hard=true)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const isHardDelete = searchParams.get("hard") === "true";

    const employee = await db.user.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            documents: true,
            approvedDocs: true,
            sentMessages: true,
            projectsAssigned: true,
          },
        },
      },
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    if (isHardDelete) {
      const user = await getSessionUser(req);
      if (!user || user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Permanent deletion requires Administrator authorization." },
          { status: 403 }
        );
      }

      // Safeguards: check audit references
      const totalDocs = employee._count.documents + employee._count.approvedDocs;
      const totalProjects = employee._count.projectsAssigned;
      const totalComms = employee._count.sentMessages;

      if (totalDocs > 0 || totalProjects > 0 || totalComms > 0) {
        return NextResponse.json(
          {
            error: `Cannot permanently delete employee '${employee.name}'. Officer has historical linkages: ${totalDocs} document(s), ${totalProjects} project team assignments, and ${totalComms} official communication records. Archiving must be retained for public accountability.`,
            dependencies: {
              documents: totalDocs,
              projects: totalProjects,
              communications: totalComms,
            },
          },
          { status: 400 }
        );
      }

      // Safe deletion for zero-dependency records
      await db.$transaction([
        db.notification.deleteMany({ where: { userId: id } }),
        db.session.deleteMany({ where: { userId: id } }),
        db.account.deleteMany({ where: { userId: id } }),
        db.user.delete({ where: { id } }),
      ]);

      return NextResponse.json({
        message: `Employee record '${employee.name}' has been permanently deleted from the system.`,
      });
    }

    // Default Soft Archive
    const { user, forbidden } = await requireModulePermission(req, "EMPLOYEES", "canDelete");
    if (forbidden) return forbidden;

    const updated = await db.user.update({
      where: { id },
      data: {
        isArchived: true,
        isActive: false,
        archivedAt: new Date(),
      },
    });

    return NextResponse.json({
      message: `Employee '${employee.name}' archived successfully. Historical records preserved.`,
      employee: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to process employee deletion" },
      { status: 500 }
    );
  }
}

