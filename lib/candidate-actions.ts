"use server";

import { and, eq, notInArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { application, candidateProfile, job } from "@/db/schema";
import { db } from "@/lib/db";
import { safeNext } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { requireUser } from "@/lib/session";
import { type FormState, isUuid, parseForm, profileInput } from "@/lib/validation";

const MAX_PROFILES = 10;
const MAX_ANSWER_LENGTH = 1000;

/** Create a profile (profileId null) or update one of the user's own profiles. */
export async function saveProfile(
  profileId: string | null,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/candidate");
  if (profileId !== null && !isUuid(profileId)) return { error: "Profile not found." };

  const parsed = parseForm(profileInput, formData);
  if (!parsed.ok) return { error: parsed.error };

  if (profileId) {
    const updated = await db
      .update(candidateProfile)
      .set(parsed.data)
      .where(and(eq(candidateProfile.id, profileId), eq(candidateProfile.userId, user.id)))
      .returning({ id: candidateProfile.id });
    if (!updated[0]) return { error: "Profile not found." };
  } else {
    const existing = await db.$count(candidateProfile, eq(candidateProfile.userId, user.id));
    if (existing >= MAX_PROFILES) return { error: `You can keep up to ${MAX_PROFILES} profiles.` };
    await db.insert(candidateProfile).values({ ...parsed.data, userId: user.id });
  }
  // After creating a profile from a job page, go back to that job to finish applying.
  redirect(safeNext(formData.get("next"), "/candidate"));
}

export async function deleteProfile(profileId: string) {
  const user = await requireUser("/candidate");
  if (!isUuid(profileId)) return;
  // Past applications keep their snapshot; only the reusable profile goes away.
  await db
    .delete(candidateProfile)
    .where(and(eq(candidateProfile.id, profileId), eq(candidateProfile.userId, user.id)));
  redirect("/candidate");
}

export async function applyToJob(jobId: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/jobs");
  const profileId = formData.get("profileId");
  if (!isUuid(jobId) || !isUuid(profileId)) return { error: "Choose a profile to apply with." };

  const [target] = await db
    .select({
      companyId: job.companyId,
      questions: job.questions,
      resumeRequired: job.resumeRequired,
      isLive,
    })
    .from(job)
    .where(eq(job.id, jobId))
    .limit(1);
  if (!target?.isLive) return { error: "This job is no longer accepting applications." };

  const [profile] = await db
    .select()
    .from(candidateProfile)
    .where(and(eq(candidateProfile.id, profileId), eq(candidateProfile.userId, user.id)))
    .limit(1);
  if (!profile) return { error: "Choose a profile to apply with." };
  if (target.resumeRequired && !profile.resumeUrl) {
    return { error: "This job needs a resume. Add a resume link to your profile, then apply." };
  }

  const answers: Record<string, string> = {};
  for (const question of target.questions) {
    const raw = formData.get(`answer_${question.id}`);
    const answer = typeof raw === "string" ? raw.trim().slice(0, MAX_ANSWER_LENGTH) : "";
    const valid = question.type === "yes_no" ? ["yes", "no", ""].includes(answer) : true;
    if (!valid || (question.required && !answer)) return { error: `Please answer: ${question.label}` };
    answers[question.id] = answer;
  }

  const created = await db
    .insert(application)
    .values({
      jobId,
      companyId: target.companyId,
      userId: user.id,
      profileId: profile.id,
      // The employer receives this profile only, as it is now. Other profiles stay private.
      snapshot: {
        name: user.name,
        email: user.email,
        title: profile.title,
        summary: profile.summary,
        phone: profile.phone,
        city: profile.city,
        experienceYears: profile.experienceYears,
        education: profile.education,
        skills: profile.skills,
        languages: profile.languages,
        resumeUrl: profile.resumeUrl,
      },
      answers,
    })
    .onConflictDoNothing({ target: [application.jobId, application.userId] })
    .returning({ id: application.id });
  if (!created[0]) return { error: "You have already applied to this job." };

  refresh();
  return null;
}

export async function withdrawApplication(applicationId: string) {
  const user = await requireUser("/candidate");
  if (!isUuid(applicationId)) return;
  await db
    .update(application)
    .set({ stage: "withdrawn" })
    .where(
      and(
        eq(application.id, applicationId),
        eq(application.userId, user.id),
        notInArray(application.stage, ["hired", "rejected", "withdrawn"]),
      ),
    );
  refresh();
}
