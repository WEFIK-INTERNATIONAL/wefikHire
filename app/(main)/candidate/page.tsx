import { and, asc, desc, eq, gt, ne, notInArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { Icon } from "@/components/icons";
import { button, buttonDanger, buttonQuiet, card, link } from "@/components/styles";
import { Badge, CompanyAvatar, EmptyState, PageHeading } from "@/components/ui";
import { application, candidateProfile, company, interview, job } from "@/db/schema";
import { respondToInterview, withdrawApplication } from "@/lib/candidate-actions";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, isHttpUrl } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { CLOSED_STAGES, INTERVIEW_MODE, INTERVIEW_STATUS, STAGE } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "My applications", robots: { index: false } };

const isClosed = (stage: keyof typeof STAGE) => (CLOSED_STAGES as readonly string[]).includes(stage);

// Session and data are read inside this boundary, so navigating here paints at once.
export default function CandidatePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser("/candidate");

  const [applications, interviews, profiles] = await Promise.all([
    db
      .select({
        id: application.id,
        stage: application.stage,
        createdAt: application.createdAt,
        jobTitle: job.title,
        jobSlug: job.slug,
        // A job taken down by staff has no public page any more, so it is not linked.
        jobHidden: sql<boolean>`${job.suspendedAt} is not null`,
        companyName: company.name,
        logo: company.logoKey,
      })
      .from(application)
      .innerJoin(job, eq(job.id, application.jobId))
      .innerJoin(company, eq(company.id, application.companyId))
      .where(eq(application.userId, user.id))
      .orderBy(desc(application.createdAt)),
    db
      .select({ interview, jobTitle: job.title, companyName: company.name })
      .from(interview)
      .innerJoin(application, eq(application.id, interview.applicationId))
      .innerJoin(job, eq(job.id, application.jobId))
      .innerJoin(company, eq(company.id, interview.companyId))
      .where(
        and(
          eq(application.userId, user.id),
          notInArray(application.stage, [...CLOSED_STAGES]),
          ne(interview.status, "cancelled"),
          // Kept on the page for a few hours after it starts, for someone running late who needs the link.
          gt(interview.startsAt, sql`now() - interval '3 hours'`),
        ),
      )
      .orderBy(asc(interview.startsAt)),
    db.$count(candidateProfile, eq(candidateProfile.userId, user.id)),
  ]);

  return (
    <div className="space-y-12">
      {interviews.length > 0 && (
        <section>
          <h2 className="mb-4 text-2xl font-semibold">Upcoming interviews</h2>
          <ul className="space-y-4">
            {interviews.map(({ interview: item, jobTitle, companyName }) => (
              <li key={item.id} className={`${card} p-5 sm:p-6`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">
                      {jobTitle} at {companyName}
                    </h3>
                    <p className="mt-1 flex items-center gap-2 font-medium">
                      <Icon name="calendar" className="size-4 text-brand" />
                      {formatDateTime(item.startsAt)} · {item.minutes} minutes
                    </p>
                  </div>
                  <Badge tone={item.status === "accepted" ? "brand" : item.status === "declined" ? "danger" : "warn"}>
                    {INTERVIEW_STATUS[item.status]}
                  </Badge>
                </div>
                <p className="mt-3">
                  {INTERVIEW_MODE[item.mode]}:{" "}
                  {isHttpUrl(item.place) ? (
                    <a href={item.place} target="_blank" rel="noopener noreferrer nofollow" className={`${link} break-all`}>
                      {item.place}
                    </a>
                  ) : (
                    item.place
                  )}
                </p>
                {item.note && <p className="mt-2 whitespace-pre-line text-sm text-muted">{item.note}</p>}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <form action={respondToInterview.bind(null, item.id)} className="flex flex-wrap gap-3">
                    {item.status !== "accepted" && (
                      <button type="submit" name="response" value="accepted" className={button}>
                        I will be there
                      </button>
                    )}
                    {item.status !== "declined" && (
                      <button type="submit" name="response" value="declined" className={buttonQuiet}>
                        I cannot make it
                      </button>
                    )}
                  </form>
                  <a href={`/candidate/interviews/${item.id}/calendar`} className={link}>
                    Add to calendar
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <PageHeading title="My applications">
          <Link href="/jobs" className={buttonQuiet}>
            Find jobs
          </Link>
        </PageHeading>
        {applications.length === 0 ? (
          <EmptyState>
            <p className="mb-4">
              {profiles === 0
                ? "Start with a profile. After that, applying takes a few taps."
                : "You have not applied to any job yet. See which ones fit you."}
            </p>
            <Link href={profiles === 0 ? "/candidate/profiles/new" : "/candidate/for-you"} className={button}>
              {profiles === 0 ? "Create a profile" : "Jobs for you"}
            </Link>
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {applications.map((item) => (
              <li key={item.id} className={`${card} flex flex-wrap items-center gap-4 p-4`}>
                <CompanyAvatar name={item.companyName} logo={item.logo} />
                <div className="min-w-0 flex-1 basis-48">
                  <h2 className="font-sans text-base font-semibold tracking-normal">
                    {item.jobHidden ? (
                      item.jobTitle
                    ) : (
                      <Link href={`/jobs/${item.jobSlug}`} className={link}>
                        {item.jobTitle}
                      </Link>
                    )}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {item.companyName} · Applied {formatDate(item.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={isClosed(item.stage) ? "neutral" : "brand"}>{STAGE[item.stage]}</Badge>
                  {!isClosed(item.stage) && (
                    <form action={withdrawApplication.bind(null, item.id)}>
                      <button type="submit" className={buttonDanger}>
                        Withdraw<span className="sr-only"> application for {item.jobTitle}</span>
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
