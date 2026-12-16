import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { card } from "@/components/styles";
import { EmptyState, PageHeading } from "@/components/ui";
import { auditLog } from "@/db/schema";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Staff activity", robots: { index: false } };

export default function ActivityPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireAdmin();
  const activity = await db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(100);
  return (
    <>
      <PageHeading title="Staff activity" />
      <p className="-mt-3 mb-6 text-muted">The last 100 things staff changed. Entries cannot be edited.</p>
      {activity.length === 0 ? (
        <EmptyState>Nothing recorded yet.</EmptyState>
      ) : (
        <ul className={`${card} divide-y divide-border`}>
          {activity.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm">
              <span>
                <strong>{entry.actorName}</strong> · {entry.action} · {entry.target}
                {entry.detail && <span className="text-muted"> · {entry.detail}</span>}
              </span>
              <span className="text-muted">{formatDateTime(entry.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
