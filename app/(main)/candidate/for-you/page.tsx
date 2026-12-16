import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { button, buttonQuiet, link } from "@/components/styles";
import { EmptyState, JobCard, PageHeading } from "@/components/ui";
import { application, candidateProfile } from "@/db/schema";
import { db } from "@/lib/db";
import { firstParam } from "@/lib/format";
import { searchJobs } from "@/lib/jobs";
import { matchProfile } from "@/lib/match";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Jobs for you", robots: { index: false } };

export default function ForYouPage(props: PageProps<"/candidate/for-you">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/candidate/for-you">) {
  const user = await requireUser("/candidate/for-you");
  const [profiles, applied] = await Promise.all([
    db.select().from(candidateProfile).where(eq(candidateProfile.userId, user.id)).orderBy(desc(candidateProfile.updatedAt)),
    db.select({ jobId: application.jobId }).from(application).where(eq(application.userId, user.id)),
  ]);

  if (profiles.length === 0) {
    return (
      <>
        <PageHeading title="Jobs for you" />
        <EmptyState>
          <p className="mb-4">Create a profile and we will show the jobs that fit it, and why.</p>
          <Link href="/candidate/profiles/new" className={button}>
            Create a profile
          </Link>
        </EmptyState>
      </>
    );
  }

  const wanted = firstParam((await searchParams).profile);
  const profile = profiles.find((item) => item.id === wanted) ?? profiles[0];

  // ponytail: ranks the newest page of four simple searches. Move the scoring into SQL when there are
  // enough open jobs that the best match is often older than these.
  const pages = await Promise.all([searchJobs({ q: profile.title }), searchJobs({ city: profile.city }), searchJobs({ arrangement: "remote" }), searchJobs({})]);
  const seen = new Set(applied.map((item) => item.jobId));
  const jobs = pages
    .flatMap((page) => page.jobs)
    .filter((job) => !seen.has(job.id) && seen.add(job.id))
    .map((job) => ({ job, match: matchProfile(job, profile) }))
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, 20);

  return (
    <>
      <PageHeading title="Jobs for you">
        <Link href="/jobs" className={buttonQuiet}>
          Search all jobs
        </Link>
      </PageHeading>
      {profiles.length > 1 && (
        <nav aria-label="Choose a profile" className="-mt-3 mb-6 flex flex-wrap gap-2">
          {profiles.map((item) => (
            <Link
              key={item.id}
              href={`/candidate/for-you?profile=${item.id}`}
              aria-current={item.id === profile.id ? "true" : undefined}
              className={`${buttonQuiet} min-h-9 px-3.5 text-sm aria-[current=true]:border-brand aria-[current=true]:bg-brand-soft aria-[current=true]:text-brand`}
            >
              {item.title}
            </Link>
          ))}
        </nav>
      )}
      <p className="mb-6 max-w-2xl text-muted">
        Ordered by how well they fit your {profile.title} profile. Every other job is still in{" "}
        <Link href="/jobs" className={link}>
          search
        </Link>
        , and you can apply to any of them.
      </p>
      {jobs.length === 0 ? (
        <EmptyState>Nothing new that fits this profile today. Save a job alert to hear when there is.</EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {jobs.map(({ job, match }) => (
            <JobCard key={job.id} job={job} reasons={match.fits} />
          ))}
        </ul>
      )}
    </>
  );
}
