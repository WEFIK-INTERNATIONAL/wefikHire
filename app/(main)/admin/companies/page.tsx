import { count, desc, eq, ilike, or } from "drizzle-orm";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { buttonQuiet, card, input, inputInline, link } from "@/components/styles";
import { Badge, CompanyAvatar, EmptyState, Field, Options, PageHeading, VerifiedBadge } from "@/components/ui";
import { company, job } from "@/db/schema";
import { restoreCompany, setCompanyVerification, suspendCompany } from "@/lib/admin-actions";
import { db } from "@/lib/db";
import { firstParam, formatDate } from "@/lib/format";
import { likePattern } from "@/lib/jobs";
import { requireAdmin } from "@/lib/session";
import { COMPANY_TYPE, VERIFICATION } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Companies", robots: { index: false } };

export default function AdminCompaniesPage(props: PageProps<"/admin/companies">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/admin/companies">) {
  await requireAdmin();
  const q = firstParam((await searchParams).q)?.trim().slice(0, 100);
  const companies = await db
    .select({ company, jobs: count(job.id) })
    .from(company)
    .leftJoin(job, eq(job.companyId, company.id))
    .where(q ? or(ilike(company.name, likePattern(q)), ilike(company.city, likePattern(q))) : undefined)
    .groupBy(company.id)
    .orderBy(desc(company.createdAt))
    .limit(50);

  return (
    <>
      <PageHeading title="Companies" />
      <Form action="/admin/companies" className={`${card} mb-6 flex flex-wrap items-end gap-3 p-4`}>
        <Field label="Name or city" className="min-w-56 flex-1">
          <input name="q" defaultValue={q} className={input} />
        </Field>
        <button type="submit" className={buttonQuiet}>
          Search
        </button>
      </Form>
      {companies.length === 0 ? (
        <EmptyState>No company matches.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {companies.map(({ company: item, jobs }) => (
            <li key={item.id} className={`${card} flex flex-wrap items-center gap-4 p-4`}>
              <CompanyAvatar name={item.name} logo={item.logoKey} />
              <div className="min-w-0 flex-1 basis-56">
                <h2 className="flex flex-wrap items-center gap-2 font-sans text-base font-semibold tracking-normal">
                  {item.suspendedAt ? (
                    item.name
                  ) : (
                    <Link href={`/companies/${item.slug}`} className={link}>
                      {item.name}
                    </Link>
                  )}
                  <VerifiedBadge level={item.verification} />
                  {item.suspendedAt && <Badge tone="danger">Suspended</Badge>}
                </h2>
                <p className="text-sm text-muted">
                  {COMPANY_TYPE[item.type]} · {item.city} · {jobs} {jobs === 1 ? "job" : "jobs"} · Joined {formatDate(item.createdAt)}
                  {item.suspendedReason && ` · ${item.suspendedReason}`}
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
      )}
    </>
  );
}
