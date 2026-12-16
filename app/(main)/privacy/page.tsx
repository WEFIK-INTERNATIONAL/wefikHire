import type { Metadata } from "next";
import Link from "next/link";
import { Article, LegalDraft, Part, bullets } from "@/components/article";
import { link } from "@/components/styles";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What wefikHire knows about you, who sees it, and how to take it back.",
  alternates: { canonical: "/privacy" },
};

// Every statement here describes what the code does. Change this page in the same change that changes the code.
export default function PrivacyPage() {
  return (
    <>
      <div className="mx-auto max-w-3xl">
        <LegalDraft />
      </div>
      <Article title="Your privacy" intro="What we keep, why we keep it, who sees it, and how to remove it. In plain words.">
        <Part title="What we keep">
          <ul className={bullets}>
            <li>Your name, email address and a scrambled form of your password that nobody can read.</li>
            <li>If you look for work: your profiles, the resumes you upload, your applications, saved jobs and job alerts.</li>
            <li>If you hire: your company’s details, your jobs, your team, and the notes your team writes about applicants.</li>
            <li>For each sign-in: the time, the browser and the internet address, so that we can keep your account safe.</li>
            <li>Messages you send us, and reports you make about jobs.</li>
          </ul>
        </Part>
        <Part title="Who sees it">
          <ul className={bullets}>
            <li>
              <strong>Employers</strong> see a profile only when you apply to them with it: your name, email, phone number,
              the profile, its resume and your answers. They do not see your other profiles or where else you applied.
            </li>
            <li>
              <strong>Our staff</strong> can open what they need to check a report, verify a company or answer you. What
              they change is recorded.
            </li>
            <li>
              <strong>The public</strong> sees company pages and open jobs. Candidate profiles are never public.
            </li>
            <li>We do not sell your details and we show no advertising.</li>
          </ul>
        </Part>
        <Part id="ai" title="When AI reads your resume">
          <p>
            If you choose a PDF to fill in your profile, we send that file to Claude, an AI service run by Anthropic, which
            returns the details it finds. This happens only when you choose to fill the form that way, and the page says so
            before you do.
          </p>
          <p>
            You see every detail before it is saved and can change or delete any of it. You can also type everything in
            yourself, and nothing is sent. AI is not used to rank, accept or reject anyone.
          </p>
        </Part>
        <Part title="How long we keep it">
          <p>
            Until you delete it. Deleting your account removes your profiles, resumes, applications, alerts and messages
            straight away. A note that an employer’s team wrote about you goes with your application.
          </p>
        </Part>
        <Part title="What you can do">
          <ul className={bullets}>
            <li>Correct your profiles at any time, and withdraw an application.</li>
            <li>
              Download everything we hold about you, stop our emails, or delete your account, all on your{" "}
              <Link href="/account" className={link}>
                account page
              </Link>
              .
            </li>
            <li>
              Ask us anything, or complain, through the{" "}
              <Link href="/contact" className={link}>
                contact page
              </Link>
              .
            </li>
          </ul>
        </Part>
        <Part title="Cookies">
          <p>
            One cookie, which keeps you signed in. Your choice of light or dark is remembered in your own browser. There is
            no tracking.
          </p>
        </Part>
      </Article>
    </>
  );
}
