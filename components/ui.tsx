import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatSalary } from "@/lib/format";
import type { JobListing } from "@/lib/jobs";
import { EMPLOYMENT_TYPE, VERIFICATION, WORK_ARRANGEMENT } from "@/lib/taxonomy";
import { Icon } from "./icons";
import { card, cardHover } from "./styles";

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
      {hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>}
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

const badgeTones = {
  neutral: "bg-subtle text-foreground",
  brand: "bg-brand-soft text-brand",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger/10 text-danger",
};

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof badgeTones; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold tracking-normal ${badgeTones[tone]}`}>
      {children}
    </span>
  );
}

export function VerifiedBadge({ level }: { level: keyof typeof VERIFICATION }) {
  if (level === "unverified") return null;
  return (
    <Badge tone="brand">
      <Icon name="check" className="size-3.5" />
      {VERIFICATION[level]}
    </Badge>
  );
}

/** A company's logo, or its initial in a tinted tile when it has none. Decoration: the name is always beside it. */
export function CompanyAvatar({ name, logo, size = "size-11 text-lg" }: { name: string; logo?: string | null; size?: string }) {
  if (logo) {
    return (
      <span className={`relative block shrink-0 overflow-hidden rounded-xl border border-border bg-logo ${size}`}>
        {/* Already small, and served with a year-long cache, so the image optimiser is skipped. */}
        <Image src={`/logos/${logo}`} alt="" fill unoptimized sizes="64px" className="object-contain" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-xl bg-brand-soft font-display font-semibold text-brand ${size}`}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
      {children}
    </div>
  );
}

/** A short good-news line at the top of a page, after a redirect. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mb-6 rounded-xl bg-brand-soft px-4 py-3 font-medium text-brand">
      {children}
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-subtle/50 px-6 py-10 text-center text-muted">
      {children}
    </div>
  );
}

/** `reasons` says why this job is suggested, in words from matchProfile. */
export function JobCard({ job, reasons }: { job: JobListing; reasons?: string[] }) {
  const salary = formatSalary(job);
  return (
    <li className={`${card} ${cardHover} relative flex gap-4 p-5`}>
      <CompanyAvatar name={job.companyName} logo={job.companyLogo} />
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-semibold leading-snug">
          {/* The stretched link makes the whole card one target while keeping a single link for screen readers. */}
          <Link href={`/jobs/${job.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
            {job.title}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
          {job.companyName}
          <VerifiedBadge level={job.verification} />
        </p>
        <p className="mt-3 flex flex-wrap gap-1.5">
          <Badge>
            <Icon name="pin" className="size-3.5" />
            {job.area ? `${job.area}, ${job.city}` : job.city}
          </Badge>
          <Badge>{WORK_ARRANGEMENT[job.workArrangement]}</Badge>
          <Badge>{EMPLOYMENT_TYPE[job.employmentType]}</Badge>
        </p>
        {salary && <p className="mt-3 font-semibold tabular-nums">{salary}</p>}
        {reasons && reasons.length > 0 && (
          <p className="mt-3 flex items-start gap-1.5 border-t border-border pt-3 text-sm text-brand">
            <Icon name="check" className="mt-0.5 size-4" />
            {reasons.join(" · ")}
          </p>
        )}
      </div>
    </li>
  );
}

export function JobList({ jobs }: { jobs: JobListing[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} />
      ))}
    </ul>
  );
}
