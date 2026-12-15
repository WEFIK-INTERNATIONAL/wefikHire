import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { ActionForm } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { card, input, link } from "@/components/styles";
import { Badge, Field, PageHeading } from "@/components/ui";
import { verificationRequest } from "@/db/schema";
import { db } from "@/lib/db";
import { requestVerification } from "@/lib/employer-actions";
import { formatDate } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";
import { REVIEW_STATUS, VERIFICATION } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Verification", robots: { index: false } };

// Session and data are read inside this boundary, so navigating here paints at once.
export default function VerificationPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { company } = await requireWorkspace();
  const [latest] = await db
    .select()
    .from(verificationRequest)
    .where(eq(verificationRequest.companyId, company.id))
    .orderBy(desc(verificationRequest.createdAt))
    .limit(1);

  const verified = company.verification !== "unverified";
  const waiting = latest?.status === "pending";

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title="Verification">
        <Link href="/employer" className={link}>
          Back to jobs
        </Link>
      </PageHeading>

      <div className={`${card} flex items-start gap-4 p-5 sm:p-6`}>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          <Icon name="shield" />
        </span>
        <div>
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {company.name}
            <Badge tone={verified ? "brand" : "neutral"}>{VERIFICATION[company.verification]}</Badge>
          </p>
          <p className="mt-1 text-sm text-muted">
            {verified
              ? "Candidates see the Verified badge on your jobs and careers page, and the limit on open jobs is lifted."
              : "Verified companies get a badge candidates trust, and can keep any number of jobs open."}
          </p>
        </div>
      </div>

      {latest && !verified && (
        <div className={`${card} mt-4 p-5 sm:p-6`}>
          <p className="flex flex-wrap items-center gap-2 font-medium">
            Request sent {formatDate(latest.createdAt)}
            <Badge tone={waiting ? "warn" : "danger"}>{REVIEW_STATUS[latest.status]}</Badge>
          </p>
          {latest.reviewNote && <p className="mt-2 text-sm text-muted">{latest.reviewNote}</p>}
          {waiting && <p className="mt-2 text-sm text-muted">We will tell you here and in your notifications once it is reviewed.</p>}
        </div>
      )}

      {!verified && !waiting && (
        <section className="mt-10">
          <h2 className="text-2xl font-semibold">Ask to be verified</h2>
          <p className="mb-6 mt-2 text-muted">
            Only the phone number is needed. A GSTIN or registration number makes the check faster, but small
            businesses without one can still be verified.
          </p>
          <ActionForm action={requestVerification} submitLabel="Send request">
            <Field label="Phone number we can call">
              <input name="contactPhone" type="tel" required inputMode="tel" autoComplete="tel" placeholder="98765 43210" className={input} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="GSTIN (optional)">
                <input name="gstin" maxLength={15} autoCapitalize="characters" placeholder="19ABCDE1234F1Z5" className={input} />
              </Field>
              <Field label="Registration number (optional)" hint="Trade licence, Udyam, CIN or similar.">
                <input name="registrationNumber" maxLength={60} className={input} />
              </Field>
            </div>
            <Field label="Link to a document (optional)" hint="For example a photo of your trade licence or shop front, shared from Google Drive.">
              <input name="proofUrl" type="url" maxLength={300} placeholder="https://" className={input} />
            </Field>
            <Field label="Anything else we should know (optional)">
              <textarea name="note" maxLength={1000} rows={3} className={input} />
            </Field>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
