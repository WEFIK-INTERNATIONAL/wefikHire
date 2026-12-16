import { and, eq, inArray, isNull } from "drizzle-orm";
import { after } from "next/server";
import { companyMember, notification, platformAdmin, user, userSettings } from "@/db/schema";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/format";
import { mailConfigured, sendMail } from "@/lib/mailer";

export type Notice = { title: string; body?: string | null; href: string };

/**
 * Put a message in each user's in-app inbox, and email a copy once the response has been sent.
 *
 * The notification table is the outbox for every channel. Email reads it here; SMS or Telegram
 * delivery would read it the same way, with their own "sent at" column. See docs/ARCHITECTURE.md.
 *
 * A failed notification must never undo the action that caused it, so errors are logged, not thrown.
 */
export async function notify(userIds: string[], notice: Notice) {
  const recipients = [...new Set(userIds)];
  if (recipients.length === 0) return;
  try {
    const created = await db
      .insert(notification)
      .values(recipients.map((userId) => ({ userId, ...notice })))
      .returning({ id: notification.id });
    // Email is slower than the database and can fail, so it never holds up the person's action.
    if (mailConfigured) {
      after(() =>
        emailNotifications(created.map((row) => row.id)).catch((error) =>
          console.error("Could not email notifications", error),
        ),
      );
    }
  } catch (error) {
    console.error("Could not store notification", notice.title, error);
  }
}

/** Email the given notifications to people who have not switched notification emails off. */
async function emailNotifications(ids: string[]) {
  const pending = await db
    .select({
      id: notification.id,
      title: notification.title,
      body: notification.body,
      href: notification.href,
      email: user.email,
      wantsEmail: userSettings.emailNotifications,
    })
    .from(notification)
    .innerJoin(user, eq(user.id, notification.userId))
    .leftJoin(userSettings, eq(userSettings.userId, notification.userId))
    .where(and(inArray(notification.id, ids), isNull(notification.emailedAt)));

  for (const item of pending) {
    if (item.wantsEmail === false) continue; // no settings row means the default: emails on
    try {
      await sendMail({
        to: item.email,
        subject: item.title,
        text: `${item.body ? `${item.body}\n\n` : ""}Open: ${SITE_URL}${item.href}\n\nTo stop these emails, change your settings: ${SITE_URL}/account`,
      });
      await db.update(notification).set({ emailedAt: new Date() }).where(eq(notification.id, item.id));
    } catch (error) {
      console.error("Could not email notification", item.id, error);
    }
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
