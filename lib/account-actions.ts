"use server";

import { and, count, eq, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { company, companyMember, file, supportRequest, user as userTable, userSettings } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifyAdmins } from "@/lib/notifications";
import { needsEmailVerification, requireUser } from "@/lib/session";
import { deleteFile } from "@/lib/storage";
import { type FormState, parseForm, supportInput } from "@/lib/validation";

/** Send the "confirm your email" message again. */
export async function resendVerification() {
  const user = await requireUser("/account");
  if (needsEmailVerification(user)) {
    await auth.api.sendVerificationEmail({ body: { email: user.email, callbackURL: "/account" } });
  }
  redirect("/account?sent=1");
}

const MAX_OPEN_REQUESTS = 5;

/** A message from the Contact page. Staff see it in /admin and answer by email. */
export async function sendSupportRequest(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/contact");
  const parsed = parseForm(supportInput, formData);
  if (!parsed.ok) return { error: parsed.error };
  const open = await db.$count(supportRequest, and(eq(supportRequest.userId, user.id), isNull(supportRequest.resolvedAt)));
  if (open >= MAX_OPEN_REQUESTS) return { error: "We still have your earlier messages. Please wait for our reply first." };

  await db.insert(supportRequest).values({ ...parsed.data, userId: user.id });
  await notifyAdmins({ title: `Message from ${user.name}: ${parsed.data.subject}`, href: "/admin" });
  redirect("/contact?sent=1");
}

export async function setEmailNotifications(formData: FormData) {
  const user = await requireUser("/account");
  const emailNotifications = formData.get("emailNotifications") === "on";
  await db
    .insert(userSettings)
    .values({ userId: user.id, emailNotifications })
    .onConflictDoUpdate({ target: userSettings.userId, set: { emailNotifications } });
  redirect("/account?saved=1");
}

/**
 * Delete the account and everything that belongs to it. Cannot be undone.
 * A company the person owns alone is deleted with them. If the company has other people,
 * the owner must remove them first, so nobody loses their workspace by surprise.
 */
export async function deleteAccount(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/account");
  if (formData.get("confirm") !== "DELETE") return { error: "Type DELETE in capital letters to confirm." };

  const owned = await db
    .select({ companyId: companyMember.companyId, name: company.name, logoKey: company.logoKey })
    .from(companyMember)
    .innerJoin(company, eq(company.id, companyMember.companyId))
    .where(and(eq(companyMember.userId, user.id), eq(companyMember.role, "owner")));

  for (const ownedCompany of owned) {
    const [{ members }] = await db
      .select({ members: count() })
      .from(companyMember)
      .where(eq(companyMember.companyId, ownedCompany.companyId));
    if (members > 1) {
      return {
        error: `You own ${ownedCompany.name}, which has other team members. Remove them on the Team page first.`,
      };
    }
  }

  // Stored files are not in the database, so their names are read before the rows that hold them go.
  const files = await db.select({ storageKey: file.storageKey }).from(file).where(eq(file.ownerId, user.id));
  const logos = owned.flatMap((item) => item.logoKey ?? []);

  // All or nothing, and the files last: if the database refuses, the account is still whole.
  await db.transaction(async (tx) => {
    for (const ownedCompany of owned) {
      await tx.delete(company).where(eq(company.id, ownedCompany.companyId));
    }
    // Deleting the user removes their sessions, profiles, applications, reports and notifications with it.
    await tx.delete(userTable).where(eq(userTable.id, user.id));
  });
  const keys = [...files.map((item) => item.storageKey), ...logos];
  for (const result of await Promise.allSettled(keys.map(deleteFile))) {
    if (result.status === "rejected") console.error("Could not delete a stored file", result.reason);
  }

  // The session row is gone; this clears the cookie as well.
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  redirect("/");
}
