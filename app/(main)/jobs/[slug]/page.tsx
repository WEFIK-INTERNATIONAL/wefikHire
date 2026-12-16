import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { ActionForm } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { ShareJob } from "@/components/share-job";
import { button, buttonQuiet, card, input, link } from "@/components/styles";
import { Badge, CompanyAvatar, Field, VerifiedBadge } from "@/components/ui";
import { application, candidateProfile, type job as jobTable, savedJob } from "@/db/schema";
import { applyToJob, toggleSavedJob } from "@/lib/candidate-actions";
import { db } from "@/lib/db";
import { SITE_URL, formatDate, formatSalary } from "@/lib/format";
import { getJobBySlug } from "@/lib/jobs";
import { jobPostingJsonLd, jsonLdScript } from "@/lib/jsonld";
import { getUser } from "@/lib/session";
import { EDUCATION, EMPLOYMENT_TYPE, SHIFT, STAGE, WORK_ARRANGEMENT } from "@/lib/taxonomy";

type Props = PageProps<"/jobs/[slug]">;
type Job = typeof jobTable.$inferSelect;

const label = (labels: Record<string, string>, value: string | null) => (value ? (labels[value] ?? value) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getJobBySlug((await params).slug);
  if (!found) return { title: "Job not found" };
  const { job, company, isLive } = found;
  return {
    title: `${job.title} at ${company.name}, ${job.city}`,
    description: job.description.slice(0, 155),
    alternates: { canonical: `/jobs/${job.slug}` },
    // A closed job stays readable for people who have the link but leaves the search index.
    robots: isLive ? undefined : { index: false },
  };
}

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function JobPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const found = await getJobBySlug((await params).slug);
  if (!found) notFound();
  const { job, company, isLive } = found;

  const salary = formatSalary(job);
  const jsonLd = jobPostingJsonLd(found, SITE_URL);
  const facts = [
    ["Experience", job.experienceMin === 0 ? "Freshers can apply" : `${job.experienceMin}+ years`],
    ["Education", label(EDUCATION, job.education)],
    ["Shift", label(SHIFT, job.shift)],
    ["Vacancies", String(job.vacancies)],
    ["Apply by", job.expiresAt && formatDate(job.expiresAt)],
    ["Posted", job.publishedAt && formatDate(job.publishedAt)],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <article>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />}

      <header className="flex flex-wrap items-start gap-5">
        <CompanyAvatar name={company.name} logo={company.logoKey} size="size-16 text-2xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-semibold sm:text-5xl">{job.title}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-lg">
            <Link href={`/companies/${company.slug}`} className={link}>
              {company.name}
            </Link>
            <VerifiedBadge level={company.verification} />
          </p>
          <p className="mt-4 flex flex-wrap gap-2">
            <Badge>
              <Icon name="pin" className="size-3.5" />
              {job.area ? `${job.area}, ${job.city}` : job.city}
            </Badge>
            <Badge>{WORK_ARRANGEMENT[job.workArrangement]}</Badge>
            <Badge>{EMPLOYMENT_TYPE[job.employmentType]}</Badge>
            <Badge>{job.industry}</Badge>
          </p>
        </div>
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        {/* The summary comes first on phones so pay and the Apply button are near the top. */}
        <aside aria-label="Job summary" className={`${card} p-6 lg:sticky lg:top-24 lg:order-last`}>
          {salary && <p className="font-display text-2xl font-semibold tracking-tight tabular-nums">{salary}</p>}
          <dl className={`grid grid-cols-2 gap-4 lg:grid-cols-1 ${salary ? "mt-5 border-t border-border pt-5" : ""}`}>
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt className="text-sm text-muted">{name}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {isLive ? (
            <a href="#apply" className={`${button} mt-6 w-full`}>
              Apply now
            </a>
          ) : (
            <p className="mt-6 rounded-xl bg-subtle px-4 py-3 font-medium">
              This job is closed and no longer accepts applications.
            </p>
          )}
          {/* Whether this person saved the job depends on the session, so it streams in. */}
          <Suspense fallback={null}>
            <SaveButton jobId={job.id} />
          </Suspense>
          {isLive && <ShareJob title={`${job.title} at ${company.name}, ${job.city}`} url={`${SITE_URL}/jobs/${job.slug}`} />}
          <p className="mt-4 flex items-start gap-2 text-sm text-muted">
            <Icon name="shield" className="mt-0.5 size-4 text-brand" />
            Applying is free. Never pay anyone for a job.
          </p>
          <p className="mt-2 text-sm">
            <Link href={`/jobs/${job.slug}/report`} className="inline-flex min-h-9 items-center gap-1.5 rounded-sm text-muted underline decoration-border underline-offset-4 hover:text-danger focus-visible:outline-2 focus-visible:outline-brand">
              <Icon name="flag" className="size-4" />
              Report this job
            </Link>
          </p>
        </aside>

        <div className="min-w-0 space-y-10">
          <section>
            <h2 className="text-2xl font-semibold">About the job</h2>
            {/* Plain text only: employer input is never rendered as HTML. */}
            <p className="mt-4 max-w-[70ch] whitespace-pre-line leading-relaxed">{job.description}</p>
          </section>

          {job.skills.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold">Skills</h2>
              <p className="mt-4 flex flex-wrap gap-2">
                {job.skills.map((skill) => (
                  <Badge key={skill}>{skill}</Badge>
                ))}
              </p>
            </section>
          )}

          {job.benefits.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold">Benefits</h2>
              <p className="mt-4 flex flex-wrap gap-2">
                {job.benefits.map((benefit) => (
                  <Badge key={benefit} tone="brand">
                    {benefit}
                  </Badge>
                ))}
              </p>
            </section>
          )}

          {company.about && (
            <section>
              <h2 className="text-2xl font-semibold">About {company.name}</h2>
              <p className="mt-4 max-w-[70ch] whitespace-pre-line leading-relaxed">{company.about}</p>
            </section>
          )}

          {isLive && (
            <section id="apply" className={`${card} scroll-mt-24 p-5 sm:p-8`}>
              <h2 className="mb-5 text-2xl font-semibold">Apply for this job</h2>
              {/* Depends on who is signed in, so it streams separately from the cached job content. */}
              <Suspense fallback={<p className="text-muted">Checking your account…</p>}>
                <ApplyPanel job={job} />
              </Suspense>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}

/** Save for later. Signed-out visitors do not see it; saving needs an account. */
async function SaveButton({ jobId }: { jobId: string }) {
  const user = await getUser();
  if (!user) return null;
  const [saved] = await db
    .select({ jobId: savedJob.jobId })
    .from(savedJob)
    .where(and(eq(savedJob.userId, user.id), eq(savedJob.jobId, jobId)))
    .limit(1);
  return (
    <form action={toggleSavedJob.bind(null, jobId)} className="mt-3">
      <button type="submit" aria-pressed={Boolean(saved)} className={`${buttonQuiet} w-full`}>
        <Icon name="bookmark" className={`size-4 ${saved ? "fill-current text-brand" : ""}`} />
        {saved ? "Saved" : "Save for later"}
      </button>
    </form>
  );
}

async function ApplyPanel({ job }: { job: Job }) {
  const here = encodeURIComponent(`/jobs/${job.slug}`);
  const user = await getUser();
  if (!user) {
    return (
      <div className="flex flex-wrap items-center gap-4">
        <Link href={`/sign-in?next=${here}`} className={button}>
          Sign in to apply
        </Link>
        <Link href={`/sign-up?next=${here}`} className={link}>
          New here? Create a free account
        </Link>
      </div>
    );
  }

  const [existing] = await db
    .select({ stage: application.stage, createdAt: application.createdAt })
    .from(application)
    .where(and(eq(application.jobId, job.id), eq(application.userId, user.id)))
    .limit(1);
  if (existing) {
    return (
      <p>
        You applied on {formatDate(existing.createdAt)}. Status: <strong>{STAGE[existing.stage]}</strong>.{" "}
        <Link href="/candidate" className={link}>
          Track your applications
        </Link>
      </p>
    );
  }

  const profiles = await db
    .select({ id: candidateProfile.id, title: candidateProfile.title, city: candidateProfile.city })
    .from(candidateProfile)
    .where(eq(candidateProfile.userId, user.id))
    .orderBy(desc(candidateProfile.updatedAt));
  if (profiles.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-muted">Create a profile once, then apply to any job with it.</p>
        <Link href={`/candidate/profiles/new?next=${here}`} className={button}>
          Create a profile to apply
        </Link>
      </div>
    );
  }

  return (
    <ActionForm action={applyToJob.bind(null, job.id)} submitLabel="Submit application">
      <Field label="Apply with this profile" hint={job.resumeRequired ? "This job needs a profile with a resume." : undefined}>
        <select name="profileId" className={input}>
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.title} · {profile.city}
            </option>
          ))}
        </select>
      </Field>

      {job.questions.map((question) =>
        question.type === "choice" ? (
          <Field key={question.id} label={question.required ? question.label : `${question.label} (optional)`}>
            <select name={`answer_${question.id}`} required={question.required} defaultValue="" className={input}>
              <option value="">Choose one</option>
              {question.options?.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </Field>
        ) : question.type === "yes_no" ? (
          <fieldset key={question.id}>
            <legend className="mb-1.5 text-sm font-medium">
              {question.label}
              {!question.required && " (optional)"}
            </legend>
            <div className="flex gap-6">
              {(["yes", "no"] as const).map((value) => (
                <label key={value} className="flex min-h-11 items-center gap-2 capitalize">
                  <input
                    type="radio"
                    name={`answer_${question.id}`}
                    value={value}
                    required={question.required}
                    className="size-5 accent-brand"
                  />
                  {value}
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <Field key={question.id} label={question.required ? question.label : `${question.label} (optional)`}>
            <textarea
              name={`answer_${question.id}`}
              required={question.required}
              maxLength={1000}
              rows={3}
              className={input}
            />
          </Field>
        ),
      )}
    </ActionForm>
  );
}
