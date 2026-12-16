import { count, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { CompanyFields } from "@/components/company-fields";
import { Icon } from "@/components/icons";
import { button, buttonQuiet, card, link } from "@/components/styles";
import { Badge, CompanyAvatar, EmptyState, PageHeading, VerifiedBadge } from "@/components/ui";
import { VerifyEmailBanner } from "@/components/verify-banner";
import { application, companyInvitation, company as companyTable, job } from "@/db/schema";
import { db } from "@/lib/db";
import { answerInvitation, createCompany } from "@/lib/employer-actions";
import { formatDate } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { getWorkspace, needsEmailVerification, requireUser } from "@/lib/session";
import { JOB_STATUS, MEMBER_ROLE, WRITE_ROLES } from "@/lib/taxonomy";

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
        <Invitations user={user} />
        <CompanyOnboarding />
      </>
    );
  }
  const { company, role } = workspace;
  const canWrite = WRITE_ROLES.includes(role);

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
          from candidates and you cannot publish new ones. {" "}
          <Link href="/contact" className="underline underline-offset-4">
            Contact us
          </Link>{" "}
          if you think this is a mistake.
        </p>
      )}
      <PageHeading title={company.name}>
        {canWrite && (
          <Link href="/employer/jobs/new" className={button}>
            Post a job
          </Link>
        )}
      </PageHeading>

      <p className="-mt-3 mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <VerifiedBadge level={company.verification} />
        <Link href={`/companies/${company.slug}`} className={link}>
          Your careers page
        </Link>
        <Link href="/employer/company" className={link}>
          Show these jobs on your website
        </Link>
      </p>

      {canWrite && <NextSteps
        steps={[
          { done: Boolean(company.about), label: "Tell candidates about your company", href: "/employer/company" },
          { done: Boolean(company.logoKey), label: "Add your logo", href: "/employer/company" },
          { done: company.verification !== "unverified", label: "Get the Verified badge", href: "/employer/verification" },
          { done: jobs.length > 0, label: "Post your first job", href: "/employer/jobs/new" },
        ]}
      />}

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

/** What is still worth doing for a new employer. Disappears once everything is done. */
function NextSteps({ steps }: { steps: { done: boolean; label: string; href: string }[] }) {
  const left = steps.filter((step) => !step.done);
  if (left.length === 0) return null;
  return (
    <section aria-labelledby="next-steps" className={`${card} mb-8 p-5`}>
      <h2 id="next-steps" className="text-lg font-semibold">
        Finish setting up{" "}
        <span className="font-sans text-sm font-normal text-muted">
          ({steps.length - left.length} of {steps.length} done)
        </span>
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {left.map((step) => (
          <li key={step.label}>
            <Link href={step.href} className={`${buttonQuiet} min-h-9 px-3.5 text-sm`}>
              {step.label}
              <Icon name="arrow" className="size-4 text-brand" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Teams waiting for this person, shown before the set-up form so nobody creates a second company by mistake. */
async function Invitations({ user }: { user: { email: string; emailVerified: boolean } }) {
  const invitations = await db
    .select({
      id: companyInvitation.id,
      role: companyInvitation.role,
      invitedBy: companyInvitation.invitedBy,
      companyName: companyTable.name,
      logo: companyTable.logoKey,
    })
    .from(companyInvitation)
    .innerJoin(companyTable, eq(companyTable.id, companyInvitation.companyId))
    .where(eq(companyInvitation.email, user.email));
  if (invitations.length === 0) return null;
  return (
    <section className="mx-auto mb-12 max-w-xl">
      <h2 className="mb-4 text-2xl font-semibold">You are invited</h2>
      <ul className="space-y-3">
        {invitations.map((item) => (
          <li key={item.id} className={`${card} flex flex-wrap items-center gap-4 p-5`}>
            <CompanyAvatar name={item.companyName} logo={item.logo} />
            <div className="min-w-0 flex-1 basis-48">
              <p className="font-semibold">{item.companyName}</p>
              <p className="text-sm text-muted">
                {item.invitedBy} invited you as {MEMBER_ROLE[item.role]}
              </p>
            </div>
            {needsEmailVerification(user) ? (
              <p className="text-sm text-muted">Confirm your email to accept.</p>
            ) : (
              <form action={answerInvitation.bind(null, item.id)} className="flex flex-wrap gap-2">
                <button type="submit" name="answer" value="accept" className={button}>
                  Join team
                </button>
                <button type="submit" name="answer" value="decline" className={buttonQuiet}>
                  Decline
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CompanyOnboarding() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeading title="Set up your company" />
      <p className="mb-6 text-muted">Tell candidates who is hiring. You can post your first job right after this.</p>
      <ActionForm action={createCompany} submitLabel="Create company">
        <CompanyFields />
      </ActionForm>
    </div>
  );
}
