import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { card, link } from "@/components/styles";
import { firstParam, safeNext } from "@/lib/format";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function SignInPage(props: PageProps<"/sign-in">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/sign-in">) {
  const next = safeNext(firstParam((await searchParams).next));
  if (await getUser()) redirect(next);

  return (
    <div className={`${card} mx-auto max-w-md p-5 sm:p-8`}>
      <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
      <AuthForm mode="sign-in" next={next} />
      <p className="mt-4 text-sm">
        <Link href="/forgot-password" className={link}>
          Forgot your password?
        </Link>
      </p>
      <p className="mt-6 text-sm text-muted">
        New here?{" "}
        <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className={link}>
          Create an account
        </Link>
      </p>
    </div>
  );
}
