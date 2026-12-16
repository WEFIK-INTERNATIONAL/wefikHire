import type { EMPLOYMENT_TYPE, SALARY_PERIOD, WORK_ARRANGEMENT } from "./taxonomy";

// https://developers.google.com/search/docs/appearance/structured-data/job-posting
const GOOGLE_EMPLOYMENT_TYPE: Record<keyof typeof EMPLOYMENT_TYPE, string> = {
  full_time: "FULL_TIME",
  part_time: "PART_TIME",
  internship: "INTERN",
  contract: "CONTRACTOR",
  temporary: "TEMPORARY",
  freelance: "CONTRACTOR",
  seasonal: "TEMPORARY",
  apprenticeship: "OTHER",
  daily_wage: "PER_DIEM",
  volunteer: "VOLUNTEER",
};

type PostingSource = {
  isLive: boolean;
  job: {
    id: string;
    slug: string;
    title: string;
    description: string;
    employmentType: keyof typeof EMPLOYMENT_TYPE;
    workArrangement: keyof typeof WORK_ARRANGEMENT;
    city: string;
    area: string | null;
    pincode: string | null;
    salaryMin: number | null;
    salaryMax: number | null;
    salaryPeriod: keyof typeof SALARY_PERIOD;
    salaryPublic: boolean;
    publishedAt: Date | null;
    expiresAt: Date | null;
  };
  company: { name: string; slug: string; website: string | null; logoKey?: string | null };
};

/**
 * JobPosting structured data for an open job. Returns null once a job is closed or expired:
 * Google requires the markup to disappear with the vacancy.
 */
export function jobPostingJsonLd({ isLive, job, company }: PostingSource, siteUrl: string) {
  if (!isLive) return null;
  const hasSalary = job.salaryPublic && (job.salaryMin != null || job.salaryMax != null);
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description,
    identifier: { "@type": "PropertyValue", name: company.name, value: job.id },
    datePosted: job.publishedAt?.toISOString(),
    validThrough: job.expiresAt?.toISOString(),
    employmentType: GOOGLE_EMPLOYMENT_TYPE[job.employmentType],
    hiringOrganization: {
      "@type": "Organization",
      name: company.name,
      sameAs: company.website ?? `${siteUrl}/companies/${company.slug}`,
      logo: company.logoKey ? `${siteUrl}/logos/${company.logoKey}` : undefined,
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        streetAddress: job.area ?? undefined,
        addressLocality: job.city,
        postalCode: job.pincode ?? undefined,
        addressCountry: "IN",
      },
    },
    ...(job.workArrangement === "remote" && {
      jobLocationType: "TELECOMMUTE",
      applicantLocationRequirements: { "@type": "Country", name: "India" },
    }),
    ...(hasSalary && {
      baseSalary: {
        "@type": "MonetaryAmount",
        currency: "INR",
        value: {
          "@type": "QuantitativeValue",
          minValue: job.salaryMin ?? job.salaryMax,
          maxValue: job.salaryMax ?? job.salaryMin,
          unitText: job.salaryPeriod.toUpperCase(),
        },
      },
    }),
    directApply: true,
    url: `${siteUrl}/jobs/${job.slug}`,
  };
}

/** Serialise for a <script type="application/ld+json"> tag without letting content close the tag. */
export const jsonLdScript = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
