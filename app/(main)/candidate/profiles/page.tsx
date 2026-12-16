import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { Icon } from "@/components/icons";
import { button, card, cardHover } from "@/components/styles";
import { EmptyState, PageHeading } from "@/components/ui";
import { candidateProfile } from "@/db/schema";
import { db } from "@/lib/db";
import { formatExperience } from "@/lib/format";
import { aiConfigured } from "@/lib/resume-ai";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "My profiles", robots: { index: false } };

export default function ProfilesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser("/candidate/profiles");
  const profiles = await db
    .select()
    .from(candidateProfile)
    .where(eq(candidateProfile.userId, user.id))
    .orderBy(desc(candidateProfile.updatedAt));

  return (
    <>
      <PageHeading title="My profiles">
        <Link href="/candidate/profiles/new" className={button}>
          {profiles.length === 0 ? "Create a profile" : "Create another profile"}
        </Link>
      </PageHeading>
      <p className="-mt-3 mb-6 text-muted">Keep a separate profile for each kind of work you do.</p>
      {profiles.length === 0 ? (
        <EmptyState>
          {aiConfigured
            ? "Upload your resume and we fill in your profile for you. Then apply to jobs in a few taps."
            : "Create a profile once, then apply to jobs in a few taps."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {profiles.map((profile) => (
            <li key={profile.id} className={`${card} ${cardHover} relative p-5`}>
              <h2 className="text-lg font-semibold">
                <Link href={`/candidate/profiles/${profile.id}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
                  {profile.title}
                </Link>
              </h2>
              <p className="mt-1 text-sm text-muted">
                {profile.city} · {formatExperience(profile.experienceYears)}
              </p>
              {profile.skills.length > 0 && <p className="mt-3 line-clamp-2 text-sm">{profile.skills.join(" · ")}</p>}
              <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
                <Icon name="file" className="size-4" />
                {profile.resumeFileId || profile.resumeUrl ? "Resume attached" : "No resume"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
