import type { Metadata } from "next";
import Link from "next/link";
import { card, cardHover } from "@/components/styles";
import { CompanyAvatar, EmptyState, PageHeading, VerifiedBadge } from "@/components/ui";
import { getHiringCompanies } from "@/lib/jobs";

export const metadata: Metadata = {
  title: "Companies hiring now",
  description: "Companies with open jobs on wefikHire. See who is hiring and what they offer.",
  alternates: { canonical: "/companies" },
};

// Cached data only, so the whole page is prerendered.
export default async function CompaniesPage() {
  const companies = await getHiringCompanies();
  return (
    <>
      <PageHeading title="Companies hiring now" />
      {companies.length === 0 ? (
        <EmptyState>No company has an open job right now. Check back soon.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((item) => (
            <li key={item.slug} className={`${card} ${cardHover} relative flex items-center gap-4 p-5`}>
              <CompanyAvatar name={item.name} logo={item.logo} size="size-14 text-xl" />
              <div className="min-w-0">
                <h2 className="text-lg font-semibold">
                  <Link href={`/companies/${item.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
                    {item.name}
                  </Link>
                </h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted">
                  {item.city} · {item.jobs} open {item.jobs === 1 ? "job" : "jobs"}
                  <VerifiedBadge level={item.verification} />
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
