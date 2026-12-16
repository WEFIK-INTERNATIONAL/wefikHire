import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { buttonQuiet, eyebrow } from "@/components/styles";
import { JobList } from "@/components/ui";
import { MIN_JOBS_FOR_LANDING_PAGE, getCities, searchJobs } from "@/lib/jobs";

type Props = PageProps<"/jobs/in/[city]">;

/**
 * "Jobs in Kolkata": one indexable page per city. A city page exists only while the city has open jobs,
 * and is offered to search engines only once it has enough of them to be useful (see MIN_JOBS_FOR_LANDING_PAGE).
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city } = await params;
  const { jobs } = await searchJobs({ citySlug: city });
  if (jobs.length === 0) return { title: "Jobs", robots: { index: false } };
  const name = jobs[0].city;
  return {
    title: `Jobs in ${name}`,
    description: `Open jobs in ${name}: full-time, part-time, internships and more. Apply free with one profile.`,
    alternates: { canonical: `/jobs/in/${city}` },
    robots: jobs.length >= MIN_JOBS_FOR_LANDING_PAGE ? undefined : { index: false },
  };
}

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function CityJobsPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { city } = await params;
  const [{ jobs, hasNext }, cities] = await Promise.all([searchJobs({ citySlug: city }), getCities()]);
  if (jobs.length === 0) notFound();
  const name = jobs[0].city;
  const others = cities.filter((other) => other.slug !== city).slice(0, 12);

  return (
    <>
      <p className={eyebrow}>Jobs by city</p>
      <h1 className="mb-8 mt-2 text-3xl font-semibold sm:text-5xl">Jobs in {name}</h1>

      <JobList jobs={jobs} />

      <p className="mt-8">
        <Link href={`/jobs?city=${encodeURIComponent(name)}`} className={buttonQuiet}>
          {hasNext ? `See all jobs in ${name}` : `Search and filter jobs in ${name}`}
        </Link>
      </p>

      {others.length > 0 && (
        <nav aria-label="Other cities" className="mt-14 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Jobs in other cities</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {others.map((other) => (
              <li key={other.slug}>
                <Link href={`/jobs/in/${other.slug}`} className={`${buttonQuiet} min-h-9 px-3.5 text-sm`}>
                  {other.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
