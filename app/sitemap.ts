import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";
import { getSitemapEntries } from "@/lib/jobs";

// Only open jobs are listed, so closed and expired vacancies drop out of the sitemap on their own.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { jobs, companies } = await getSitemapEntries();
  return [
    { url: SITE_URL, changeFrequency: "hourly" },
    { url: `${SITE_URL}/jobs`, changeFrequency: "hourly" },
    ...jobs.map((job) => ({ url: `${SITE_URL}/jobs/${job.slug}`, lastModified: job.updatedAt })),
    ...companies.map((company) => ({ url: `${SITE_URL}/companies/${company.slug}` })),
  ];
}
