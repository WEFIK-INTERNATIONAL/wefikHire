import type { Metadata } from "next";
import Link from "next/link";
import { Article, LegalDraft, Part, bullets } from "@/components/article";
import { link } from "@/components/styles";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using wefikHire, for job seekers and employers.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <>
      <div className="mx-auto max-w-3xl">
        <LegalDraft />
      </div>
      <Article title="Terms of use" intro="The rules that keep this a fair place to find work and to hire.">
        <Part title="Everyone">
          <ul className={bullets}>
            <li>Use your own name and an email address that belongs to you. Keep your password to yourself.</li>
            <li>Be truthful. Do not pretend to be another person or company.</li>
            <li>Do not collect other people’s details from the site, or use automated tools that slow it down.</li>
            <li>We may remove content or suspend an account that breaks these rules, and we say why.</li>
          </ul>
        </Part>
        <Part title="Job seekers">
          <ul className={bullets}>
            <li>Using wefikHire is free for you.</li>
            <li>You are responsible for what your profile says. If AI filled it in from your resume, check it before you save.</li>
            <li>When you apply, you agree that the employer receives that profile and may contact you about the job.</li>
          </ul>
        </Part>
        <Part title="Employers">
          <ul className={bullets}>
            <li>Post only real vacancies that you are allowed to fill, with honest pay and conditions.</li>
            <li>Never ask an applicant for money, for any reason.</li>
            <li>Do not discriminate against anyone on grounds the law protects.</li>
            <li>Use applicants’ details only for hiring, keep them safe, and delete them when you no longer need them.</li>
          </ul>
        </Part>
        <Part title="What we do and do not do">
          <p>
            We run the place where employers and job seekers meet. We are not the employer, we do not take part in the
            contract between you, and we cannot promise a job or a hire. The Verified badge means that we checked a company’s
            details. It is not a guarantee of how it behaves.
          </p>
        </Part>
        <Part title="Questions">
          <p>
            See{" "}
            <Link href="/privacy" className={link}>
              how we use your data
            </Link>{" "}
            or{" "}
            <Link href="/contact" className={link}>
              write to us
            </Link>
            .
          </p>
        </Part>
      </Article>
    </>
  );
}
