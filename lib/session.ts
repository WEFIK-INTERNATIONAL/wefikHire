import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { company, companyMember } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

/** The signed-in user, or null. Deduplicated within one request. */
export const getUser = cache(async () => {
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
