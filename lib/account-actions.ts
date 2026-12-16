"use server";

import { and, count, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { company, companyMember, file, user as userTable, userSettings } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { needsEmailVerification, requireUser } from "@/lib/session";
import { deleteFile } from "@/lib/storage";
import type { FormState } from "@/lib/validation";

/** Send the "confirm your email" message again. */
export async function resendVerification() {
  const user = await requireUser("/account");
  if (needsEmailVerification(user)) {
    await auth.api.sendVerificationEmail({ body: { email: user.email, callbackURL: "/account" } });
  }
  redirect("/account?sent=1");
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

  // Stored files are not in the database, so they are removed before the rows that point to them.
  const files = await db.select({ storageKey: file.storageKey }).from(file).where(eq(file.ownerId, user.id));
  const logos = owned.flatMap((item) => item.logoKey ?? []);
  await Promise.all([...files.map((item) => item.storageKey), ...logos].map(deleteFile));

  for (const ownedCompany of owned) {
    await db.delete(company).where(eq(company.id, ownedCompany.companyId));
  }
  // Deleting the user removes their sessions, profiles, applications, reports and notifications with it.
  await db.delete(userTable).where(eq(userTable.id, user.id));

  // The session row is gone; this clears the cookie as well.
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  redirect("/");
}
