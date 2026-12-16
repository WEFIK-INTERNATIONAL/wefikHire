import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { ResetPasswordForm } from "@/components/password-forms";
import { card, link } from "@/components/styles";
import { firstParam } from "@/lib/format";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function ResetPasswordPage(props: PageProps<"/reset-password">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/reset-password">) {
  // The emailed link lands here with ?token=..., or with ?error=... when the link is old or already used.
  const token = firstParam((await searchParams).token);

  return (
    <div className={`${card} mx-auto max-w-md p-5 sm:p-8`}>
      <h1 className="mb-6 text-2xl font-semibold">Choose a new password</h1>
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p className="text-muted">
          This reset link no longer works. Links expire after an hour and work once.{" "}
          <Link href="/forgot-password" className={link}>
            Ask for a new link
          </Link>
        </p>
      )}
    </div>
  );
}
