import Link from "next/link";
import { Icon } from "./icons";
import { Logo } from "./site-header";

const columns = [
  {
    title: "Job seekers",
    links: [
      { label: "Find jobs", href: "/jobs" },
      { label: "Internships", href: "/jobs?type=internship" },
      { label: "Remote jobs", href: "/jobs?arrangement=remote" },
      { label: "My applications", href: "/candidate" },
    ],
  },
  {
    title: "Employers",
    links: [
      { label: "Post a job", href: "/employer/jobs/new" },
      { label: "Hiring dashboard", href: "/employer" },
    ],
  },
];

const footerLink =
  "inline-flex min-h-9 items-center rounded-sm text-deep-fg/75 transition duration-200 ease-soft hover:text-lime focus-visible:outline-2 focus-visible:outline-lime";

export function SiteFooter() {
  return (
    <footer className="bg-deep text-deep-fg">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo onDark />
          <p className="mt-4 max-w-sm text-deep-fg/75">
            Post once. Hire anywhere. One place to find work and to hire, for every kind of job.
          </p>
          <p className="mt-5 flex max-w-sm items-start gap-2 text-sm text-deep-fg/75">
            <Icon name="shield" className="mt-0.5 size-5 text-lime" />
            Applying is always free. Never pay anyone for a job or an interview.
          </p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="font-sans text-sm font-semibold tracking-normal text-deep-fg">{column.title}</h2>
            <ul className="mt-3">
              {column.links.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className={footerLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-deep-fg/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-sm text-deep-fg/60 sm:px-6">
          A{" "}
          <a href="https://www.wefik.in" rel="noopener" className="rounded-sm underline underline-offset-4 hover:text-lime focus-visible:outline-2 focus-visible:outline-lime">
            WEFIK
          </a>{" "}
          product.
        </p>
      </div>
    </footer>
  );
}
