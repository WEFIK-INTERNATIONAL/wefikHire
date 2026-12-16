import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Loading from "@/app/loading";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { PageHeading } from "@/components/ui";
import { candidateProfile } from "@/db/schema";
import { deleteProfile } from "@/lib/candidate-actions";
import { db } from "@/lib/db";
import { aiConfigured } from "@/lib/resume-ai";
import { requireUser } from "@/lib/session";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit profile", robots: { index: false } };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function EditProfilePage(props: PageProps<"/candidate/profiles/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/candidate/profiles/[id]">) {
  const { id } = await params;
  const user = await requireUser("/candidate");
  if (!isUuid(id)) notFound();

  const [existing] = await db
    .select()
    .from(candidateProfile)
    .where(and(eq(candidateProfile.id, id), eq(candidateProfile.userId, user.id)))
    .limit(1);
  if (!existing) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title="Edit profile" />
      <ProfileForm existing={existing} canReadResume={aiConfigured} />
      <form action={deleteProfile.bind(null, existing.id)} className="mt-10 border-t border-border pt-6">
        <p className="mb-3 text-sm text-muted">
          Deleting a profile does not change applications you already sent with it.
        </p>
        <button type="submit" className="min-h-11 rounded-lg border border-danger px-4 font-medium text-danger hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          Delete this profile
        </button>
      </form>
    </div>
  );
}
