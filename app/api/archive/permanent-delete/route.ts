import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { can } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/**
 * POST /api/archive/permanent-delete
 * Strictly controlled permanent expungement with safeguards against destroying historical audit trails.
 * Only ADMIN is authorized.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    if (!can(user.role, "permanentDelete")) {
      return NextResponse.json(
        { error: "Forbidden: Permanent deletion requires Administrator authorization." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { entityType, id, confirmationIdentifier, cascade } = body;

    if (!entityType || !id) {
      return NextResponse.json(
        { error: "Entity type and ID are required." },
        { status: 400 }
      );
    }

    switch (entityType) {
      case "PROJECT": {
        const project = await db.project.findUnique({
          where: { id },
          include: {
            payments: { where: { status: "RELEASED" } },
            _count: { select: { documents: true, payments: true } },
          },
        });

        if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
        if (!project.isArchived) {
          return NextResponse.json(
            { error: "Cannot permanently delete an active project. Archive it first." },
            { status: 400 }
          );
        }

        // Confirmation matching check
        if (confirmationIdentifier?.trim().toUpperCase() !== project.code.toUpperCase()) {
          return NextResponse.json(
            { error: `Confirmation mismatch. You must enter the exact project code '${project.code}' to permanently delete it.` },
            { status: 400 }
          );
        }

        // Financial audit safeguard
        if (project.payments.length > 0) {
          return NextResponse.json(
            {
              error: `Action blocked by audit safeguard: Project '${project.title}' contains ${project.payments.length} disbursed payment voucher(s). Government CAG audit rules forbid expunging financially active works.`,
            },
            { status: 400 }
          );
        }

        const phases = await db.phase.findMany({ where: { projectId: id }, select: { id: true } });
        const phaseIds = phases.map((p) => p.id);

        await db.$transaction([
          db.pertNode.deleteMany({ where: { projectId: id } }),
          db.notification.deleteMany({ where: { projectId: id } }),
          db.projectCompany.deleteMany({ where: { projectId: id } }),
          db.projectUser.deleteMany({ where: { projectId: id } }),
          db.bankGuarantee.deleteMany({ where: { projectId: id } }),
          db.payment.deleteMany({ where: { projectId: id } }),
          db.document.deleteMany({ where: { projectId: id } }),
          db.communication.deleteMany({ where: { projectId: id } }),
          db.chatMessage.deleteMany({ where: { projectId: id } }),
          db.delayAnalytics.deleteMany({
            where: {
              OR: [
                { projectId: id },
                { phaseId: { in: phaseIds } },
                { milestone: { phaseId: { in: phaseIds } } },
              ],
            },
          }),
          db.milestone.deleteMany({ where: { phaseId: { in: phaseIds } } }),
          db.phase.deleteMany({ where: { projectId: id } }),
          db.project.delete({ where: { id } }),
        ]);

        return NextResponse.json({
          message: `Project '${project.title}' (${project.code}) has been permanently deleted from the database.`,
        });
      }

      case "EMPLOYEE": {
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

        if (!employee) return NextResponse.json({ error: "Employee not found" }, { status: 404 });
        if (!employee.isArchived) {
          return NextResponse.json(
            { error: "Cannot permanently delete an active employee. Move to archive first." },
            { status: 400 }
          );
        }

        const requiredConfirm = (employee.employeeId || employee.email).trim().toLowerCase();
        if (confirmationIdentifier?.trim().toLowerCase() !== requiredConfirm) {
          return NextResponse.json(
            { error: `Confirmation mismatch. You must enter '${requiredConfirm}' to permanently delete this employee.` },
            { status: 400 }
          );
        }

        const totalDocs = employee._count.documents + employee._count.approvedDocs;
        const totalProjects = employee._count.projectsAssigned;
        const totalComms = employee._count.sentMessages;

        if (totalDocs > 0 || totalProjects > 0 || totalComms > 0) {
          if (!cascade) {
            return NextResponse.json(
              {
                error: `Action blocked: Officer has recorded ${totalDocs} document(s), ${totalProjects} project assignment(s), and ${totalComms} notice(s). Public records retention mandates soft-archival. Check 'Cascade Purge' to force delete.`,
              },
              { status: 400 }
            );
          }

          // Cascade purge dependencies
          await db.projectUser.deleteMany({ where: { userId: id } });
          await db.document.updateMany({ where: { uploadedById: id }, data: { uploadedById: user.id } });
          await db.document.updateMany({ where: { approvedById: id }, data: { approvedById: null } });
          await db.communication.updateMany({ where: { senderId: id }, data: { senderId: user.id } });
          await db.chatMessage.deleteMany({ where: { senderId: id } });
        }

        await db.$transaction([
          db.notification.deleteMany({ where: { userId: id } }),
          db.session.deleteMany({ where: { userId: id } }),
          db.account.deleteMany({ where: { userId: id } }),
          db.user.delete({ where: { id } }),
        ]);

        return NextResponse.json({
          message: `Employee record '${employee.name}' permanently deleted.`,
        });
      }

      case "COMPANY": {
        const company = await db.company.findUnique({
          where: { id },
          include: {
            _count: {
              select: { projects: true, users: true },
            },
          },
        });

        if (!company) return NextResponse.json({ error: "Company not found" }, { status: 404 });
        if (!company.isArchived) {
          return NextResponse.json(
            { error: "Cannot permanently delete an active company. Archive it first." },
            { status: 400 }
          );
        }

        if (confirmationIdentifier?.trim().toUpperCase() !== company.code.toUpperCase()) {
          return NextResponse.json(
            { error: `Confirmation mismatch. You must enter company code '${company.code}' to confirm permanent deletion.` },
            { status: 400 }
          );
        }

        const hasDependencies = company._count.projects > 0 || company._count.users > 0;
        if (hasDependencies && !cascade) {
          return NextResponse.json(
            {
              error: `Action blocked: Contractor firm is linked to ${company._count.projects} project(s) and ${company._count.users} user(s). Check 'Cascade Purge' to force delete this firm and its linked credentials.`,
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
          // Reassign documents authored by linked contractor accounts to avoid FK constraints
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

        // Detach projects referencing this company
        await db.projectCompany.deleteMany({ where: { companyId: id } });
        await db.project.updateMany({
          where: { companyId: id },
          data: { companyId: null, contractorName: "[De-registered Contractor]" },
        });

        // Finally delete the company
        await db.company.delete({ where: { id } });

        return NextResponse.json({
          message: `Company '${company.name}' (${company.code}) and all associated dependencies permanently deleted.`,
        });
      }

      case "USER": {
        const targetUser = await db.user.findUnique({
          where: { id },
          include: {
            _count: {
              select: { documents: true, projectsAssigned: true, sentMessages: true },
            },
          },
        });

        if (!targetUser) return NextResponse.json({ error: "User not found" }, { status: 404 });
        if (!targetUser.isArchived) {
          return NextResponse.json(
            { error: "Cannot permanently delete an active user. Archive first." },
            { status: 400 }
          );
        }

        if (confirmationIdentifier?.trim().toLowerCase() !== targetUser.email.toLowerCase()) {
          return NextResponse.json(
            { error: `Confirmation mismatch. You must enter user email '${targetUser.email}' to confirm.` },
            { status: 400 }
          );
        }

        if (targetUser._count.documents > 0 || targetUser._count.projectsAssigned > 0) {
          if (!cascade) {
            return NextResponse.json(
              {
                error: `Action blocked: Account has ${targetUser._count.documents} uploaded document(s) on file. Check 'Cascade Purge' to force delete.`,
              },
              { status: 400 }
            );
          }

          await db.document.updateMany({
            where: { uploadedById: id },
            data: { uploadedById: user.id },
          });
          await db.document.updateMany({
            where: { approvedById: id },
            data: { approvedById: null },
          });
          await db.communication.updateMany({
            where: { senderId: id },
            data: { senderId: user.id },
          });
          await db.chatMessage.deleteMany({
            where: { senderId: id },
          });
          await db.projectUser.deleteMany({
            where: { userId: id },
          });
        }

        await db.$transaction([
          db.notification.deleteMany({ where: { userId: id } }),
          db.session.deleteMany({ where: { userId: id } }),
          db.account.deleteMany({ where: { userId: id } }),
          db.user.delete({ where: { id } }),
        ]);

        return NextResponse.json({
          message: `User account '${targetUser.name}' permanently deleted.`,
        });
      }

      case "WORK": {
        const work = await db.work.findUnique({
          where: { id },
          include: {
            projects: { select: { id: true } },
            _count: { select: { projects: true, tenderLinks: true, assignments: true } },
          },
        });

        if (!work) return NextResponse.json({ error: "Work record not found" }, { status: 404 });
        if (!work.isArchived) {
          return NextResponse.json(
            { error: "Cannot permanently delete an active Work. Archive it first." },
            { status: 400 }
          );
        }

        if (confirmationIdentifier?.trim().toUpperCase() !== work.workReference.toUpperCase()) {
          return NextResponse.json(
            { error: `Confirmation mismatch. You must enter the exact Work reference '${work.workReference}' to permanently delete it.` },
            { status: 400 }
          );
        }

        if (work._count.projects > 0 || work._count.tenderLinks > 0) {
          return NextResponse.json(
            {
              error: `Action blocked by audit safeguard: Work '${work.title}' is linked to ${work._count.projects} contract package(s) and ${work._count.tenderLinks} tender(s). Government public procurement and contractual records cannot be expunged.`,
            },
            { status: 400 }
          );
        }

        await db.$transaction([
          db.workAuditEvent.deleteMany({ where: { workId: id } }),
          db.workLocation.deleteMany({ where: { workId: id } }),
          db.workAssignment.deleteMany({ where: { workId: id } }),
          db.work.delete({ where: { id } }),
        ]);

        return NextResponse.json({
          message: `Work '${work.title}' (${work.workReference}) permanently deleted from system.`,
        });
      }

      default:
        return NextResponse.json(
          { error: `Unsupported entity type '${entityType}'` },
          { status: 400 }
        );
    }
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to permanently delete record" },
      { status: 500 }
    );
  }
}
