import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import { ProfileForm } from "@/components/profile-form";
import { PageHeading } from "@/components/ui";
import { firstParam, safeNext } from "@/lib/format";
import { aiConfigured } from "@/lib/resume-ai";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Create a profile", robots: { index: false } };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function NewProfilePage(props: PageProps<"/candidate/profiles/new">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/candidate/profiles/new">) {
  const next = safeNext(firstParam((await searchParams).next), "/candidate");
  await requireUser(`/candidate/profiles/new?next=${encodeURIComponent(next)}`);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title="Create a profile" />
      <ProfileForm next={next} canReadResume={aiConfigured} />
    </div>
  );
}
