import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import Form from "next/form";
import Link from "next/link";
import { button, buttonQuiet, card, input, link } from "@/components/styles";
import { EmptyState, Field, JobList, Options, PageHeading } from "@/components/ui";
import { firstParam, slugify } from "@/lib/format";
import { type JobFilters, searchJobs } from "@/lib/jobs";
import { EMPLOYMENT_TYPE, INDUSTRIES, WORK_ARRANGEMENT, WORK_CATEGORY } from "@/lib/taxonomy";

type Props = PageProps<"/jobs">;

async function readFilters(searchParams: Props["searchParams"]): Promise<JobFilters> {
  const params = await searchParams;
  return {
    q: firstParam(params.q),
    city: firstParam(params.city),
    type: firstParam(params.type),
    arrangement: firstParam(params.arrangement),
    category: firstParam(params.category),
    industry: firstParam(params.industry),
    company: firstParam(params.company),
    minPay: Number(firstParam(params.minPay)) || undefined,
    fresher: firstParam(params.fresher) === "1" || undefined,
    postedWithin: Number(firstParam(params.postedWithin)) || undefined,
    page: Number(firstParam(params.page)) || 1,
  };
}

const heading = ({ q, city }: JobFilters) => [q, "Jobs", city && `in ${city}`].filter(Boolean).join(" ");

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filters = await readFilters(searchParams);
  // A search for a city alone is that city's landing page; any other filter makes it a plain search.
  const others = { ...filters, city: undefined, page: undefined };
  const citySlug = filters.city && Object.values(others).every((value) => !value) ? slugify(filters.city) : "";
  return {
    title: heading(filters),
    // Filtered views point at one canonical page so a job is not indexed again under every filter:
    // the city landing page for a city-only search, the main listing for everything else.
    alternates: { canonical: citySlug ? `/jobs/in/${citySlug}` : "/jobs" },
  };
}

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function JobsPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: Props) {
  const filters = await readFilters(searchParams);
  const { jobs, hasNext, page } = await searchJobs(filters);
  const moreFiltersInUse = Boolean(
    filters.type || filters.arrangement || filters.category || filters.industry || filters.minPay || filters.fresher || filters.postedWithin,
  );

  const pageHref = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...filters, page: target })) {
      if (value && value !== 1) query.set(key, String(value));
    }
    return query.size ? `/jobs?${query}` : "/jobs";
  };

  return (
    <>
      <PageHeading title={heading(filters)} />

      {/* Keyed by the filters so the fields reset when a link changes them. */}
      <Form key={JSON.stringify(filters)} action="/jobs" className={`${card} mb-6 space-y-4 p-4 sm:p-5`}>
        {filters.company && <input type="hidden" name="company" value={filters.company} />}
        <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
          <Field label="Job title, skill or company">
            <input name="q" defaultValue={filters.q} className={input} />
          </Field>
          <Field label="City">
            <input name="city" defaultValue={filters.city} className={input} />
          </Field>
        </div>
        {/* Only the two most useful filters show first; the rest stay one tap away. */}
        <details open={moreFiltersInUse}>
          <summary className="min-h-11 cursor-pointer content-center font-medium text-brand">More filters</summary>
          <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Employment type">
              <select name="type" defaultValue={filters.type ?? ""} className={input}>
                <option value="">Any</option>
                <Options labels={EMPLOYMENT_TYPE} />
              </select>
            </Field>
            <Field label="Work arrangement">
              <select name="arrangement" defaultValue={filters.arrangement ?? ""} className={input}>
                <option value="">Any</option>
                <Options labels={WORK_ARRANGEMENT} />
              </select>
            </Field>
            <Field label="Work category">
              <select name="category" defaultValue={filters.category ?? ""} className={input}>
                <option value="">Any</option>
                <Options labels={WORK_CATEGORY} />
              </select>
            </Field>
            <Field label="Industry">
              <select name="industry" defaultValue={filters.industry ?? ""} className={input}>
                <option value="">Any</option>
                {INDUSTRIES.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </Field>
            <Field label="Pay at least">
              <select name="minPay" defaultValue={filters.minPay ?? ""} className={input}>
                <option value="">Any pay</option>
                {[10000, 15000, 20000, 30000, 50000].map((amount) => (
                  <option key={amount} value={amount}>
                    ₹{amount.toLocaleString("en-IN")} a month
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Posted">
              <select name="postedWithin" defaultValue={filters.postedWithin ?? ""} className={input}>
                <option value="">Any time</option>
                <option value="1">Last 24 hours</option>
                <option value="3">Last 3 days</option>
                <option value="7">Last 7 days</option>
              </select>
            </Field>
            <label className="flex min-h-11 items-center gap-3 self-end">
              <input type="checkbox" name="fresher" value="1" defaultChecked={Boolean(filters.fresher)} className="size-5 accent-brand" />
              Freshers can apply
            </label>
          </div>
        </details>
        <button type="submit" className={button}>
          Search
        </button>
      </Form>

      {jobs.length > 0 ? (
        <JobList jobs={jobs} />
      ) : (
        <EmptyState>
          No open jobs match this search.{" "}
          <Link href="/jobs" className={link}>
            Clear the filters
          </Link>{" "}
          to see every job.
        </EmptyState>
      )}

      {(page > 1 || hasNext) && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={buttonQuiet}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">Page {page}</span>
          {hasNext ? (
            <Link href={pageHref(page + 1)} className={buttonQuiet}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
