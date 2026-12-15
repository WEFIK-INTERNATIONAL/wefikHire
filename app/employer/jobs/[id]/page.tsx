import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonQuiet, card, input, link } from "@/components/styles";
import { Badge, EmptyState, Options, PageHeading } from "@/components/ui";
import { application, job } from "@/db/schema";
import { db } from "@/lib/db";
import { moveApplication } from "@/lib/employer-actions";
import { formatDate, formatExperience, isHttpUrl } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { requireWorkspace } from "@/lib/session";
import { EDUCATION, JOB_STATUS, STAGE, keys } from "@/lib/taxonomy";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Applicants", robots: { index: false } };

// Employers move applicants between every stage except "withdrawn", which belongs to the candidate.
const employerStages = Object.fromEntries(Object.entries(STAGE).filter(([stage]) => stage !== "withdrawn"));

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function JobPipelinePage(props: PageProps<"/employer/jobs/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/employer/jobs/[id]">) {
  const { id } = await params;
  const { company } = await requireWorkspace();
  if (!isUuid(id)) notFound();

  // Both queries are scoped by company: another tenant's job id finds nothing.
  const [posting] = await db
    .select({ title: job.title, slug: job.slug, status: job.status, questions: job.questions, isLive })
    .from(job)
    .where(and(eq(job.id, id), eq(job.companyId, company.id)))
    .limit(1);
  if (!posting) notFound();

  const applicants = await db
    .select()
    .from(application)
    .where(and(eq(application.jobId, id), eq(application.companyId, company.id)))
    .orderBy(desc(application.createdAt));

  return (
    <>
      <PageHeading title={posting.title}>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={posting.isLive ? "brand" : "neutral"}>
            {posting.status === "published" && !posting.isLive ? "Expired" : JOB_STATUS[posting.status]}
          </Badge>
          {posting.status !== "draft" && (
            <Link href={`/jobs/${posting.slug}`} className={link}>
              View job page
            </Link>
          )}
          <Link href={`/employer/jobs/${id}/edit`} className={buttonQuiet}>
            Edit job
          </Link>
        </div>
      </PageHeading>

      {applicants.length === 0 && (
        <EmptyState>No applications yet. Share your job page to reach more candidates.</EmptyState>
      )}

      {keys(STAGE).map((stage) => {
        const inStage = applicants.filter((applicant) => applicant.stage === stage);
        if (inStage.length === 0) return null;
        return (
          <section key={stage} className="mb-8">
            <h2 className="mb-3 text-lg font-bold tracking-tight">
              {STAGE[stage]} <span className="font-normal text-muted">({inStage.length})</span>
            </h2>
            <ul className="space-y-3">
              {inStage.map(({ id: applicationId, snapshot, answers, createdAt }) => (
                <li key={applicationId} className={`${card} p-4 sm:p-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{snapshot.name}</h3>
                      <p className="text-sm text-muted">
                        {snapshot.title} · {snapshot.city} ·{" "}
                        {formatExperience(snapshot.experienceYears)}
                        {snapshot.education !== "none" && ` · ${EDUCATION[snapshot.education as keyof typeof EDUCATION] ?? snapshot.education}`}
                      </p>
                    </div>
                    <p className="text-sm text-muted">Applied {formatDate(createdAt)}</p>
                  </div>

                  <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                    <a href={`tel:${snapshot.phone}`} className={link}>
                      {snapshot.phone}
                    </a>
                    <a href={`mailto:${snapshot.email}`} className={link}>
                      {snapshot.email}
                    </a>
                    {snapshot.resumeUrl && isHttpUrl(snapshot.resumeUrl) && (
                      <a href={snapshot.resumeUrl} target="_blank" rel="noopener noreferrer nofollow" className={link}>
                        Resume
                      </a>
                    )}
                  </p>

                  {snapshot.summary && <p className="mt-3 whitespace-pre-line text-sm">{snapshot.summary}</p>}
                  {snapshot.skills.length > 0 && <p className="mt-2 text-sm text-muted">Skills: {snapshot.skills.join(", ")}</p>}
                  {snapshot.languages.length > 0 && <p className="mt-1 text-sm text-muted">Languages: {snapshot.languages.join(", ")}</p>}

                  {posting.questions.some((question) => answers[question.id]) && (
                    <dl className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
                      {posting.questions.map(
                        (question) =>
                          answers[question.id] && (
                            <div key={question.id}>
                              <dt className="text-muted">{question.label}</dt>
                              <dd className="whitespace-pre-line first-letter:uppercase">{answers[question.id]}</dd>
                            </div>
                          ),
                      )}
                    </dl>
                  )}

                  {stage !== "withdrawn" && (
                    <form action={moveApplication.bind(null, applicationId)} className="mt-4 flex flex-wrap gap-2">
                      <select name="stage" defaultValue={stage} aria-label={`Stage for ${snapshot.name}`} className={`${input} w-auto`}>
                        <Options labels={employerStages} />
                      </select>
                      <button type="submit" className={buttonQuiet}>
                        Move
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
