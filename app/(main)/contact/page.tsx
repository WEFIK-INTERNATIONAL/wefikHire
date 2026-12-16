import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { button, card, input, link } from "@/components/styles";
import { Field, Notice } from "@/components/ui";
import { sendSupportRequest } from "@/lib/account-actions";
import { firstParam } from "@/lib/format";
import { getUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Ask a question or tell us about a problem.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage(props: PageProps<"/contact">) {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-3xl font-semibold sm:text-5xl">Contact us</h1>
      <p className="mb-8 mt-4 text-lg text-muted">
        Many answers are already in{" "}
        <Link href="/help" className={link}>
          Help
        </Link>
        . To tell us about one job, use “Report this job” on its page.
      </p>
      <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-subtle motion-reduce:animate-none" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: PageProps<"/contact">) {
  const user = await getUser();
  const email = process.env.SUPPORT_EMAIL;
  return (
    <>
      {firstParam((await searchParams).sent) && <Notice>Thank you. We have your message and will reply to {user?.email}.</Notice>}
      <section className={`${card} p-5 sm:p-8`}>
        {user ? (
          <ActionForm action={sendSupportRequest} submitLabel="Send message">
            <p className="text-sm text-muted">We reply by email to {user.email}.</p>
            <Field label="Subject">
              <input name="subject" required maxLength={120} className={input} />
            </Field>
            <Field label="Message" hint="If it is about a job or a company, include its name.">
              <textarea name="message" required minLength={10} maxLength={3000} rows={6} className={input} />
            </Field>
          </ActionForm>
        ) : (
          <>
            <p className="mb-5">Sign in to send us a message, so that we know where to reply.</p>
            <Link href="/sign-in?next=%2Fcontact" className={button}>
              Sign in
            </Link>
          </>
        )}
      </section>
      {email && (
        <p className="mt-6 text-muted">
          Or write to{" "}
          <a href={`mailto:${email}`} className={link}>
            {email}
          </a>
          .
        </p>
      )}
    </>
  );
}
