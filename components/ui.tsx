import Link from "next/link";
import type { ReactNode } from "react";
import { formatSalary } from "@/lib/format";
import type { JobListing } from "@/lib/jobs";
import { EMPLOYMENT_TYPE, VERIFICATION, WORK_ARRANGEMENT } from "@/lib/taxonomy";
import { card } from "./styles";

/** A labelled form control. Wrapping the control in the label names it without ids. */
export function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function Options({ labels }: { labels: Record<string, string> }) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "brand"; children: ReactNode }) {
  const tones = { neutral: "bg-foreground/8 text-foreground", brand: "bg-brand-soft text-brand" };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function VerifiedBadge({ level }: { level: keyof typeof VERIFICATION }) {
  return level === "unverified" ? null : <Badge tone="brand">{VERIFICATION[level]}</Badge>;
}

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      {children}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className={`${card} border-dashed p-6 text-center text-muted`}>{children}</div>;
}

export function JobCard({ job }: { job: JobListing }) {
  const salary = formatSalary(job);
  return (
    <li className={`${card} relative p-4 transition-colors focus-within:border-brand hover:border-brand sm:p-5`}>
      <h3 className="text-lg font-semibold leading-snug">
        {/* The stretched link makes the whole card one target while keeping a single link for screen readers. */}
        <Link href={`/jobs/${job.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
          {job.title}
        </Link>
      </h3>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
        {job.companyName}
        <VerifiedBadge level={job.verification} />
      </p>
      <p className="mt-3 text-sm">
        {[job.area ? `${job.area}, ${job.city}` : job.city, WORK_ARRANGEMENT[job.workArrangement], EMPLOYMENT_TYPE[job.employmentType]].join(" · ")}
      </p>
      {salary && <p className="mt-1 font-semibold">{salary}</p>}
    </li>
  );
}

export function JobList({ jobs }: { jobs: JobListing[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} />
      ))}
    </ul>
  );
}
