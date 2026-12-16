import { and, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { notification } from "@/db/schema";
import { NAME_WIDTH, logoParts } from "@/lib/brand";
import { db } from "@/lib/db";
import { SITE_NAME } from "@/lib/format";
import { getUser, isAdmin } from "@/lib/session";
import { Icon } from "./icons";
import { MobileMenu } from "./mobile-menu";
import { ThemeToggle } from "./theme-toggle";

const navLink =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-muted transition duration-200 ease-soft hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand";

const [, , logoShapes] = logoParts("horizontal");
const onPage = { body: "fill-foreground", dot: "fill-leaf", name: "fill-foreground", hire: "fill-brand", tile: "" };
const onDeep = { body: "fill-deep-fg", dot: "fill-lime", name: "fill-deep-fg", hire: "fill-lime", tile: "" };

/** The logo, in the colours of the current theme. `onDark` is for the footer, which is deep green in both themes. */
export function Logo({ onDark = false }: { onDark?: boolean }) {
  const paint = onDark ? onDeep : onPage;
  return (
    <Link
      href="/"
      aria-label={`${SITE_NAME} home`}
      className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
    >
      {/* Cropped to the drawing: the empty margin in the download files is not needed here. */}
      <svg viewBox={`8 8 ${68 + NAME_WIDTH} 56`} aria-hidden="true" className="h-7 w-auto sm:h-8">
        {logoShapes.map(({ d, role }) => (
          <path key={d} d={d} className={paint[role]} />
        ))}
      </svg>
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
