import Form from "next/form";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { button, buttonQuiet, card, cardHover, eyebrow, link } from "@/components/styles";
import { CompanyAvatar, EmptyState, JobList } from "@/components/ui";
import { formatSalary } from "@/lib/format";
import { getCities, searchJobs } from "@/lib/jobs";
import { aiConfigured } from "@/lib/resume-ai";

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";

const shortcuts = [
  { label: "Fresher jobs", href: "/jobs/kind/freshers" },
  { label: "Part-time", href: "/jobs/kind/part-time" },
  { label: "Internships", href: "/jobs/kind/internship" },
  { label: "Work from home", href: "/jobs/kind/work-from-home" },
];

const kinds = [
  { label: "Retail", hint: "Shops and showrooms", href: "/jobs/kind/retail" },
  { label: "Delivery", hint: "Riders and drivers", href: "/jobs/kind/delivery-logistics" },
  { label: "Warehouse", hint: "Stock and supervision", href: "/jobs/kind/warehouse" },
  { label: "Hospitality", hint: "Hotels and kitchens", href: "/jobs/kind/hospitality" },
  { label: "Sales", hint: "Field and inside sales", href: "/jobs/kind/sales-marketing" },
  { label: "IT & Software", hint: "Developers and support", href: "/jobs/kind/it-software" },
  { label: "Internships", hint: "Start your career", href: "/jobs/kind/internship" },
  { label: "Remote", hint: "Work from anywhere", href: "/jobs/kind/work-from-home" },
];

const forSeekers = [
  aiConfigured
    ? "Upload your resume and your profile fills itself in. Check it, change anything, done."
    : "Keep a separate profile for each kind of work you do.",
  "Apply in a few taps, with or without a resume.",
  "See where every application stands, and answer interview invitations in one place.",
];

const forEmployers = [
  "One form for every kind of work, from daily wage to full-time.",
  "Every applicant in one place: compare, score, interview and hire with your team.",
  "Your own careers page, and a jobs widget for your website.",
];

const promises: { icon: IconName; title: string; text: string }[] = [
  { icon: "shield", title: "Verified employers", text: "A company is checked before it earns the Verified badge." },
  { icon: "check", title: "Free to apply", text: "You never pay to apply, to get an interview or to get hired." },
  { icon: "flag", title: "Report anything suspicious", text: "Every job has a report link, and reported jobs are reviewed." },
];

export default function HomePage() {
  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-border/70">
        {/* Decoration only: a soft brand glow and a faint grid that fades out. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(52rem_28rem_at_85%_-10%,var(--brand-soft),transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 opacity-70 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:3.5rem_3.5rem] [mask-image:radial-gradient(60rem_30rem_at_75%_0%,black,transparent_75%)]"
        />

        <div className={`${container} grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr]`}>
          <div>
            <p className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium shadow-card">
              <span aria-hidden="true" className="size-2 rounded-full bg-lime ring-4 ring-lime/30" />
              Free for job seekers. Always.
            </p>
            <h1 className="mt-6 text-[2.5rem] font-semibold leading-[1.05] sm:text-6xl">
              Find work near you. <span className="text-brand">Hire without the hassle.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              From shop floor to software. Apply with one profile, and track every application in one place.
            </p>

            <Form
              action="/jobs"
              className={`${card} mt-8 grid max-w-2xl gap-1 p-2 transition duration-200 ease-soft focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15 sm:grid-cols-[1.3fr_1fr_auto] sm:items-center sm:rounded-full sm:pl-5`}
            >
              <label className="flex items-center gap-2.5 px-3 sm:px-0">
                <Icon name="search" className="size-5 text-muted" />
                <span className="sr-only">Job title, skill or company</span>
                <input
                  name="q"
                  placeholder="Job title, skill or company"
                  className="min-h-11 w-full bg-transparent text-base outline-none placeholder:text-muted/80"
                />
              </label>
              <label className="flex items-center gap-2.5 border-border px-3 max-sm:border-t sm:border-l sm:pl-4">
                <Icon name="pin" className="size-5 text-muted" />
                <span className="sr-only">City</span>
                <input
                  name="city"
                  placeholder="City"
                  className="min-h-11 w-full bg-transparent text-base outline-none placeholder:text-muted/80"
                />
              </label>
              <button type="submit" className={button}>
                Search jobs
              </button>
            </Form>

            <ul className="mt-5 flex flex-wrap gap-2">
              {shortcuts.map((shortcut) => (
                <li key={shortcut.href}>
                  <Link href={shortcut.href} className={`${buttonQuiet} min-h-9 px-3.5 text-sm`}>
                    {shortcut.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <HeroPreview />
        </div>
      </section>

      <section className={`${container} py-14 sm:py-20`}>
        <p className={eyebrow}>Explore</p>
        <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Work of every kind</h2>
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {kinds.map((kind) => (
            <li key={kind.label}>
              <Link
                href={kind.href}
                className={`${card} ${cardHover} group flex min-h-28 flex-col justify-between p-4 outline-none focus-visible:border-brand sm:p-5`}
              >
                <span className="font-display text-lg font-semibold tracking-tight">{kind.label}</span>
                <span className="flex items-center justify-between gap-2 text-sm text-muted group-hover:text-brand">
                  {kind.hint}
                  <Icon name="arrow" className="size-4 transition duration-200 ease-soft group-hover:translate-x-1" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <CityLinks />
      </section>

      <section aria-labelledby="latest-jobs" className={`${container} pb-14 sm:pb-20`}>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrow}>Just posted</p>
            <h2 id="latest-jobs" className="mt-2 text-3xl font-semibold sm:text-4xl">
              Latest jobs
            </h2>
          </div>
          <Link href="/jobs" className={buttonQuiet}>
            See all jobs
            <Icon name="arrow" className="size-4" />
          </Link>
        </div>
        <LatestJobs />
      </section>

      <section className={`${container} grid gap-5 pb-14 sm:pb-20 lg:grid-cols-2`}>
        <div className={`${card} p-7 sm:p-10`}>
          <p className={eyebrow}>For job seekers</p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">One profile. Every application.</h2>
          <ul className="mt-6 space-y-4">
            {forSeekers.map((point) => (
              <li key={point} className="flex gap-3">
                <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                  <Icon name="check" className="size-4" />
                </span>
                {point}
              </li>
            ))}
          </ul>
          <Link href="/sign-up" className={`${buttonQuiet} mt-8`}>
            Create a free profile
          </Link>
        </div>

        <div className="rounded-2xl bg-deep p-7 text-deep-fg shadow-lift sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-lime">For employers</p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Post once. Hire anywhere.</h2>
          <ul className="mt-6 space-y-4 text-deep-fg/85">
            {forEmployers.map((point) => (
              <li key={point} className="flex gap-3">
                <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-lime/15 text-lime">
                  <Icon name="check" className="size-4" />
                </span>
                {point}
              </li>
            ))}
          </ul>
          <Link
            href="/employer"
            className="mt-8 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-lime px-6 font-semibold text-[#0f1a05] transition duration-200 ease-soft hover:brightness-110 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            Post a job
            <Icon name="arrow" className="size-4" />
          </Link>
        </div>
      </section>

      <section className="border-t border-border/70 bg-subtle/60">
        <div className={`${container} grid gap-8 py-12 md:grid-cols-3 md:gap-10`}>
          {promises.map((promise) => (
            <div key={promise.title} className="flex gap-4">
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-card text-brand shadow-card">
                <Icon name={promise.icon} />
              </span>
              <div>
                <h2 className="font-sans text-base font-semibold tracking-normal">{promise.title}</h2>
                <p className="mt-1 text-sm text-muted">{promise.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

const previewPositions = ["left-4 top-0 -rotate-2", "right-0 top-32 z-10 rotate-1 shadow-lift", "left-10 top-[16.5rem] -rotate-1"];

/**
 * Desktop-only decoration built from real jobs: three of the newest, as a loose stack.
 * Hidden from assistive technology because the same jobs are listed properly further down.
 */
async function HeroPreview() {
  const { jobs } = await searchJobs({});
  if (jobs.length < 3) return null;
  return (
    <div aria-hidden="true" className="relative hidden h-[25.5rem] lg:block">
      {jobs.slice(0, 3).map((job, index) => (
        <div key={job.id} className={`${card} absolute w-[21rem] p-5 ${previewPositions[index]}`}>
          <div className="flex items-center gap-3">
            <CompanyAvatar name={job.companyName} logo={job.companyLogo} />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-semibold tracking-tight">{job.title}</p>
              <p className="truncate text-sm text-muted">
                {job.companyName} · {job.city}
              </p>
            </div>
          </div>
          <p className="mt-4 flex items-center justify-between gap-3 text-sm">
            <span className="font-semibold tabular-nums">{formatSalary(job) ?? "Pay shared on applying"}</span>
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">New</span>
          </p>
        </div>
      ))}
    </div>
  );
}

/** Links to the busiest cities' landing pages. Cached, and shown only once there are cities to show. */
async function CityLinks() {
  const cities = (await getCities()).slice(0, 10);
  if (cities.length === 0) return null;
  return (
    <nav aria-label="Jobs by city" className="mt-8 flex flex-wrap items-center gap-2">
      <span className="mr-1 flex items-center gap-1.5 text-sm font-medium text-muted">
        <Icon name="pin" className="size-4" />
        Jobs by city
      </span>
      {cities.map((city) => (
        <Link key={city.slug} href={`/jobs/in/${city.slug}`} className={`${buttonQuiet} min-h-9 px-3.5 text-sm`}>
          {city.name}
        </Link>
      ))}
    </nav>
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
  return <JobList jobs={jobs.slice(0, 6)} />;
}
