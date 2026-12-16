import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { link } from "@/components/styles";
import { EmptyState, JobList, VerifiedBadge } from "@/components/ui";
import { isHttpUrl } from "@/lib/format";
import { getCompanyBySlug, searchJobs } from "@/lib/jobs";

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
      <header className="mb-8">
        <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold sm:text-4xl">
          {company.name}
          <VerifiedBadge level={company.verification} />
        </h1>
        <p className="mt-2 text-muted">{company.city}</p>
        {company.about && <p className="mt-4 max-w-3xl whitespace-pre-line leading-relaxed">{company.about}</p>}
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
