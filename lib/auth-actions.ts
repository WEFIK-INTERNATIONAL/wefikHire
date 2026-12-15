"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

// Sign-in and sign-up go through /api/auth from the browser (see components/auth-form.tsx)
// so they pass Better Auth's rate limiter. Sign-out needs no such protection.
export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
