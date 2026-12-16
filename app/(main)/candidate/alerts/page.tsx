import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { Icon } from "@/components/icons";
import { button, buttonDanger, card, link } from "@/components/styles";
import { EmptyState, Notice, PageHeading } from "@/components/ui";
import { jobAlert } from "@/db/schema";
import { deleteAlert } from "@/lib/candidate-actions";
import { db } from "@/lib/db";
import { firstParam, formatDate } from "@/lib/format";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Job alerts", robots: { index: false } };

export default function AlertsPage(props: PageProps<"/candidate/alerts">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/candidate/alerts">) {
  const user = await requireUser("/candidate/alerts");
  const query = await searchParams;
  const alerts = await db.select().from(jobAlert).where(eq(jobAlert.userId, user.id)).orderBy(desc(jobAlert.createdAt));

  return (
    <>
      <PageHeading title="Job alerts">
        <Link href="/jobs" className={button}>
          New search
        </Link>
      </PageHeading>
      {firstParam(query.saved) && <Notice>Alert saved. We will tell you when a new job matches.</Notice>}
      {firstParam(query.full) && <Notice>You already have 10 alerts. Remove one to make room.</Notice>}
      <p className="-mt-3 mb-6 max-w-2xl text-muted">
        When an employer posts a job that matches, you hear about it under the bell and by email. You can stop the
        emails on your{" "}
        <Link href="/account" className={link}>
          account page
        </Link>
        .
      </p>
      {alerts.length === 0 ? (
        <EmptyState>No alerts yet. Search for jobs, then press “Alert me about new ones”.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => (
            <li key={alert.id} className={`${card} flex flex-wrap items-center gap-4 p-4`}>
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <Icon name="bell" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-sans text-base font-semibold tracking-normal">
                  <Link
                    href={`/jobs?${new URLSearchParams(Object.entries(alert.filters).map(([name, value]) => [name, String(value)]))}`}
                    className={link}
                  >
                    {alert.label}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-muted">Since {formatDate(alert.createdAt)}</p>
              </div>
              <form action={deleteAlert.bind(null, alert.id)}>
                <button type="submit" className={buttonDanger}>
                  Remove<span className="sr-only"> alert: {alert.label}</span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
