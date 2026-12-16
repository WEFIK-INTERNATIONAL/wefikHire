import { count, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { button, card, input, link } from "@/components/styles";
import { Badge, EmptyState, Field, Options, PageHeading, VerifiedBadge } from "@/components/ui";
import { VerifyEmailBanner } from "@/components/verify-banner";
import { application, job } from "@/db/schema";
import { db } from "@/lib/db";
import { createCompany } from "@/lib/employer-actions";
import { SITE_URL, formatDate } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { getWorkspace, requireUser } from "@/lib/session";
import { COMPANY_TYPE, JOB_STATUS } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Hire", robots: { index: false } };

// Session and data are read inside this boundary, so navigating here paints at once.
export default function EmployerPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser("/employer");
  const workspace = await getWorkspace();
  if (!workspace) {
    return (
      <>
        <VerifyEmailBanner user={user} />
        <CompanyOnboarding />
      </>
    );
  }
  const { company } = workspace;

  const jobs = await db
    .select({
      id: job.id,
      title: job.title,
      city: job.city,
      status: job.status,
      expiresAt: job.expiresAt,
      suspendedAt: job.suspendedAt,
      isLive,
      applicants: count(application.id),
    })
    .from(job)
    .leftJoin(application, eq(application.jobId, job.id))
    .where(eq(job.companyId, company.id))
    .groupBy(job.id)
    .orderBy(desc(job.createdAt));

  return (
    <>
      <VerifyEmailBanner user={user} />
      {company.suspendedAt && (
        <p role="status" className="mb-8 rounded-2xl bg-danger/10 px-4 py-3 font-medium text-danger">
          This company is suspended{company.suspendedReason ? `: ${company.suspendedReason}` : ""}. Your jobs are hidden
          from candidates and you cannot publish new ones. Contact support if you think this is a mistake.
        </p>
      )}
      <PageHeading title={company.name}>
        <Link href="/employer/jobs/new" className={button}>
          Post a job
        </Link>
      </PageHeading>

      <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {company.verification === "unverified" ? (
          <Link href="/employer/verification" className={link}>
            Get verified
          </Link>
        ) : (
          <VerifiedBadge level={company.verification} />
        )}
        <Link href="/employer/team" className={link}>
          Team
        </Link>
        <Link href={`/companies/${company.slug}`} className={link}>
          Your careers page
        </Link>
        <Link href="/employer/insights" className={link}>
          Insights
        </Link>
        <a href={`/api/v1/companies/${company.slug}/jobs`} className={link}>
          Jobs feed (JSON)
        </a>
      </p>

      <details className={`${card} mb-8 px-4`}>
        <summary className="min-h-11 cursor-pointer content-center font-medium">Show these jobs on your own website</summary>
        <p className="text-sm text-muted">
          Paste this into your site where the jobs should appear. It works on any website and stays up to date.
        </p>
        {/* select-all: one tap selects the whole snippet, ready to copy. */}
        <pre className="my-4 select-all overflow-x-auto rounded-lg bg-subtle p-3 text-sm">
          <code>{`<div data-hiring-board data-company="${company.slug}"></div>\n<script src="${SITE_URL}/embed/v1/widget.js" defer></script>`}</code>
        </pre>
      </details>

      {jobs.length === 0 ? (
        <EmptyState>You have not posted a job yet. Post one to start receiving applications.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {jobs.map((posting) => (
            <li key={posting.id} className={`${card} relative flex flex-wrap items-center justify-between gap-3 p-4 transition-colors focus-within:border-brand hover:border-brand`}>
              <div>
                <h2 className="font-semibold">
                  <Link href={`/employer/jobs/${posting.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
                    {posting.title}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {posting.city}
                  {posting.expiresAt && ` · Apply by ${formatDate(posting.expiresAt)}`}
                </p>
              </div>
              <p className="flex items-center gap-3 text-sm">
                {posting.suspendedAt ? (
                  <Badge tone="danger">Taken down</Badge>
                ) : (
                  <Badge tone={posting.isLive ? "brand" : "neutral"}>
                    {posting.status === "published" && !posting.isLive ? "Expired" : JOB_STATUS[posting.status]}
                  </Badge>
                )}
                <span>
                  <strong>{posting.applicants}</strong> {posting.applicants === 1 ? "applicant" : "applicants"}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function CompanyOnboarding() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeading title="Set up your company" />
      <p className="mb-6 text-muted">Tell candidates who is hiring. You can post your first job right after this.</p>
      <ActionForm action={createCompany} submitLabel="Create company">
        <Field label="Company or shop name">
          <input name="name" required maxLength={120} autoComplete="organization" className={input} />
        </Field>
        <Field label="What kind of employer are you?">
          <select name="type" defaultValue="small_business" className={input}>
            <Options labels={COMPANY_TYPE} />
          </select>
        </Field>
        <Field label="City">
          <input name="city" required maxLength={80} placeholder="e.g. Kolkata" className={input} />
        </Field>
        <Field label="About (optional)" hint="A few lines candidates will see on your careers page.">
          <textarea name="about" maxLength={2000} rows={4} className={input} />
        </Field>
        <Field label="Website (optional)">
          <input name="website" type="url" maxLength={300} placeholder="https://" className={input} />
        </Field>
      </ActionForm>
    </div>
  );
}
