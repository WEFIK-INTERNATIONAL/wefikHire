import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Loading from "@/app/loading";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { button, card, input, link } from "@/components/styles";
import { Badge, Field, VerifiedBadge } from "@/components/ui";
import { application, candidateProfile, type job as jobTable } from "@/db/schema";
import { applyToJob } from "@/lib/candidate-actions";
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
    <article className="mx-auto max-w-3xl">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />}

      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{job.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-lg">
          <Link href={`/companies/${company.slug}`} className={link}>
            {company.name}
          </Link>
          <VerifiedBadge level={company.verification} />
        </p>
        <p className="mt-3 flex flex-wrap gap-2">
          <Badge>{job.area ? `${job.area}, ${job.city}` : job.city}</Badge>
          <Badge>{WORK_ARRANGEMENT[job.workArrangement]}</Badge>
          <Badge>{EMPLOYMENT_TYPE[job.employmentType]}</Badge>
          <Badge>{job.industry}</Badge>
        </p>
        {salary && <p className="mt-4 text-xl font-bold">{salary}</p>}
        {isLive ? (
          <a href="#apply" className={`${button} mt-5`}>
            Apply now
          </a>
        ) : (
          <p className="mt-5 rounded-lg bg-foreground/8 px-4 py-3 font-medium">
            This job is closed and no longer accepts applications.
          </p>
        )}
      </header>

      <dl className={`${card} mt-8 grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:p-6`}>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-8">
        <h2 className="text-xl font-bold tracking-tight">About the job</h2>
        {/* Plain text only: employer input is never rendered as HTML. */}
        <p className="mt-3 whitespace-pre-line leading-relaxed">{job.description}</p>
      </section>

      {job.skills.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold tracking-tight">Skills</h2>
          <p className="mt-3 flex flex-wrap gap-2">
            {job.skills.map((skill) => (
              <Badge key={skill}>{skill}</Badge>
            ))}
          </p>
        </section>
      )}

      {job.benefits.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold tracking-tight">Benefits</h2>
          <p className="mt-3 flex flex-wrap gap-2">
            {job.benefits.map((benefit) => (
              <Badge key={benefit} tone="brand">
                {benefit}
              </Badge>
            ))}
          </p>
        </section>
      )}

      {company.about && (
        <section className="mt-8">
          <h2 className="text-xl font-bold tracking-tight">About {company.name}</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed">{company.about}</p>
        </section>
      )}

      {isLive && (
        <section id="apply" className={`${card} mt-10 scroll-mt-6 p-4 sm:p-6`}>
          <h2 className="mb-4 text-xl font-bold tracking-tight">Apply for this job</h2>
          {/* Depends on who is signed in, so it streams separately from the cached job content. */}
          <Suspense fallback={<p className="text-muted">Checking your account…</p>}>
            <ApplyPanel job={job} />
          </Suspense>
        </section>
      )}
    </article>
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
      <Field label="Apply with this profile" hint={job.resumeRequired ? "This job needs a profile with a resume link." : undefined}>
        <select name="profileId" className={input}>
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.title} · {profile.city}
            </option>
          ))}
        </select>
      </Field>

      {job.questions.map((question) =>
        question.type === "yes_no" ? (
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
