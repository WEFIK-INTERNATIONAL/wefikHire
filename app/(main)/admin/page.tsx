import { desc, eq, isNotNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { button, buttonQuiet, card, input, inputInline, link } from "@/components/styles";
import { Badge, EmptyState, Options, PageHeading, VerifiedBadge } from "@/components/ui";
import { auditLog, company, job, jobReport, user, verificationRequest } from "@/db/schema";
import {
  resolveReport,
  restoreCompany,
  restoreJob,
  reviewVerification,
  setCompanyVerification,
  suspendCompany,
} from "@/lib/admin-actions";
import { db } from "@/lib/db";
import { formatDate, isHttpUrl } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { COMPANY_TYPE, REPORT_REASON, VERIFICATION } from "@/lib/taxonomy";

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

  const [requests, reports, removed, companies, activity] = await Promise.all([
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
    db.select().from(company).orderBy(desc(company.createdAt)).limit(50),
    db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(30),
  ]);

  return (
    <div className="space-y-14">
      <PageHeading title="Admin" />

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

      <section>
        <SectionHeading title="Companies" count={companies.length} />
        <ul className="space-y-3">
          {companies.map((item) => (
            <li key={item.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
              <div>
                <h3 className="flex flex-wrap items-center gap-2 font-sans text-base font-semibold tracking-normal">
                  <Link href={`/companies/${item.slug}`} className={link}>
                    {item.name}
                  </Link>
                  <VerifiedBadge level={item.verification} />
                  {item.suspendedAt && <Badge tone="danger">Suspended</Badge>}
                </h3>
                <p className="text-sm text-muted">
                  {COMPANY_TYPE[item.type]} · {item.city} · Joined {formatDate(item.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <form action={setCompanyVerification.bind(null, item.id)} className="flex gap-2">
                  <select name="level" defaultValue={item.verification} aria-label={`Verification level for ${item.name}`} className={inputInline}>
                    <Options labels={VERIFICATION} />
                  </select>
                  <button type="submit" className={buttonQuiet}>
                    Set
                  </button>
                </form>
                {item.suspendedAt ? (
                  <form action={restoreCompany.bind(null, item.id)}>
                    <button type="submit" className={buttonQuiet}>
                      Lift suspension
                    </button>
                  </form>
                ) : (
                  <form action={suspendCompany.bind(null, item.id)} className="flex gap-2">
                    <input name="reason" required maxLength={500} placeholder="Reason" aria-label={`Reason for suspending ${item.name}`} className={`${inputInline} w-40`} />
                    <button
                      type="submit"
                      className="min-h-11 rounded-full border border-danger px-4 font-medium text-danger hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      Suspend
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <SectionHeading title="Recent staff activity" count={activity.length} />
        {activity.length === 0 ? (
          <EmptyState>Nothing recorded yet.</EmptyState>
        ) : (
          <ul className={`${card} divide-y divide-border`}>
            {activity.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <span>
                  <strong>{entry.actorName}</strong> · {entry.action} · {entry.target}
                  {entry.detail && <span className="text-muted"> · {entry.detail}</span>}
                </span>
                <span className="text-muted">{formatDate(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
