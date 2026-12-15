import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/lib/auth-actions";
import { SITE_NAME } from "@/lib/format";
import { getUser } from "@/lib/session";

const navLink =
  "inline-flex min-h-11 items-center rounded-lg px-2.5 hover:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-brand sm:px-3";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex min-h-14 max-w-5xl flex-wrap items-center gap-x-2 px-4">
        <Link href="/" className="rounded-sm text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-brand">
          {SITE_NAME.slice(0, 5)}
          <span className="text-brand">{SITE_NAME.slice(5)}</span>
        </Link>
        <nav aria-label="Main" className="ml-auto flex items-center text-sm font-medium">
          <Link href="/jobs" className={navLink}>
            Jobs
          </Link>
          {/* The session is read per request, so these links stream in after the cached shell. */}
          <Suspense fallback={null}>
            <AccountLinks />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

async function AccountLinks() {
  const user = await getUser();
  if (!user) {
    return (
      <>
        <Link href="/employer" className={navLink}>
          Post a job
        </Link>
        <Link href="/sign-in" className={navLink}>
          Sign in
        </Link>
      </>
    );
  }
  return (
    <>
      <Link href="/candidate" className={navLink}>
        Applications
      </Link>
      <Link href="/employer" className={navLink}>
        Hire
      </Link>
      <form action={signOut}>
        <button type="submit" className={navLink}>
          Sign out
        </button>
      </form>
    </>
  );
}
