import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { card, link } from "@/components/styles";
import { CompanyAvatar, EmptyState, JobList, VerifiedBadge } from "@/components/ui";
import { isHttpUrl } from "@/lib/format";
import { getCompanyBySlug, searchJobs } from "@/lib/jobs";
import { COMPANY_TYPE } from "@/lib/taxonomy";

type Props = PageProps<"/companies/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const company = await getCompanyBySlug((await params).slug);
  if (!company || company.suspendedAt) return { title: "Company not found", robots: { index: false } };
  return {
    title: `Jobs at ${company.name}`,
    description: company.about?.slice(0, 155) ?? `Open jobs at ${company.name} in ${company.city}.`,
    alternates: { canonical: `/companies/${company.slug}` },
  };
}

/** The company's hosted careers page: who they are and every job they have open. */
// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function CompanyPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  if (!company || company.suspendedAt) notFound();
  const { jobs, hasNext } = await searchJobs({ company: slug });

  return (
    <>
      <header className={`${card} mb-10 p-6 sm:p-8`}>
        <div className="flex flex-wrap items-center gap-5">
          <CompanyAvatar name={company.name} logo={company.logoKey} size="size-20 text-3xl" />
          <div className="min-w-0 flex-1 basis-56">
            <h1 className="flex flex-wrap items-center gap-3 text-3xl font-semibold sm:text-4xl">
              {company.name}
              <VerifiedBadge level={company.verification} />
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-muted">
              <Icon name="pin" className="size-4" />
              {company.city} · {COMPANY_TYPE[company.type]}
            </p>
          </div>
        </div>
        {company.about && <p className="mt-6 max-w-3xl whitespace-pre-line leading-relaxed">{company.about}</p>}
        {company.website && isHttpUrl(company.website) && (
          <p className="mt-3">
            <a href={company.website} rel="noopener noreferrer nofollow" className={link}>
              Visit website
            </a>
          </p>
        )}
      </header>

      <h2 className="mb-4 text-xl font-semibold sm:text-2xl">Open jobs</h2>
      {jobs.length > 0 ? <JobList jobs={jobs} /> : <EmptyState>No open jobs right now. Check back soon.</EmptyState>}
      {hasNext && (
        <p className="mt-4">
          <Link href={`/jobs?company=${company.slug}`} className={link}>
            See all jobs at {company.name}
          </Link>
        </p>
      )}
    </>
  );
}
