import { and, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { notification } from "@/db/schema";
import { signOut } from "@/lib/auth-actions";
import { db } from "@/lib/db";
import { SITE_NAME } from "@/lib/format";
import { getUser, isAdmin } from "@/lib/session";
import { Icon } from "./icons";
import { ThemeToggle } from "./theme-toggle";

const navLink =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-2 text-muted transition duration-200 ease-soft hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand sm:px-3";

/** The wordmark. `onDark` is for the footer, where it sits on the deep green surface. */
export function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 rounded-lg font-display text-xl font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
    >
      <span
        aria-hidden="true"
        className={`grid size-8 place-items-center rounded-[10px] text-base font-bold ${onDark ? "bg-lime text-[#0f1a05]" : "bg-deep text-lime"}`}
      >
        w
      </span>
      <span>
        {SITE_NAME.slice(0, 5)}
        <span className={onDark ? "text-lime" : "text-brand"}>{SITE_NAME.slice(5)}</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    // Sticky from tablet up. On phones the nav wraps to a second row, which would cover too much if it stuck.
    <header className="top-0 z-20 border-b border-border/70 bg-background/85 backdrop-blur-md sm:sticky">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-2 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-auto flex flex-wrap items-center justify-end text-sm font-medium">
          <Link href="/jobs" className={navLink}>
            <span className="max-sm:hidden">Find&nbsp;</span>
            <span className="max-sm:capitalize">jobs</span>
          </Link>
          {/* The session is read per request, so these links stream in after the cached shell. */}
          <Suspense fallback={null}>
            <AccountLinks />
          </Suspense>
          <ThemeToggle />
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
        <Link href="/sign-in" className={navLink}>
          Sign in
        </Link>
        <Link
          href="/employer"
          className="ml-1 inline-flex min-h-10 items-center rounded-full bg-brand px-4 font-semibold text-brand-fg transition duration-200 ease-soft hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Post a job
        </Link>
      </>
    );
  }
  const [unread, admin] = await Promise.all([
    db.$count(notification, and(eq(notification.userId, user.id), isNull(notification.readAt))),
    isAdmin(),
  ]);
  return (
    <>
      <Link href="/candidate" className={navLink}>
        Applications
      </Link>
      <Link href="/employer" className={navLink}>
        Hire
      </Link>
      {admin && (
        <Link href="/admin" className={navLink}>
          Admin
        </Link>
      )}
      <Link
        href="/notifications"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        className={`${navLink} relative`}
      >
        <Icon name="bell" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-0.5 top-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-brand px-1 text-[0.65rem] font-bold text-brand-fg"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
      <form action={signOut}>
        <button type="submit" className={navLink}>
          Sign out
        </button>
      </form>
    </>
  );
}
