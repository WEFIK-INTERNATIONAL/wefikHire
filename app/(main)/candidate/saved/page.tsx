import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { buttonDanger, buttonQuiet, card, link } from "@/components/styles";
import { Badge, CompanyAvatar, EmptyState, PageHeading } from "@/components/ui";
import { company, job, savedJob } from "@/db/schema";
import { toggleSavedJob } from "@/lib/candidate-actions";
import { db } from "@/lib/db";
import { isLive } from "@/lib/jobs";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Saved jobs", robots: { index: false } };

export default function SavedJobsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser("/candidate/saved");
  const saved = await db
    .select({ id: job.id, title: job.title, slug: job.slug, city: job.city, companyName: company.name, logo: company.logoKey, isLive })
    .from(savedJob)
    .innerJoin(job, eq(job.id, savedJob.jobId))
    .innerJoin(company, eq(company.id, job.companyId))
    .where(eq(savedJob.userId, user.id))
    .orderBy(desc(savedJob.createdAt));

  return (
    <>
      <PageHeading title="Saved jobs">
        <Link href="/jobs" className={buttonQuiet}>
          Find jobs
        </Link>
      </PageHeading>
      {saved.length === 0 ? (
        <EmptyState>Nothing saved yet. Press “Save for later” on a job to keep it here.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {saved.map((item) => (
            <li key={item.id} className={`${card} flex flex-wrap items-center gap-4 p-4`}>
              <CompanyAvatar name={item.companyName} logo={item.logo} />
              <div className="min-w-0 flex-1">
                <h2 className="font-sans text-base font-semibold tracking-normal">
                  <Link href={`/jobs/${item.slug}`} className={link}>
                    {item.title}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {item.companyName} · {item.city}
                </p>
              </div>
              {!item.isLive && <Badge>Closed</Badge>}
              <form action={toggleSavedJob.bind(null, item.id)}>
                <button type="submit" className={buttonDanger}>
                  Remove<span className="sr-only"> {item.title} from saved jobs</span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
