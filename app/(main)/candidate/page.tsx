import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import Link from "next/link";
import { button, buttonQuiet, card, link } from "@/components/styles";
import { Badge, EmptyState, PageHeading } from "@/components/ui";
import { application, candidateProfile, company, job, savedJob } from "@/db/schema";
import { toggleSavedJob, withdrawApplication } from "@/lib/candidate-actions";
import { db } from "@/lib/db";
import { formatDate, formatExperience } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { requireUser } from "@/lib/session";
import { STAGE } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "My applications", robots: { index: false } };

const CLOSED_STAGES = ["hired", "rejected", "withdrawn"];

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

  const [applications, profiles, saved] = await Promise.all([
    db
      .select({
        id: application.id,
        stage: application.stage,
        createdAt: application.createdAt,
        jobTitle: job.title,
        jobSlug: job.slug,
        companyName: company.name,
      })
      .from(application)
      .innerJoin(job, eq(job.id, application.jobId))
      .innerJoin(company, eq(company.id, application.companyId))
      .where(eq(application.userId, user.id))
      .orderBy(desc(application.createdAt)),
    db
      .select()
      .from(candidateProfile)
      .where(eq(candidateProfile.userId, user.id))
      .orderBy(desc(candidateProfile.updatedAt)),
    db
      .select({ id: job.id, title: job.title, slug: job.slug, city: job.city, companyName: company.name, isLive })
      .from(savedJob)
      .innerJoin(job, eq(job.id, savedJob.jobId))
      .innerJoin(company, eq(company.id, job.companyId))
      .where(eq(savedJob.userId, user.id))
      .orderBy(desc(savedJob.createdAt)),
  ]);

  return (
    <div className="space-y-12">
      <section>
        <PageHeading title="My applications">
          <Link href="/jobs" className={buttonQuiet}>
            Find jobs
          </Link>
        </PageHeading>
        {applications.length === 0 ? (
          <EmptyState>You have not applied to any job yet.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {applications.map((item) => (
              <li key={item.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <div>
                  <h2 className="font-semibold">
                    <Link href={`/jobs/${item.jobSlug}`} className={link}>
                      {item.jobTitle}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {item.companyName} · Applied {formatDate(item.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={CLOSED_STAGES.includes(item.stage) ? "neutral" : "brand"}>{STAGE[item.stage]}</Badge>
                  {!CLOSED_STAGES.includes(item.stage) && (
                    <form action={withdrawApplication.bind(null, item.id)}>
                      <button type="submit" className="min-h-11 rounded-sm px-2 text-sm font-medium text-danger hover:underline focus-visible:outline-2 focus-visible:outline-brand">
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

      {saved.length > 0 && (
        <section>
          <h2 className="mb-6 text-2xl font-semibold sm:text-3xl">Saved jobs</h2>
          <ul className="space-y-3">
            {saved.map((item) => (
              <li key={item.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <div>
                  <h3 className="font-sans text-base font-semibold tracking-normal">
                    <Link href={`/jobs/${item.slug}`} className={link}>
                      {item.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    {item.companyName} · {item.city}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {!item.isLive && <Badge>Closed</Badge>}
                  <form action={toggleSavedJob.bind(null, item.id)}>
                    <button
                      type="submit"
                      className="min-h-11 rounded-full px-3 text-sm font-medium text-muted hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      Remove<span className="sr-only"> {item.title} from saved jobs</span>
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold sm:text-2xl">My profiles</h2>
            <p className="mt-1 text-muted">Keep a separate profile for each kind of work you do.</p>
          </div>
          <Link href="/candidate/profiles/new" className={button}>
            {profiles.length === 0 ? "Create a profile" : "Create another profile"}
          </Link>
        </div>
        {profiles.length === 0 ? (
          <EmptyState>Create a profile once, then apply to jobs in a few taps.</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {profiles.map((profile) => (
              <li key={profile.id} className={`${card} relative p-4 transition-colors focus-within:border-brand hover:border-brand`}>
                <h3 className="font-semibold">
                  <Link href={`/candidate/profiles/${profile.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
                    {profile.title}
                  </Link>
                </h3>
                <p className="mt-1 text-sm text-muted">
                  {profile.city} · {formatExperience(profile.experienceYears)}
                </p>
                {profile.skills.length > 0 && <p className="mt-2 text-sm">{profile.skills.join(" · ")}</p>}
                <p className="mt-2 text-sm text-muted">{profile.resumeFileId || profile.resumeUrl ? "Resume attached" : "No resume"}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
