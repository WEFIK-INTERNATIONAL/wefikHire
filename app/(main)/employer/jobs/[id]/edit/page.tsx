import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { JobForm } from "@/components/job-form";
import { PageHeading } from "@/components/ui";
import { job } from "@/db/schema";
import { db } from "@/lib/db";
import { requireWorkspace } from "@/lib/session";
import { WRITE_ROLES } from "@/lib/taxonomy";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit job", robots: { index: false } };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function EditJobPage(props: PageProps<"/employer/jobs/[id]/edit">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/employer/jobs/[id]/edit">) {
  const { id } = await params;
  const { company, role } = await requireWorkspace();
  if (!isUuid(id)) notFound();
  if (!WRITE_ROLES.includes(role)) redirect(`/employer/jobs/${id}`); // this role can read but not edit

  const [existing] = await db
    .select()
    .from(job)
    .where(and(eq(job.id, id), eq(job.companyId, company.id)))
    .limit(1);
  if (!existing) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeading title="Edit job" />
      <JobForm existing={existing} now={new Date()} />
    </div>
  );
}
