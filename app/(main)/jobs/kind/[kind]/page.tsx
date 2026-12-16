import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { buttonQuiet, eyebrow } from "@/components/styles";
import { EmptyState, JobList } from "@/components/ui";
import { MIN_JOBS_FOR_LANDING_PAGE, getKinds, searchJobs } from "@/lib/jobs";
import { JOB_KINDS } from "@/lib/kinds";

type Props = PageProps<"/jobs/kind/[kind]">;

/** "Internship jobs", "Retail jobs": one page per kind of work. Offered to search engines once it has enough jobs. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind: slug } = await params;
  const kind = JOB_KINDS.get(slug);
  if (!kind) return { title: "Jobs", robots: { index: false } };
  const jobs = (await getKinds()).find((item) => item.slug === slug)?.jobs ?? 0;
  return {
    title: kind.title,
    description: `${kind.title} across India. Apply free with one profile, with or without a resume.`,
    alternates: { canonical: `/jobs/kind/${slug}` },
    robots: jobs >= MIN_JOBS_FOR_LANDING_PAGE ? undefined : { index: false },
  };
}

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function KindPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { kind: slug } = await params;
  const kind = JOB_KINDS.get(slug);
  if (!kind) notFound();
  const [{ jobs, hasNext }, kinds] = await Promise.all([searchJobs(kind.filters), getKinds()]);
  const search = `/jobs?${new URLSearchParams(Object.entries(kind.filters).map(([name, value]) => [name, String(value)]))}`;
  const others = kinds.filter((item) => item.slug !== slug).slice(0, 14);

  return (
    <>
      <p className={eyebrow}>Jobs by kind of work</p>
      <h1 className="mb-8 mt-2 text-3xl font-semibold sm:text-5xl">{kind.title}</h1>
      {jobs.length > 0 ? <JobList jobs={jobs} /> : <EmptyState>None open right now. New ones are posted every day.</EmptyState>}
      <p className="mt-8">
        <Link href={search} className={buttonQuiet}>
          {hasNext ? "See all, and filter" : "Search, filter or get alerts"}
        </Link>
      </p>
      {others.length > 0 && (
        <nav aria-label="Other kinds of work" className="mt-14 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Other kinds of work</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {others.map((item) => (
              <li key={item.slug}>
                <Link href={`/jobs/kind/${item.slug}`} className={`${buttonQuiet} min-h-9 px-3.5 text-sm`}>
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
