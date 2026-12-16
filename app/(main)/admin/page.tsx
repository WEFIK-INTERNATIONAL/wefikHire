import { desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { button, buttonQuiet, card, input, link } from "@/components/styles";
import { Badge, EmptyState, PageHeading } from "@/components/ui";
import { application, company, job, jobReport, supportRequest, user, verificationRequest } from "@/db/schema";
import { resolveReport, resolveSupportRequest, restoreJob, reviewVerification } from "@/lib/admin-actions";
import { db } from "@/lib/db";
import { formatDate, isHttpUrl } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { requireAdmin } from "@/lib/session";
import { COMPANY_TYPE, REPORT_REASON } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

// Session and data are read inside this boundary, so navigating here paints at once.
export default function AdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

function SectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="mb-4 text-2xl font-semibold">
      {title} <span className="font-sans text-lg font-normal text-muted">({count})</span>
    </h2>
  );
}

async function Content() {
  await requireAdmin();

  const [requests, reports, removed, messages, [totals]] = await Promise.all([
    db
      .select({ request: verificationRequest, company })
      .from(verificationRequest)
      .innerJoin(company, eq(company.id, verificationRequest.companyId))
      .where(eq(verificationRequest.status, "pending"))
      .orderBy(verificationRequest.createdAt),
    db
      .select({
        report: jobReport,
        jobTitle: job.title,
        jobSlug: job.slug,
        companyName: company.name,
        reporter: user.name,
      })
      .from(jobReport)
      .innerJoin(job, eq(job.id, jobReport.jobId))
      .innerJoin(company, eq(company.id, job.companyId))
      .innerJoin(user, eq(user.id, jobReport.reporterId))
      .where(eq(jobReport.status, "open"))
      .orderBy(jobReport.createdAt),
    db
      .select({ id: job.id, title: job.title, slug: job.slug, reason: job.suspendedReason, companyName: company.name })
      .from(job)
      .innerJoin(company, eq(company.id, job.companyId))
      .where(isNotNull(job.suspendedAt))
      .orderBy(desc(job.suspendedAt))
      .limit(50),
    db
      .select({ request: supportRequest, name: user.name, email: user.email })
      .from(supportRequest)
      .innerJoin(user, eq(user.id, supportRequest.userId))
      .where(isNull(supportRequest.resolvedAt))
      .orderBy(supportRequest.createdAt)
      .limit(50),
    db
      .select({
        people: sql<number>`(select count(*) from ${user})::int`,
        newPeople: sql<number>`(select count(*) from ${user} where ${user.createdAt} > now() - interval '7 days')::int`,
        companies: sql<number>`(select count(*) from ${company})::int`,
        openJobs: sql<number>`(select count(*) from ${job} where ${isLive})::int`,
        applications: sql<number>`(select count(*) from ${application})::int`,
        newApplications: sql<number>`(select count(*) from ${application} where ${application.createdAt} > now() - interval '7 days')::int`,
      })
      .from(sql`(select 1) as one`),
  ]);
  const numbers = [
    { label: "People", value: totals.people, recent: totals.newPeople },
    { label: "Companies", value: totals.companies },
    { label: "Open jobs", value: totals.openJobs },
    { label: "Applications", value: totals.applications, recent: totals.newApplications },
  ];

  return (
    <div className="space-y-14">
      <div>
        <PageHeading title="Admin" />
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {numbers.map(({ label, value, recent }) => (
            <div key={label} className={`${card} p-5`}>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 font-display text-3xl font-semibold tabular-nums">{value.toLocaleString("en-IN")}</dd>
              {recent != null && <dd className="mt-1 text-sm text-muted">{recent.toLocaleString("en-IN")} in the last 7 days</dd>}
            </div>
          ))}
        </dl>
      </div>

      <section>
        <SectionHeading title="Verification requests" count={requests.length} />
        {requests.length === 0 ? (
          <EmptyState>No company is waiting for verification.</EmptyState>
        ) : (
          <ul className="space-y-4">
            {requests.map(({ request, company: applicant }) => (
              <li key={request.id} className={`${card} p-5 sm:p-6`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold">
                      <Link href={`/companies/${applicant.slug}`} className={link}>
                        {applicant.name}
                      </Link>
                    </h3>
                    <p className="text-sm text-muted">
                      {COMPANY_TYPE[applicant.type]} · {applicant.city}
                    </p>
                  </div>
                  <p className="text-sm text-muted">Sent {formatDate(request.createdAt)}</p>
                </div>
                <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted">Phone</dt>
                    <dd className="font-medium">{request.contactPhone}</dd>
                  </div>
                  {request.gstin && (
                    <div>
                      <dt className="text-muted">GSTIN</dt>
                      <dd className="font-medium">{request.gstin}</dd>
                    </div>
                  )}
                  {request.registrationNumber && (
                    <div>
                      <dt className="text-muted">Registration number</dt>
                      <dd className="font-medium">{request.registrationNumber}</dd>
                    </div>
                  )}
                  {request.proofUrl && isHttpUrl(request.proofUrl) && (
                    <div>
                      <dt className="text-muted">Proof</dt>
                      <dd>
                        <a href={request.proofUrl} target="_blank" rel="noopener noreferrer nofollow" className={link}>
                          Open document
                        </a>
                      </dd>
                    </div>
                  )}
                  {applicant.website && isHttpUrl(applicant.website) && (
                    <div>
                      <dt className="text-muted">Website</dt>
                      <dd>
                        <a href={applicant.website} target="_blank" rel="noopener noreferrer nofollow" className={link}>
                          {applicant.website}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
                {request.note && <p className="mt-4 whitespace-pre-line text-sm">{request.note}</p>}
                <form action={reviewVerification.bind(null, request.id)} className="mt-5 flex flex-wrap items-end gap-3 border-t border-border pt-5">
                  <label className="min-w-56 flex-1">
                    <span className="mb-1.5 block text-sm font-medium">Message to the employer (optional)</span>
                    <input name="note" maxLength={500} className={input} />
                  </label>
                  <button type="submit" name="decision" value="approved" className={button}>
                    Approve
                  </button>
                  <button type="submit" name="decision" value="rejected" className={buttonQuiet}>
                    Do not approve
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionHeading title="Reported jobs" count={reports.length} />
        {reports.length === 0 ? (
          <EmptyState>No open reports.</EmptyState>
        ) : (
          <ul className="space-y-4">
            {reports.map(({ report, jobTitle, jobSlug, companyName, reporter }) => (
              <li key={report.id} className={`${card} p-5 sm:p-6`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold">
                      <Link href={`/jobs/${jobSlug}`} className={link}>
                        {jobTitle}
                      </Link>
                    </h3>
                    <p className="text-sm text-muted">{companyName}</p>
                  </div>
                  <Badge tone="warn">{REPORT_REASON[report.reason]}</Badge>
                </div>
                {report.details && <p className="mt-3 whitespace-pre-line text-sm">{report.details}</p>}
                <p className="mt-3 text-sm text-muted">
                  Reported by {reporter} on {formatDate(report.createdAt)}
                </p>
                <form action={resolveReport.bind(null, report.id)} className="mt-5 flex flex-wrap gap-3 border-t border-border pt-5">
                  <button type="submit" name="decision" value="remove" className={button}>
                    Take job down
                  </button>
                  <button type="submit" name="decision" value="dismiss" className={buttonQuiet}>
                    Dismiss report
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionHeading title="Messages" count={messages.length} />
        {messages.length === 0 ? (
          <EmptyState>No messages waiting for a reply.</EmptyState>
        ) : (
          <ul className="space-y-4">
            {messages.map(({ request, name, email }) => (
              <li key={request.id} className={`${card} p-5 sm:p-6`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold">{request.subject}</h3>
                    <p className="text-sm text-muted">
                      {name} · {email}
                    </p>
                  </div>
                  <p className="text-sm text-muted">{formatDate(request.createdAt)}</p>
                </div>
                <p className="mt-3 whitespace-pre-line">{request.message}</p>
                <div className="mt-5 flex flex-wrap gap-3 border-t border-border pt-5">
                  <a href={`mailto:${email}?subject=${encodeURIComponent(`Re: ${request.subject}`)}`} className={button}>
                    Reply by email
                  </a>
                  <form action={resolveSupportRequest.bind(null, request.id)}>
                    <button type="submit" className={buttonQuiet}>
                      Mark as done
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {removed.length > 0 && (
        <section>
          <SectionHeading title="Jobs taken down" count={removed.length} />
          <ul className="space-y-3">
            {removed.map((posting) => (
              <li key={posting.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <div>
                  <h3 className="font-sans text-base font-semibold tracking-normal">{posting.title}</h3>
                  <p className="text-sm text-muted">
                    {posting.companyName}
                    {posting.reason && ` · ${posting.reason}`}
                  </p>
                </div>
                <form action={restoreJob.bind(null, posting.id)}>
                  <button type="submit" className={buttonQuiet}>
                    Restore
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

    </div>
  );
}
