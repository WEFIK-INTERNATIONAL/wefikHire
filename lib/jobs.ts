import { and, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { company, job } from "@/db/schema";
import { db } from "@/lib/db";
import { JOB_KINDS, countKinds } from "@/lib/kinds";
import { EDUCATION, EMPLOYMENT_TYPE, INDUSTRIES, SHIFT, WORK_ARRANGEMENT, WORK_CATEGORY, keys, known } from "@/lib/taxonomy";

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

/** A city or kind of work needs this many open jobs before its page is offered to search engines. */
export const MIN_JOBS_FOR_LANDING_PAGE = 3;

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
  education: job.education,
  skills: job.skills,
  vacancies: job.vacancies,
  publishedAt: job.publishedAt,
  companyName: company.name,
  companySlug: company.slug,
  companyLogo: company.logoKey,
  verification: company.verification,
};

export type JobListing = Awaited<ReturnType<typeof searchJobs>>["jobs"][number];

export type JobFilters = {
  q?: string;
  /** A city, an area within one, or a 6-digit PIN code. */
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
  /** The years of experience a person has: jobs asking for more are left out. 0 means fresher. */
  experience?: number;
  /** The education a person has: jobs asking for more are left out. */
  education?: string;
  shift?: string;
  /** Only jobs posted within this many days. */
  postedWithin?: number;
  /** Newest first unless "pay", which puts the best public pay first. */
  sort?: string;
  page?: number;
};

/** Text typed by a person as a "contains" pattern, with the wildcards in it taken literally. */
export const likePattern = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;

/**
 * The rules a set of filters stands for. Shared by search and by job alerts, so an alert finds exactly
 * what the same search would. Filters come from the URL: unknown values are dropped before Postgres.
 * Queries using this must join `company`.
 */
export function jobConditions(filters: JobFilters) {
  const q = filters.q?.trim().slice(0, 100);
  const place = filters.city?.trim().slice(0, 80);
  const type = known(EMPLOYMENT_TYPE, filters.type);
  const arrangement = known(WORK_ARRANGEMENT, filters.arrangement);
  const category = known(WORK_CATEGORY, filters.category);
  const shift = known(SHIFT, filters.shift);
  const education = known(EDUCATION, filters.education);
  const industry = INDUSTRIES.find((name) => name === filters.industry);
  const minPay = filters.minPay && filters.minPay > 0 ? Math.min(Math.trunc(filters.minPay), 10_000_000) : undefined;
  const postedWithin = filters.postedWithin && filters.postedWithin > 0 ? Math.min(Math.trunc(filters.postedWithin), 90) : undefined;
  const experience = filters.experience != null && filters.experience >= 0 ? Math.min(Math.trunc(filters.experience), 60) : undefined;

  return and(
    isLive,
    q
      ? or(
          // Same expression as job_search_idx so Postgres can use the GIN index.
          sql`to_tsvector('english', ${job.title} || ' ' || ${job.description}) @@ websearch_to_tsquery('english', ${q})`,
          ilike(job.title, likePattern(q)),
          ilike(company.name, likePattern(q)),
        )
      : undefined,
    place ? or(sql`lower(${job.city}) = lower(${place})`, eq(job.pincode, place), ilike(job.area, likePattern(place))) : undefined,
    filters.citySlug ? sql`${citySlug} = ${filters.citySlug.slice(0, 80)}` : undefined,
    type && eq(job.employmentType, type),
    arrangement && eq(job.workArrangement, arrangement),
    category && eq(job.workCategory, category),
    industry && eq(job.industry, industry),
    shift && eq(job.shift, shift),
    // EDUCATION lists its levels lowest first, so everything up to the person's own level is within reach.
    education && inArray(job.education, keys(EDUCATION).slice(0, keys(EDUCATION).indexOf(education) + 1)),
    filters.company ? eq(company.slug, filters.company) : undefined,
    // Private pay is never used to match, or the filter would reveal it.
    minPay ? and(eq(job.salaryPublic, true), gte(monthlyPay, minPay)) : undefined,
    experience != null ? lte(job.experienceMin, experience) : undefined,
    postedWithin ? sql`${job.publishedAt} > now() - make_interval(days => ${postedWithin})` : undefined,
  );
}

export async function searchJobs(filters: JobFilters = {}) {
  "use cache";
  cacheLife("minutes");
  cacheTag("jobs");

  const page = Math.min(Math.max(1, Math.trunc(filters.page ?? 1) || 1), 500);
  const rows = await db
    .select(listing)
    .from(job)
    .innerJoin(company, eq(company.id, job.companyId))
    .where(jobConditions(filters))
    .orderBy(
      // Jobs with private pay sort as if they had none, so their place in the list gives nothing away.
      ...(filters.sort === "pay" ? [sql`case when ${job.salaryPublic} then ${monthlyPay} end desc nulls last`] : []),
      desc(job.publishedAt),
    )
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

/** Kinds of work with open jobs, busiest first, with the address of each one's page. */
export async function getKinds() {
  "use cache";
  cacheLife("hours");
  cacheTag("jobs");

  const fresher = sql<boolean>`${job.experienceMin} = 0`;
  const groups = await db
    .select({ type: job.employmentType, arrangement: job.workArrangement, industry: job.industry, fresher, jobs: sql<number>`count(*)::int` })
    .from(job)
    .where(isLive)
    .groupBy(job.employmentType, job.workArrangement, job.industry, fresher);
  return [...countKinds(groups)]
    .map(([slug, jobs]) => ({ slug, jobs, title: JOB_KINDS.get(slug)!.title }))
    .sort((a, b) => b.jobs - a.jobs);
}

/** Companies with at least one open job, busiest first. */
export async function getHiringCompanies() {
  "use cache";
  cacheLife("hours");
  cacheTag("jobs");

  // ponytail: the first 200. Add paging and a search box when more companies than that are hiring at once.
  return db
    .select({ slug: company.slug, name: company.name, city: company.city, logo: company.logoKey, verification: company.verification, jobs: sql<number>`count(*)::int` })
    .from(company)
    .innerJoin(job, eq(job.companyId, company.id))
    .where(isLive)
    .groupBy(company.id)
    .orderBy(desc(sql`count(*)`), company.name)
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
  const cities = (await getCities()).filter((city) => city.jobs >= MIN_JOBS_FOR_LANDING_PAGE);
  const kinds = (await getKinds()).filter((kind) => kind.jobs >= MIN_JOBS_FOR_LANDING_PAGE);
  return { jobs, companies, cities, kinds };
}
