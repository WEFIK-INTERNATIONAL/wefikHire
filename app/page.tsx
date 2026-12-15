import Form from "next/form";
import Link from "next/link";
import { button, buttonQuiet, card, input, link } from "@/components/styles";
import { EmptyState, JobList } from "@/components/ui";
import { searchJobs } from "@/lib/jobs";

const shortcuts = [
  { label: "Fresher jobs", href: "/jobs?q=fresher" },
  { label: "Internships", href: "/jobs?type=internship" },
  { label: "Part-time", href: "/jobs?type=part_time" },
  { label: "Remote", href: "/jobs?arrangement=remote" },
  { label: "Delivery", href: "/jobs?industry=Delivery+%26+Logistics" },
  { label: "Retail", href: "/jobs?industry=Retail" },
];

export default function HomePage() {
  return (
    <div className="space-y-12 sm:space-y-16">
      <section className="sm:pt-6">
        <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl sm:leading-[1.1]">
          Find work near you. Hire without the hassle.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted">
          From shop floor to software. Apply with one profile, and track every application in one place.
        </p>

        <Form action="/jobs" className="mt-6 grid max-w-2xl gap-3 sm:grid-cols-[1fr_12rem_auto]">
          <input name="q" aria-label="Job title, skill or company" placeholder="Job title, skill or company" className={input} />
          <input name="city" aria-label="City" placeholder="City" className={input} />
          <button type="submit" className={button}>
            Search jobs
          </button>
        </Form>

        <ul className="mt-4 flex flex-wrap gap-2">
          {shortcuts.map((shortcut) => (
            <li key={shortcut.href}>
              <Link href={shortcut.href} className={`${buttonQuiet} min-h-9 rounded-full px-3 text-sm`}>
                {shortcut.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="latest-jobs">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id="latest-jobs" className="text-xl font-bold tracking-tight sm:text-2xl">
            Latest jobs
          </h2>
          <Link href="/jobs" className={link}>
            See all jobs
          </Link>
        </div>
        <LatestJobs />
      </section>

      <section className={`${card} flex flex-wrap items-center justify-between gap-4 p-5 sm:p-8`}>
        <div className="max-w-xl">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Hiring? Post your first job in minutes.</h2>
          <p className="mt-2 text-muted">
            One form for every kind of work. Get your own careers page and manage applicants from new to hired.
          </p>
        </div>
        <Link href="/employer" className={button}>
          Post a job
        </Link>
      </section>
    </div>
  );
}

// Cached, so the newest jobs are part of the prerendered page instead of a loading state.
async function LatestJobs() {
  const { jobs } = await searchJobs({});
  if (jobs.length === 0) {
    return (
      <EmptyState>
        No open jobs yet.{" "}
        <Link href="/employer" className={link}>
          Be the first to post one
        </Link>
        .
      </EmptyState>
    );
  }
  return <JobList jobs={jobs.slice(0, 8)} />;
}
