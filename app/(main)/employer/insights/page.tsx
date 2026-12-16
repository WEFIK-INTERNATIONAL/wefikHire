import { count, desc, eq, min, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { card, link } from "@/components/styles";
import { Badge, EmptyState, PageHeading } from "@/components/ui";
import { application, job } from "@/db/schema";
import { db } from "@/lib/db";
import { isLive } from "@/lib/jobs";
import { requireWorkspace } from "@/lib/session";
import { STAGE, keys } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Hiring insights", robots: { index: false } };

// Session and data are read inside this boundary, so navigating here paints at once.
export default function InsightsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

/** "3 hours", "2 days": how long a job waited for its first applicant. */
function waited(from: Date | null, to: Date | null) {
  if (!from || !to) return "–";
  const hours = Math.max(0, to.getTime() - from.getTime()) / 3_600_000;
  if (hours < 1) return "Under an hour";
  if (hours < 48) return `${Math.round(hours)} ${Math.round(hours) === 1 ? "hour" : "hours"}`;
  return `${Math.round(hours / 24)} days`;
}

async function Content() {
  const { company } = await requireWorkspace();

  const [byStage, jobs] = await Promise.all([
    db
      .select({ stage: application.stage, total: count() })
      .from(application)
      .where(eq(application.companyId, company.id))
      .groupBy(application.stage),
    db
      .select({
        id: job.id,
        title: job.title,
        publishedAt: job.publishedAt,
        isLive,
        applicants: count(application.id),
        firstApplicantAt: min(application.createdAt),
        hired: sql<number>`(count(*) filter (where ${application.stage} = 'hired'))::int`,
      })
      .from(job)
      .leftJoin(application, eq(application.jobId, job.id))
      .where(eq(job.companyId, company.id))
      .groupBy(job.id)
      .orderBy(desc(job.createdAt)),
  ]);

  const stageTotal = (stage: string) => byStage.find((row) => row.stage === stage)?.total ?? 0;
  const applications = byStage.reduce((sum, row) => sum + row.total, 0);
  const busiest = Math.max(1, ...byStage.map((row) => row.total));
  const totals = [
    { label: "Open jobs", value: jobs.filter((posting) => posting.isLive).length },
    { label: "Applications", value: applications },
    { label: "In interviews", value: stageTotal("interview_scheduled") + stageTotal("interview_done") },
    { label: "Hired", value: stageTotal("hired") },
  ];

  return (
    <>
      <PageHeading title="Hiring insights">
        <Link href="/employer" className={link}>
          Back to jobs
        </Link>
      </PageHeading>

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {totals.map((total) => (
          <div key={total.label} className={`${card} p-5`}>
            <dt className="text-sm text-muted">{total.label}</dt>
            <dd className="mt-1 font-display text-4xl font-semibold tracking-tight tabular-nums">{total.value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-12">
        <h2 className="mb-5 text-2xl font-semibold">Where applicants are now</h2>
        {applications === 0 ? (
          <EmptyState>No applications yet. The stages will fill in as people apply.</EmptyState>
        ) : (
          <ul className={`${card} space-y-3 p-5 sm:p-6`}>
            {keys(STAGE).map((stage) => (
              <li key={stage} className="grid grid-cols-[10rem_1fr_2.5rem] items-center gap-3 text-sm">
                <span>{STAGE[stage]}</span>
                {/* The bar repeats the number beside it, so it is hidden from screen readers. */}
                <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-subtle">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${(stageTotal(stage) / busiest) * 100}%` }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{stageTotal(stage)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <h2 className="mb-5 text-2xl font-semibold">By job</h2>
        {jobs.length === 0 ? (
          <EmptyState>Post a job to see how it performs.</EmptyState>
        ) : (
          <div className={`${card} overflow-x-auto`}>
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-border text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Job</th>
                  <th scope="col" className="px-5 py-3 font-medium">Applicants</th>
                  <th scope="col" className="px-5 py-3 font-medium">Hired</th>
                  <th scope="col" className="px-5 py-3 font-medium">First applicant after</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {jobs.map((posting) => (
                  <tr key={posting.id}>
                    <th scope="row" className="px-5 py-3 font-medium">
                      <Link href={`/employer/jobs/${posting.id}`} className={link}>
                        {posting.title}
                      </Link>{" "}
                      {!posting.isLive && <Badge>Not open</Badge>}
                    </th>
                    <td className="px-5 py-3 tabular-nums">{posting.applicants}</td>
                    <td className="px-5 py-3 tabular-nums">{posting.hired}</td>
                    <td className="px-5 py-3">{waited(posting.publishedAt, posting.firstApplicantAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
