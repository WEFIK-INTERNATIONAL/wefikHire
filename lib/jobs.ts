import { and, desc, eq, gte, ilike, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { company, job } from "@/db/schema";
import { db } from "@/lib/db";
import { EMPLOYMENT_TYPE, INDUSTRIES, WORK_ARRANGEMENT, WORK_CATEGORY } from "@/lib/taxonomy";

export const PAGE_SIZE = 20;

/**
 * Published and not past its deadline. The single definition of "open" shared by
 * listings, the sitemap, the public API, structured data and the apply action.
 */
export const isLive = sql<boolean>`(${job.status} = 'published' and ${job.suspendedAt} is null and (${job.expiresAt} is null or ${job.expiresAt} > now()))`;

/** "New Delhi" -> "new-delhi", computed in SQL so it matches lib/format.ts slugify for city names. */
const citySlug = sql<string>`trim(both '-' from lower(regexp_replace(${job.city}, '[^a-zA-Z0-9]+', '-', 'g')))`;

/**
 * A job's top pay as a rough monthly figure, so jobs paid by the hour, day or year can be compared.
 * ponytail: fixed multipliers (26 working days, 8 hours a day). Good enough for a filter; replace with
 * the job's own hours and days if those are ever captured.
 */
const monthlyPay = sql<number>`(coalesce(${job.salaryMax}, ${job.salaryMin}) * case ${job.salaryPeriod} when 'hour' then 208 when 'day' then 26 when 'week' then 4.33 when 'year' then 1.0 / 12 else 1 end)`;

/** A city needs this many open jobs before it gets its own indexable page. */
export const MIN_JOBS_FOR_CITY_PAGE = 3;

const listing = {
  id: job.id,
  slug: job.slug,
  title: job.title,
  city: job.city,
  area: job.area,
  employmentType: job.employmentType,
  workArrangement: job.workArrangement,
  salaryMin: job.salaryMin,
  salaryMax: job.salaryMax,
  salaryPeriod: job.salaryPeriod,
  salaryPublic: job.salaryPublic,
  experienceMin: job.experienceMin,
  vacancies: job.vacancies,
  publishedAt: job.publishedAt,
  companyName: company.name,
  companySlug: company.slug,
  verification: company.verification,
};

export type JobListing = Awaited<ReturnType<typeof searchJobs>>["jobs"][number];

export type JobFilters = {
  q?: string;
  city?: string;
  /** URL form of a city, used by the /jobs/in/[city] landing pages. */
  citySlug?: string;
  type?: string;
  arrangement?: string;
  category?: string;
  industry?: string;
  company?: string;
  /** Pay of at least this many rupees a month, compared on an approximate monthly figure. */
  minPay?: number;
  /** Only jobs that need no experience. */
  fresher?: boolean;
  /** Only jobs posted within this many days. */
  postedWithin?: number;
  page?: number;
};

// Filters arrive from the URL. Unknown enum values are dropped instead of reaching Postgres.
const known = <T extends object>(labels: T, value?: string) =>
  value && value in labels ? (value as keyof T & string) : undefined;

const likePattern = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;

export async function searchJobs(filters: JobFilters = {}) {
  "use cache";
  cacheLife("minutes");
  cacheTag("jobs");

  const page = Math.min(Math.max(1, Math.trunc(filters.page ?? 1) || 1), 500);
  const q = filters.q?.trim().slice(0, 100);
  const city = filters.city?.trim().slice(0, 80);
  const type = known(EMPLOYMENT_TYPE, filters.type);
  const arrangement = known(WORK_ARRANGEMENT, filters.arrangement);
  const category = known(WORK_CATEGORY, filters.category);
  const industry = INDUSTRIES.find((name) => name === filters.industry);
  const minPay = filters.minPay && filters.minPay > 0 ? Math.min(Math.trunc(filters.minPay), 10_000_000) : undefined;
  const postedWithin = filters.postedWithin && filters.postedWithin > 0 ? Math.min(Math.trunc(filters.postedWithin), 90) : undefined;

  const rows = await db
    .select(listing)
    .from(job)
    .innerJoin(company, eq(company.id, job.companyId))
    .where(
      and(
        isLive,
        q
          ? or(
              // Same expression as job_search_idx so Postgres can use the GIN index.
              sql`to_tsvector('english', ${job.title} || ' ' || ${job.description}) @@ websearch_to_tsquery('english', ${q})`,
              ilike(job.title, likePattern(q)),
              ilike(company.name, likePattern(q)),
            )
          : undefined,
        city ? sql`lower(${job.city}) = lower(${city})` : undefined,
        filters.citySlug ? sql`${citySlug} = ${filters.citySlug.slice(0, 80)}` : undefined,
        type && eq(job.employmentType, type),
        arrangement && eq(job.workArrangement, arrangement),
        category && eq(job.workCategory, category),
        industry && eq(job.industry, industry),
        filters.company ? eq(company.slug, filters.company) : undefined,
        // Private pay is never used to match, or the filter would reveal it.
        minPay ? and(eq(job.salaryPublic, true), gte(monthlyPay, minPay)) : undefined,
        filters.fresher ? eq(job.experienceMin, 0) : undefined,
        postedWithin ? sql`${job.publishedAt} > now() - make_interval(days => ${postedWithin})` : undefined,
      ),
    )
    .orderBy(desc(job.publishedAt))
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE);

  return { jobs: rows.slice(0, PAGE_SIZE), hasNext: rows.length > PAGE_SIZE, page };
}

/**
 * A job as the public may see it. Drafts and jobs taken down by staff are never public; a job that is
 * closed or past its date still has a page, which says it no longer takes applications.
 */
export async function getJobBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`job:${slug}`);

  const [row] = await db
    .select({ job, company, isLive })
    .from(job)
    .innerJoin(company, eq(company.id, job.companyId))
    .where(eq(job.slug, slug))
    .limit(1);
  // Tagged by company too, so a change to the company (such as becoming verified) refreshes its job pages.
  if (row) cacheTag(`company:${row.company.slug}`);
  return row && row.job.status !== "draft" && !row.job.suspendedAt ? row : null;
}

/** Cities with open jobs, busiest first. Powers the city links and decides which cities get a page. */
export async function getCities() {
  "use cache";
  cacheLife("hours");
  cacheTag("jobs");

  return db
    .select({ name: sql<string>`min(${job.city})`, slug: citySlug, jobs: sql<number>`count(*)::int` })
    .from(job)
    .where(isLive)
    .groupBy(citySlug)
    .orderBy(desc(sql`count(*)`))
    .limit(200);
}

export async function getCompanyBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`company:${slug}`);

  const [row] = await db.select().from(company).where(eq(company.slug, slug)).limit(1);
  return row ?? null;
}

export async function getSitemapEntries() {
  "use cache";
  cacheLife("hours");
  cacheTag("jobs");

  // ponytail: one sitemap file holds 50k URLs. Split into a sitemap index before open jobs pass ~45k.
  const jobs = await db
    .select({ slug: job.slug, updatedAt: job.updatedAt })
    .from(job)
    .where(isLive)
    .orderBy(desc(job.publishedAt))
    .limit(45_000);
  const companies = await db
    .selectDistinct({ slug: company.slug })
    .from(company)
    .innerJoin(job, eq(job.companyId, company.id))
    .where(isLive);
  // Only cities with enough jobs to be useful are offered to search engines.
  const cities = (await getCities()).filter((city) => city.jobs >= MIN_JOBS_FOR_CITY_PAGE);
  return { jobs, companies, cities };
}
