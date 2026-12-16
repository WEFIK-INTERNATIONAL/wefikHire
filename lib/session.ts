import { eq } from "drizzle-orm";
import { io } from "next/cache";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { company, companyMember, platformAdmin } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { mailConfigured } from "@/lib/mailer";

/** The signed-in user, or null. Deduplicated within one request. */
export const getUser = cache(async () => {
  // Session checks compare expiry times against the clock, so they must run per request,
  // never while a page shell is being prerendered.
  await io();
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return user;
}

/**
 * The company workspace the user hires for, with their role in it.
 * A user belongs to one company for now; agencies with many client companies come later.
 */
export const getWorkspace = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const [row] = await db
    .select({ company, role: companyMember.role })
    .from(companyMember)
    .innerJoin(company, eq(company.id, companyMember.companyId))
    .where(eq(companyMember.userId, user.id))
    .limit(1);
  return row ? { user, ...row } : null;
});

export async function requireWorkspace() {
  await requireUser("/employer");
  const workspace = await getWorkspace();
  if (!workspace) redirect("/employer"); // company onboarding lives there
  return workspace;
}

/**
 * Whether this person still has to confirm their email before hiring actions.
 * Always false while email is switched off, because then nobody can confirm anything.
 */
export const needsEmailVerification = (user: { emailVerified: boolean }) => mailConfigured && !user.emailVerified;

/** Whether the signed-in user is platform staff (a row in platform_admin). */
export const isAdmin = cache(async () => {
  const user = await getUser();
  if (!user) return false;
  const [row] = await db
    .select({ userId: platformAdmin.userId })
    .from(platformAdmin)
    .where(eq(platformAdmin.userId, user.id))
    .limit(1);
  return Boolean(row);
});

export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (!(await isAdmin())) notFound(); // to everyone else the admin area does not exist
  return user;
}
