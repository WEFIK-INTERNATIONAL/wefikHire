import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { card, link } from "@/components/styles";
import { firstParam, safeNext } from "@/lib/format";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function SignUpPage(props: PageProps<"/sign-up">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/sign-up">) {
  // New job seekers land on their profile page; employer links pass next=/employer.
  const next = safeNext(firstParam((await searchParams).next), "/candidate");
  if (await getUser()) redirect(next);

  return (
    <div className={`${card} mx-auto max-w-md p-5 sm:p-8`}>
      <h1 className="text-2xl font-bold tracking-tight">Create an account</h1>
      <p className="mb-6 mt-2 text-muted">One account works for finding jobs and for hiring.</p>
      <AuthForm mode="sign-up" next={next} />
      <p className="mt-6 text-sm text-muted">
        Already have an account?{" "}
        <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className={link}>
          Sign in
        </Link>
      </p>
    </div>
  );
}
