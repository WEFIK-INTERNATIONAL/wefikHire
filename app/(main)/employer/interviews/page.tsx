import { and, asc, eq, gt, ne, notInArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { buttonDanger, card, link } from "@/components/styles";
import { Badge, EmptyState, PageHeading } from "@/components/ui";
import { application, interview, job } from "@/db/schema";
import { db } from "@/lib/db";
import { cancelInterview } from "@/lib/employer-actions";
import { formatDateTime, isHttpUrl } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";
import { CLOSED_STAGES, INTERVIEW_MODE, INTERVIEW_STATUS, WRITE_ROLES } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Interviews", robots: { index: false } };

export default function InterviewsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { company, role } = await requireWorkspace();
  const upcoming = await db
    .select({ interview, snapshot: application.snapshot, jobId: job.id, jobTitle: job.title })
    .from(interview)
    .innerJoin(application, eq(application.id, interview.applicationId))
    .innerJoin(job, eq(job.id, application.jobId))
    .where(
      and(
        eq(interview.companyId, company.id),
        ne(interview.status, "cancelled"),
        notInArray(application.stage, [...CLOSED_STAGES]),
        gt(interview.startsAt, sql`now() - interval '3 hours'`),
      ),
    )
    .orderBy(asc(interview.startsAt));

  return (
    <>
      <PageHeading title="Interviews" />
      {upcoming.length === 0 ? (
        <EmptyState>No interviews coming up. Open a job, choose an applicant and press “Schedule an interview”.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {upcoming.map(({ interview: item, snapshot, jobId, jobTitle }) => (
            <li key={item.id} className={`${card} flex flex-wrap items-center justify-between gap-4 p-5`}>
              <div className="min-w-0">
                <p className="font-semibold">{formatDateTime(item.startsAt)}</p>
                <p className="mt-1">
                  {snapshot.name} ·{" "}
                  <Link href={`/employer/jobs/${jobId}`} className={link}>
                    {jobTitle}
                  </Link>
                </p>
                <p className="mt-1 text-sm text-muted">
                  {item.minutes} minutes · {INTERVIEW_MODE[item.mode]}:{" "}
                  {isHttpUrl(item.place) ? (
                    <a href={item.place} target="_blank" rel="noopener noreferrer nofollow" className={`${link} break-all`}>
                      {item.place}
                    </a>
                  ) : (
                    item.place
                  )}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={item.status === "accepted" ? "brand" : item.status === "declined" ? "danger" : "warn"}>
                  {INTERVIEW_STATUS[item.status]}
                </Badge>
                {WRITE_ROLES.includes(role) && (
                  <form action={cancelInterview.bind(null, item.id)}>
                    <button type="submit" className={buttonDanger}>
                      Cancel<span className="sr-only"> interview with {snapshot.name}</span>
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
