import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireModulePermission } from "@/lib/session";
import { hashPassword } from "better-auth/crypto";

export const dynamic = "force-dynamic";

// GET /api/companies/[id]
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const { id } = await params;

    // Contractors can only fetch their own company
    if (user.role === "CONTRACTOR" && user.companyId !== id) {
      return NextResponse.json({ error: "Access denied. Cross-company access prohibited." }, { status: 403 });
    }

    const company = await db.company.findUnique({
      where: { id },
      include: {
        projects: {
          select: { id: true, code: true, title: true, status: true, contractValue: true, loaNumber: true },
        },
        users: {
          select: { id: true, name: true, email: true, role: true, phone: true, isActive: true },
        },
      },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    return NextResponse.json(company);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch company" }, { status: 500 });
  }
}

// PUT /api/companies/[id] - Edit company details, archive, or restore
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    // Soft-archive action
    if (body.action === "archive") {
      const { user, forbidden } = await requireModulePermission(req, "COMPANIES", "canDelete");
      if (forbidden) return forbidden;

      const existing = await db.company.findUnique({ where: { id } });
      if (!existing) return NextResponse.json({ error: "Company not found" }, { status: 404 });

      const archived = await db.company.update({
        where: { id },
        data: {
          isArchived: true,
          archivedAt: new Date(),
          status: "INACTIVE",
        },
      });

      return NextResponse.json({
        message: `Company '${archived.name}' archived successfully. Historical records preserved.`,
        company: archived,
      });
    }

    // Restore action
    if (body.action === "restore") {
      const { user, forbidden } = await requireModulePermission(req, "COMPANIES", "canEdit");
      if (forbidden) return forbidden;

      const target = await db.company.findUnique({ where: { id } });
      if (!target) return NextResponse.json({ error: "Company not found" }, { status: 404 });

      // Unique constraint check: ensure no active company shares the same code
      const conflict = await db.company.findFirst({
        where: {
          code: target.code,
          isArchived: false,
          id: { not: id },
        },
      });

      if (conflict) {
        return NextResponse.json(
          {
            error: `Cannot restore company. An active firm ('${conflict.name}') already uses code '${target.code}'. Resolve conflict before restoring.`,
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
        message: `Company '${restored.name}' restored to active status successfully.`,
        company: restored,
      });
    }

    // Standard edit
    const { user, forbidden } = await requireModulePermission(req, "COMPANIES", "canEdit");
    if (forbidden) return forbidden;

    const { name, regNumber, email, phone, address, status, code, repName, repEmail, repPhone, password } = body;

    const company = await db.company.update({
      where: { id },
      data: {
        ...(name && { name: name.trim() }),
        ...(code && { code: code.trim().toUpperCase() }),
        ...(regNumber !== undefined && { regNumber: regNumber?.trim() || null }),
        ...(email !== undefined && { email: email?.trim() || null }),
        ...(phone !== undefined && { phone: phone?.trim() || null }),
        ...(address !== undefined && { address: address?.trim() || null }),
        ...(status && { status }),
      },
    });

    // Synchronize linked primary authorized representative
    if (repName || repEmail || repPhone || password) {
      const existingRep = await db.user.findFirst({
        where: { companyId: id },
        orderBy: { createdAt: "asc" },
      });

      if (existingRep) {
        await db.user.update({
          where: { id: existingRep.id },
          data: {
            ...(repName && { name: repName.trim() }),
            ...(repEmail && { email: repEmail.trim().toLowerCase() }),
            ...(repPhone !== undefined && { phone: repPhone?.trim() || null }),
            ...(status && { isActive: status === "ACTIVE" }),
          },
        });

        if (password && typeof password === "string" && password.trim().length >= 6) {
          const hashedPassword = await hashPassword(password.trim());
          const existingAccount = await db.account.findFirst({
            where: { userId: existingRep.id, providerId: "credential" },
          });
          if (existingAccount) {
            await db.account.update({
              where: { id: existingAccount.id },
              data: { password: hashedPassword },
            });
          } else {
            await db.account.create({
              data: {
                userId: existingRep.id,
                accountId: existingRep.email,
                providerId: "credential",
                password: hashedPassword,
              },
            });
          }
        }
      } else if (repEmail && repName) {
        // Create primary rep account if none existed yet
        const newUser = await db.user.create({
          data: {
            name: repName.trim(),
            email: repEmail.trim().toLowerCase(),
            phone: repPhone?.trim() || null,
            companyId: id,
            role: "CONTRACTOR",
            userType: "EXTERNAL_CONTRACTOR",
            designation: "Authorized Representative",
            department: "Contractor Delegation",
            isActive: status !== "INACTIVE",
          },
        });

        if (password && typeof password === "string" && password.trim().length >= 6) {
          const hashedPassword = await hashPassword(password.trim());
          await db.account.create({
            data: {
              userId: newUser.id,
              accountId: newUser.email,
              providerId: "credential",
              password: hashedPassword,
            },
          });
        }
      }
    }

    return NextResponse.json(company);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update company" }, { status: 500 });
  }
}

// DELETE /api/companies/[id] - Soft-archive (default) or Restricted Permanent Delete (?hard=true)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const isHardDelete = searchParams.get("hard") === "true";

    const company = await db.company.findUnique({
      where: { id },
      include: {
        _count: {
          select: { projects: true, users: true },
        },
      },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const isCascade = searchParams.get("cascade") === "true";

    if (isHardDelete) {
      // Permanent deletion requires ADMIN role
      const user = await getSessionUser(req);
      if (!user || user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Permanent deletion requires Administrator authorization." },
          { status: 403 }
        );
      }

      const hasDependencies = company._count.projects > 0 || company._count.users > 0;
      if (hasDependencies && !isCascade) {
        return NextResponse.json(
          {
            error: `Cannot permanently delete company '${company.name}'. It is linked to ${company._count.projects} project(s) and ${company._count.users} user account(s). Pass cascade=true to force purge linked credentials.`,
            projectsCount: company._count.projects,
            usersCount: company._count.users,
            canCascade: true,
          },
          { status: 400 }
        );
      }

      // Find all linked users for this company
      const linkedUsers = await db.user.findMany({
        where: { companyId: id },
        select: { id: true },
      });
      const userIds = linkedUsers.map((u) => u.id);

      if (userIds.length > 0) {
        await db.document.updateMany({
          where: { uploadedById: { in: userIds } },
          data: { uploadedById: user.id },
        });
        await db.document.updateMany({
          where: { approvedById: { in: userIds } },
          data: { approvedById: null },
        });
        await db.communication.updateMany({
          where: { senderId: { in: userIds } },
          data: { senderId: user.id },
        });
        await db.chatMessage.deleteMany({
          where: { senderId: { in: userIds } },
        });
        await db.projectUser.deleteMany({
          where: { userId: { in: userIds } },
        });
        await db.notification.deleteMany({
          where: { userId: { in: userIds } },
        });
        await db.session.deleteMany({
          where: { userId: { in: userIds } },
        });
        await db.account.deleteMany({
          where: { userId: { in: userIds } },
        });
        await db.user.deleteMany({
          where: { id: { in: userIds } },
        });
      }

      // Detach company from projects
      await db.projectCompany.deleteMany({ where: { companyId: id } });
      await db.project.updateMany({
        where: { companyId: id },
        data: { companyId: null, contractorName: "[De-registered Contractor]" },
      });

      await db.company.delete({ where: { id } });
      return NextResponse.json({
        message: `Company '${company.name}' has been permanently deleted from the system.`,
      });
    }

    // Default operation: Soft Archive
    const { user, forbidden } = await requireModulePermission(req, "COMPANIES", "canDelete");
    if (forbidden) return forbidden;

    const archived = await db.company.update({
      where: { id },
      data: {
        isArchived: true,
        archivedAt: new Date(),
        status: "INACTIVE",
      },
    });

    return NextResponse.json({
      message: `Company '${company.name}' moved to Archive Vault. All projects and contracts preserved.`,
      company: archived,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to process company deletion" }, { status: 500 });
  }
}
