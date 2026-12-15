import { eq } from "drizzle-orm";
import { companyMember, notification, platformAdmin } from "@/db/schema";
import { db } from "@/lib/db";

export type Notice = { title: string; body?: string | null; href: string };

/**
 * Put a message in each user's in-app inbox.
 *
 * The notification table is also the outbox for other channels: when email, SMS or Telegram
 * delivery is added, a worker reads new rows from here and sends them. See docs/ARCHITECTURE.md.
 *
 * A failed notification must never undo the action that caused it, so errors are logged, not thrown.
 */
export async function notify(userIds: string[], notice: Notice) {
  const recipients = [...new Set(userIds)];
  if (recipients.length === 0) return;
  try {
    await db.insert(notification).values(recipients.map((userId) => ({ userId, ...notice })));
  } catch (error) {
    console.error("Could not store notification", notice.title, error);
  }
}

/** Notify everyone on a company's hiring team, optionally leaving out the person who acted. */
export async function notifyCompany(companyId: string, notice: Notice, exceptUserId?: string) {
  const members = await db
    .select({ userId: companyMember.userId })
    .from(companyMember)
    .where(eq(companyMember.companyId, companyId));
  await notify(
    members.map((member) => member.userId).filter((id) => id !== exceptUserId),
    notice,
  );
}

export async function notifyAdmins(notice: Notice) {
  const admins = await db.select({ userId: platformAdmin.userId }).from(platformAdmin);
  await notify(
    admins.map((admin) => admin.userId),
    notice,
  );
}
