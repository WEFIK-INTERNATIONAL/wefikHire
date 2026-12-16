import { and, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { notification } from "@/db/schema";
import { db } from "@/lib/db";
import { SITE_NAME } from "@/lib/format";
import { getUser, isAdmin } from "@/lib/session";
import { Icon } from "./icons";
import { MobileMenu } from "./mobile-menu";
import { ThemeToggle } from "./theme-toggle";

const navLink =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-muted transition duration-200 ease-soft hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand";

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
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="relative mx-auto flex min-h-16 max-w-6xl items-center gap-x-1 px-4 sm:px-6">
        <Logo />
        <MobileMenu>
          <Link href="/jobs" className={navLink}>
            Find jobs
          </Link>
          <Link href="/companies" className={navLink}>
            Companies
          </Link>
          {/* The session is read per request, so these links stream in after the cached shell. */}
          <Suspense fallback={null}>
            <AccountLinks />
          </Suspense>
        </MobileMenu>
        <div className="flex items-center max-md:ml-auto">
          <Suspense fallback={null}>
            <Bell />
          </Suspense>
          <ThemeToggle />
        </div>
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
          className="inline-flex min-h-10 items-center justify-center rounded-full bg-brand px-4 font-semibold text-brand-fg transition duration-200 ease-soft hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand max-md:mt-2 max-md:min-h-12 md:ml-1"
        >
          Post a job
        </Link>
      </>
    );
  }
  return (
    <>
      <Link href="/candidate" className={navLink}>
        My job search
      </Link>
      <Link href="/employer" className={navLink}>
        Hire
      </Link>
      {(await isAdmin()) && (
        <Link href="/admin" className={navLink}>
          Admin
        </Link>
      )}
      <Link href="/account" className={navLink}>
        Account
      </Link>
    </>
  );
}

/** Outside the menu, so new messages are visible on phones without opening it. */
async function Bell() {
  const user = await getUser();
  if (!user) return null;
  const unread = await db.$count(notification, and(eq(notification.userId, user.id), isNull(notification.readAt)));
  return (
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
  );
}
