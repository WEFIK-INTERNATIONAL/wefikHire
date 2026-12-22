import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { ActionForm } from "@/components/action-form";
import { CompanyFields } from "@/components/company-fields";
import { buttonDanger, card, input, link } from "@/components/styles";
import { CompanyAvatar, Field, Notice, PageHeading, VerifiedBadge } from "@/components/ui";
import { removeLogo, updateCompany } from "@/lib/employer-actions";
import { SITE_URL, firstParam } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";
import { TEAM_ADMIN_ROLES } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Company", robots: { index: false } };

export default function CompanySettingsPage(props: PageProps<"/employer/company">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/employer/company">) {
  const { company, role } = await requireWorkspace();
  const canEdit = TEAM_ADMIN_ROLES.includes(role);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeading title="Company">
        <Link href={`/companies/${company.slug}`} className={link}>
          View careers page
        </Link>
      </PageHeading>
      {firstParam((await searchParams).saved) && <Notice>Your company details are saved.</Notice>}

      <section className={`${card} p-5 sm:p-8`}>
        <div className="mb-6 flex flex-wrap items-center gap-4">
          <CompanyAvatar name={company.name} logo={company.logoKey} size="size-16 text-2xl" />
          <div>
            <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              {company.name}
              <VerifiedBadge level={company.verification} />
            </p>
            {company.verification === "unverified" && (
              <Link href="/employer/verification" className={`${link} text-sm`}>
                Get verified
              </Link>
            )}
          </div>
          {canEdit && company.logoKey && (
            <form action={removeLogo} className="ml-auto">
              <button type="submit" className={buttonDanger}>
                Remove logo
              </button>
            </form>
          )}
        </div>
        {canEdit ? (
          <ActionForm action={updateCompany} submitLabel="Save changes">
            <Field label={company.logoKey ? "Replace the logo" : "Logo (optional)"} hint="PNG, JPG or WebP, up to 1 MB. A square image looks best.">
              <input
                name="logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className={`${input} file:mr-3 file:rounded-full file:border-0 file:bg-subtle file:px-3 file:py-1.5 file:text-sm file:font-medium`}
              />
            </Field>
            <CompanyFields existing={company} />
          </ActionForm>
        ) : (
          <p className="text-muted">Only the company owner can change these details.</p>
        )}
      </section>

      <section className={`${card} mt-6 p-5 sm:p-8`}>
        <h2 className="text-xl font-semibold">Show your jobs on your own website</h2>
        <p className="mt-2 text-muted">
          Paste this where the jobs should appear. It works on any website and stays up to date by itself.
        </p>
        {/* select-all: one tap selects the whole snippet, ready to copy. */}
        <pre tabIndex={0} aria-label="Code for your website" role="region" className="mt-4 select-all overflow-x-auto rounded-xl bg-subtle p-4 text-sm">
          <code>{`<div data-hiring-board data-company="${company.slug}"></div>\n<script src="${SITE_URL}/embed/v1/widget.js" defer></script>`}</code>
        </pre>
        <p className="mt-4 text-sm text-muted">
          For developers:{" "}
          <a href={`/api/v1/companies/${company.slug}/jobs`} className={link}>
            your open jobs as JSON
          </a>
        </p>
      </section>
    </div>
  );
}
