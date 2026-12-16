import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Article, Part, bullets } from "@/components/article";
import { card, link } from "@/components/styles";

export const metadata: Metadata = {
  title: "Help and safety",
  description: "Answers for job seekers and employers, and how to stay safe from fake jobs.",
  alternates: { canonical: "/help" },
};

function Question({ ask, children }: { ask: string; children: ReactNode }) {
  return (
    <details className={`${card} px-5`}>
      <summary className="min-h-13 cursor-pointer content-center py-2 font-medium">{ask}</summary>
      <div className="pb-4 text-muted">{children}</div>
    </details>
  );
}

export default function HelpPage() {
  return (
    <Article title="Help and safety" intro="Short answers to what people ask most.">
      <Part id="safety" title="Stay safe from fake jobs">
        <ul className={bullets}>
          <li>Never pay for a job, an interview, training, a uniform or a “security deposit”.</li>
          <li>Never share an OTP, a bank password or a card number with someone who says they are hiring.</li>
          <li>Look for the Verified badge. It means we have checked the company.</li>
          <li>Meet at the company’s own address, and tell someone where you are going.</li>
          <li>Press “Report this job” on any job that looks wrong. We check every report, and the employer is never told who sent it.</li>
        </ul>
      </Part>
      <Part id="job-seekers" title="For job seekers">
        <Question ask="Does it cost anything?">No. Searching, applying and being hired are free for job seekers.</Question>
        <Question ask="Do I need a resume?">
          Only if the job says so. A profile is enough for most jobs. If you have a resume as a PDF, you can attach it to
          your profile.
        </Question>
        <Question ask="Can I have more than one profile?">
          Yes, up to ten. Keep one for each kind of work, such as driving and sales, and apply with the one that fits. An
          employer sees only the profile you used.
        </Question>
        <Question ask="How do I hear about new jobs?">
          Search for what you want, then press “Alert me about new ones”. Your alerts are under{" "}
          <Link href="/candidate/alerts" className={link}>
            Job alerts
          </Link>
          .
        </Question>
        <Question ask="I changed my profile. Does the employer see it?">
          Not for applications you have already sent. They keep the version you applied with.
        </Question>
        <Question ask="How do I delete my account?">
          On your{" "}
          <Link href="/account" className={link}>
            account page
          </Link>
          . It removes your profiles, resumes and applications for good.
        </Question>
      </Part>
      <Part id="employers" title="For employers">
        <Question ask="How do I get the Verified badge?">
          Open{" "}
          <Link href="/employer/verification" className={link}>
            Get verified
          </Link>{" "}
          and send a phone number we can call. A GSTIN helps but is not required.
        </Question>
        <Question ask="How many jobs can I have open?">
          Three at a time until your company is verified. After that there is no limit.
        </Question>
        <Question ask="Can my colleagues help with hiring?">
          Yes. The company owner can add people on the Team page and choose what each person may do.
        </Question>
        <Question ask="Can I show the jobs on my own website?">
          Yes. The Company page has two lines to paste into your website. The list updates by itself.
        </Question>
        <Question ask="My job or company was taken down. What now?">
          The reason is shown on your dashboard. If you think it is a mistake,{" "}
          <Link href="/contact" className={link}>
            write to us
          </Link>
          .
        </Question>
      </Part>
      <p>
        Still stuck?{" "}
        <Link href="/contact" className={link}>
          Contact us
        </Link>
        .
      </p>
    </Article>
  );
}
