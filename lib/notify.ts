import { db } from "@/lib/db";

/**
 * Notify all active users who have one of the specified roles.
 * Skips the acting user (excludeUserId) so they don't get self-notifications.
 */
export async function notifyByRoles(
  roles: string[],
  payload: { title: string; message: string; projectId?: string },
  excludeUserId?: string
): Promise<void> {
  try {
    const whereClause: any = {
      role: { in: roles },
      isActive: true,
      isArchived: false,
    };
    if (excludeUserId) whereClause.id = { not: excludeUserId };

    const users = await db.user.findMany({
      where: whereClause,
      select: { id: true },
    });

    if (users.length === 0) return;

    await db.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        projectId: payload.projectId ?? null,
        title: payload.title,
        message: payload.message,
      })),
      skipDuplicates: true,
    });
  } catch (err) {
    // Notifications are non-critical — never crash the main request
    console.error("[notify] notifyByRoles error:", err);
  }
}

/**
 * Notify a single specific user by their user ID.
 * Used when you already know exactly who to notify (e.g. document uploader).
 */
export async function notifyUser(
  userId: string,
  payload: { title: string; message: string; projectId?: string }
): Promise<void> {
  try {
    await db.notification.create({
      data: {
        userId,
        projectId: payload.projectId ?? null,
        title: payload.title,
        message: payload.message,
      },
    });
  } catch (err) {
    console.error("[notify] notifyUser error:", err);
  }
}

/** All system roles — for convenience when broadcasting to everyone */
export const ALL_ROLES = [
  "ADMIN",
  "NODAL_OFFICER",
  "CONTRACTOR",
  "SITE_ENGINEER",
  "FINANCE_OFFICER",
  "MANAGEMENT",
] as const;
