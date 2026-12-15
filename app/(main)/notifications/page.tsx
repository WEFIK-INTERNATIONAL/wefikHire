import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { buttonQuiet, card, cardHover } from "@/components/styles";
import { EmptyState, PageHeading } from "@/components/ui";
import { notification } from "@/db/schema";
import { markNotificationsRead } from "@/lib/candidate-actions";
import { db } from "@/lib/db";
import { formatDate, safeNext } from "@/lib/format";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

// Session and data are read inside this boundary, so navigating here paints at once.
export default function NotificationsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser("/notifications");
  const items = await db
    .select()
    .from(notification)
    .where(eq(notification.userId, user.id))
    .orderBy(desc(notification.createdAt))
    .limit(50);
  const hasUnread = items.some((item) => !item.readAt);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title="Notifications">
        {hasUnread && (
          <form action={markNotificationsRead}>
            <button type="submit" className={buttonQuiet}>
              Mark all as read
            </button>
          </form>
        )}
      </PageHeading>

      {items.length === 0 ? (
        <EmptyState>Nothing yet. Updates about your applications and jobs will appear here.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className={`${card} ${cardHover} relative p-4 ${item.readAt ? "" : "border-brand/40"}`}>
              <p className="flex items-start gap-2.5 font-medium">
                {!item.readAt && (
                  <span className="mt-2 size-2 shrink-0 rounded-full bg-brand">
                    <span className="sr-only">Unread:</span>
                  </span>
                )}
                {/* Links were written by the server, but are still limited to same-site paths. */}
                <Link href={safeNext(item.href)} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
                  {item.title}
                </Link>
              </p>
              {item.body && <p className="mt-1 text-sm text-muted">{item.body}</p>}
              <p className="mt-2 text-xs text-muted">{formatDate(item.createdAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
