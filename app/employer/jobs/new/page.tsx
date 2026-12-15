import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { JobForm } from "@/components/job-form";
import { PageHeading } from "@/components/ui";
import { requireWorkspace } from "@/lib/session";

export const metadata: Metadata = { title: "Post a job", robots: { index: false } };

// Session and data are read inside this boundary, so navigating here paints at once.
export default function NewJobPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireWorkspace();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeading title="Post a job" />
      <JobForm now={new Date()} />
    </div>
  );
}
