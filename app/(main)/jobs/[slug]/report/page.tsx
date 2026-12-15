import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { ActionForm } from "@/components/action-form";
import { buttonQuiet, card, input } from "@/components/styles";
import { Field } from "@/components/ui";
import { reportJob } from "@/lib/candidate-actions";
import { firstParam } from "@/lib/format";
import { getJobBySlug } from "@/lib/jobs";
import { requireUser } from "@/lib/session";
import { REPORT_REASON } from "@/lib/taxonomy";

type Props = PageProps<"/jobs/[slug]/report">;

export const metadata: Metadata = { title: "Report a job", robots: { index: false } };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function ReportJobPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Props) {
  const { slug } = await params;
  const found = await getJobBySlug(slug);
  if (!found) notFound();
  const { job, company } = found;

  if (firstParam((await searchParams).sent)) {
    return (
      <div className={`${card} mx-auto max-w-xl p-6 sm:p-8`}>
        <h1 className="text-2xl font-semibold">Thank you. We have your report.</h1>
        <p className="mt-3 text-muted">
          Our team will review this job. If you paid anyone for this job, stop all contact with them and tell your bank.
        </p>
        <Link href="/jobs" className={`${buttonQuiet} mt-6`}>
          Back to jobs
        </Link>
      </div>
    );
  }

  await requireUser(`/jobs/${slug}/report`);

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-3xl font-semibold">Report this job</h1>
      <p className="mb-8 mt-3 text-muted">
        {job.title} at {company.name}. Your report is private: the employer does not see who sent it.
      </p>
      <ActionForm action={reportJob.bind(null, job.id)} submitLabel="Send report">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">What is wrong with this job?</legend>
          <div className={`${card} divide-y divide-border`}>
            {Object.entries(REPORT_REASON).map(([value, label]) => (
              <label key={value} className="flex min-h-12 items-center gap-3 px-4">
                <input type="radio" name="reason" value={value} required className="size-5 accent-brand" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Tell us more (optional)" hint="For example, what the employer asked you to pay or do.">
          <textarea name="details" maxLength={1000} rows={4} className={input} />
        </Field>
      </ActionForm>
    </div>
  );
}
