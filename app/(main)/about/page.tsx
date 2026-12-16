import type { Metadata } from "next";
import Link from "next/link";
import { Article, Part, bullets } from "@/components/article";
import { button, buttonQuiet, link } from "@/components/styles";

export const metadata: Metadata = {
  title: "How it works",
  description: "How job seekers and employers use wefikHire, from the first profile to the final offer.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <Article
      title="How wefikHire works"
      intro="One place to find work and to hire, for every kind of job: shop floor, warehouse, kitchen, classroom or code."
    >
      <Part title="If you are looking for work">
        <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-brand">
          <li>Create a free account and a profile. You can keep a separate profile for each kind of work you do.</li>
          <li>Search by job, city or PIN code, or open “Jobs for you” to see what fits your profile and why.</li>
          <li>Apply with the profile that fits. Many jobs do not need a resume.</li>
          <li>Follow every application, answer interview invitations, and get an alert when a matching job is posted.</li>
        </ol>
        <p className="pt-2">
          <Link href="/sign-up" className={button}>
            Create a free account
          </Link>
        </p>
      </Part>
      <Part title="If you are hiring">
        <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-brand">
          <li>Set up your company and ask for the Verified badge.</li>
          <li>Post a job with one form. It appears here, on your own careers page, and on your website if you add our widget.</li>
          <li>See how each applicant compares with the job, add notes and scores with your team, and arrange interviews.</li>
          <li>Move people forward or let them know it is a no. They hear from you either way.</li>
        </ol>
        <p className="pt-2">
          <Link href="/employer" className={buttonQuiet}>
            Start hiring
          </Link>
        </p>
      </Part>
      <Part title="What we promise">
        <ul className={bullets}>
          <li>Applying is free, always. Nobody should ask you for money to get a job.</li>
          <li>An employer sees your details only when you apply to them.</li>
          <li>People decide who gets hired. The site compares facts and puts them side by side. It never rejects anyone.</li>
        </ul>
        <p>
          More questions? See{" "}
          <Link href="/help" className={link}>
            Help
          </Link>
          . wefikHire is made by{" "}
          <a href="https://www.wefik.in" rel="noopener" className={link}>
            WEFIK
          </a>
          .
        </p>
      </Part>
    </Article>
  );
}
