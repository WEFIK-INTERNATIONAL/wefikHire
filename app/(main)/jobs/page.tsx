import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { Icon } from "@/components/icons";
import { button, buttonQuiet, card, input, link } from "@/components/styles";
import { EmptyState, Field, JobList, Options, PageHeading } from "@/components/ui";
import { alertLabel, cleanAlert } from "@/lib/alert-filters";
import { saveAlert } from "@/lib/candidate-actions";
import { firstParam, slugify } from "@/lib/format";
import { type JobFilters, searchJobs } from "@/lib/jobs";
import { EDUCATION, EMPLOYMENT_TYPE, INDUSTRIES, SHIFT, WORK_ARRANGEMENT, WORK_CATEGORY } from "@/lib/taxonomy";

type Props = PageProps<"/jobs">;

const SORT = { newest: "Newest first", pay: "Highest pay first" };
const EXPERIENCE: Record<string, string> = { 0: "Fresher", 1: "1 year", 2: "2 years", 3: "3 years", 5: "5 years", 10: "10 years or more" };
const POSTED: Record<string, string> = { 1: "Last 24 hours", 3: "Last 3 days", 7: "Last 7 days" };
const PAY = [10000, 15000, 20000, 30000, 50000];

async function readFilters(searchParams: Props["searchParams"]): Promise<JobFilters> {
  const params = await searchParams;
  const number = (name: string) => {
    const value = firstParam(params[name]);
    return value && Number.isFinite(Number(value)) ? Number(value) : undefined;
  };
  return {
    q: firstParam(params.q),
    city: firstParam(params.city),
    type: firstParam(params.type),
    arrangement: firstParam(params.arrangement),
    category: firstParam(params.category),
    industry: firstParam(params.industry),
    company: firstParam(params.company),
    education: firstParam(params.education),
    shift: firstParam(params.shift),
    minPay: number("minPay") || undefined,
    // "fresher=1" is the older form of "experience=0"; links using it keep working.
    experience: number("experience") ?? (firstParam(params.fresher) === "1" ? 0 : undefined),
    postedWithin: number("postedWithin") || undefined,
    sort: firstParam(params.sort) === "pay" ? "pay" : undefined,
    page: number("page") || 1,
  };
}

const heading = ({ q, city }: JobFilters) => [q, "Jobs", city && `in ${city}`].filter(Boolean).join(" ");

/** The same search with some parts changed. Changing anything but the page starts again from page 1. */
function searchHref(filters: JobFilters, patch: Partial<JobFilters>) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries({ ...filters, page: 1, ...patch })) {
    if (value === undefined || value === "" || (name === "page" && value === 1)) continue;
    query.set(name, String(value));
  }
  return query.size ? `/jobs?${query}` : "/jobs";
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filters = await readFilters(searchParams);
  // A search for a city alone is that city's landing page; any other filter makes it a plain search.
  const others = { ...filters, city: undefined, page: undefined };
  const citySlug = filters.city && Object.values(others).every((value) => value === undefined) ? slugify(filters.city) : "";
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

  const name = (labels: Record<string, string>, value?: string) => (value && Object.hasOwn(labels, value) ? labels[value] : undefined);
  // Every filter in use, as a label and the one thing to clear. Shown as removable chips.
  const inUse = (
    [
      ["q", filters.q],
      ["city", filters.city],
      ["type", name(EMPLOYMENT_TYPE, filters.type)],
      ["arrangement", name(WORK_ARRANGEMENT, filters.arrangement)],
      ["category", name(WORK_CATEGORY, filters.category)],
      ["industry", INDUSTRIES.find((item) => item === filters.industry)],
      ["shift", name(SHIFT, filters.shift)],
      ["education", name(EDUCATION, filters.education) && `Education: ${name(EDUCATION, filters.education)}`],
      ["experience", filters.experience != null ? `Experience: ${EXPERIENCE[filters.experience] ?? `${filters.experience} years`}` : undefined],
      ["minPay", filters.minPay && `₹${filters.minPay.toLocaleString("en-IN")}+ a month`],
      ["postedWithin", filters.postedWithin && (POSTED[filters.postedWithin] ?? `Last ${filters.postedWithin} days`)],
      ["company", filters.company && "One company"],
    ] as [keyof JobFilters, string | undefined][]
  ).filter(([, label]) => label);
  const moreInUse = inUse.some(([field]) => !["q", "city", "company"].includes(field));
  const alert = cleanAlert(filters);

  return (
    <>
      <PageHeading title={heading(filters)} />

      {/* Keyed by the filters so the fields reset when a link changes them. */}
      <Form key={JSON.stringify(filters)} action="/jobs" className={`${card} mb-5 space-y-4 p-4 sm:p-5`}>
        {filters.company && <input type="hidden" name="company" value={filters.company} />}
        {filters.sort && <input type="hidden" name="sort" value={filters.sort} />}
        <div className="grid gap-4 sm:grid-cols-[1fr_16rem_auto] sm:items-end">
          <Field label="Job title, skill or company">
            <input name="q" defaultValue={filters.q} placeholder="e.g. delivery, accountant" className={input} />
          </Field>
          <Field label="City, area or PIN code">
            <input name="city" defaultValue={filters.city} placeholder="e.g. Kolkata or 700091" className={input} />
          </Field>
          <button type="submit" className={button}>
            <Icon name="search" className="size-4" />
            Search
          </button>
        </div>
        {/* Only the two most useful filters show first; the rest stay one tap away. */}
        <details open={moreInUse}>
          <summary className="min-h-11 cursor-pointer content-center font-medium text-brand">More filters</summary>
          <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
            <Field label="Industry">
              <select name="industry" defaultValue={filters.industry ?? ""} className={input}>
                <option value="">Any</option>
                {INDUSTRIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="My experience">
              <select name="experience" defaultValue={filters.experience ?? ""} className={input}>
                <option value="">Any</option>
                <Options labels={EXPERIENCE} />
              </select>
            </Field>
            <Field label="My education">
              <select name="education" defaultValue={filters.education ?? ""} className={input}>
                <option value="">Any</option>
                <Options labels={{ ...EDUCATION, none: "Below 10th" }} />
              </select>
            </Field>
            <Field label="Shift">
              <select name="shift" defaultValue={filters.shift ?? ""} className={input}>
                <option value="">Any</option>
                <Options labels={SHIFT} />
              </select>
            </Field>
            <Field label="Pay at least">
              <select name="minPay" defaultValue={filters.minPay ?? ""} className={input}>
                <option value="">Any pay</option>
                {PAY.map((amount) => (
                  <option key={amount} value={amount}>
                    ₹{amount.toLocaleString("en-IN")} a month
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Posted">
              <select name="postedWithin" defaultValue={filters.postedWithin ?? ""} className={input}>
                <option value="">Any time</option>
                <Options labels={POSTED} />
              </select>
            </Field>
            <Field label="Work category">
              <select name="category" defaultValue={filters.category ?? ""} className={input}>
                <option value="">Any</option>
                <Options labels={WORK_CATEGORY} />
              </select>
            </Field>
          </div>
          <button type="submit" className={`${buttonQuiet} mt-4`}>
            Show jobs
          </button>
        </details>
      </Form>

      {inUse.length > 0 && (
        <ul aria-label="Filters in use" className="mb-5 flex flex-wrap items-center gap-2">
          {inUse.map(([field, label]) => (
            <li key={field}>
              <Link href={searchHref(filters, { [field]: undefined })} className={`${buttonQuiet} min-h-9 gap-1.5 px-3.5 text-sm`}>
                {label}
                <Icon name="close" className="size-3.5 text-muted" />
                <span className="sr-only">(remove)</span>
              </Link>
            </li>
          ))}
          <li>
            <Link href="/jobs" className={`${link} px-2 text-sm`}>
              Clear all
            </Link>
          </li>
        </ul>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Sorted by{" "}
          {Object.entries(SORT).map(([value, label], index) => {
            const active = (filters.sort ?? "newest") === value;
            return (
              <span key={value}>
                {index > 0 && " · "}
                {active ? (
                  <strong className="text-foreground">{label.toLowerCase()}</strong>
                ) : (
                  <Link href={searchHref(filters, { sort: value === "pay" ? "pay" : undefined })} className={link}>
                    {label.toLowerCase()}
                  </Link>
                )}
              </span>
            );
          })}
        </p>
        {Object.keys(alert).length > 0 && (
          <form action={saveAlert}>
            {Object.entries(alert).map(([field, value]) => (
              <input key={field} type="hidden" name={field} value={String(value)} />
            ))}
            <button type="submit" title={alertLabel(alert)} className={`${buttonQuiet} text-sm`}>
              <Icon name="bell" className="size-4" />
              Alert me about new ones
            </button>
          </form>
        )}
      </div>

      {jobs.length > 0 ? (
        <JobList jobs={jobs} />
      ) : (
        <EmptyState>
          No open jobs match this search. Remove a filter, or{" "}
          <Link href="/jobs" className={link}>
            see every job
          </Link>
          .
        </EmptyState>
      )}

      {(page > 1 || hasNext) && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={searchHref(filters, { page: page - 1 })} className={buttonQuiet}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">Page {page}</span>
          {hasNext ? (
            <Link href={searchHref(filters, { page: page + 1 })} className={buttonQuiet}>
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
