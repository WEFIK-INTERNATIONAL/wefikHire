import type { Metadata } from "next";
import { JobForm } from "@/components/job-form";
import { PageHeading } from "@/components/ui";
import { requireWorkspace } from "@/lib/session";

export const metadata: Metadata = { title: "Post a job", robots: { index: false } };

export default async function NewJobPage() {
  await requireWorkspace();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeading title="Post a job" />
      <JobForm now={new Date()} />
    </div>
  );
}
