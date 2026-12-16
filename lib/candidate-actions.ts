"use server";

import { and, eq, isNull, notInArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { application, candidateProfile, file, job, jobReport, notification, savedJob } from "@/db/schema";
import { db } from "@/lib/db";
import { safeNext } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { notifyAdmins, notifyCompany } from "@/lib/notifications";
import { requireUser } from "@/lib/session";
import { MAX_RESUME_BYTES, isPdf, putFile } from "@/lib/storage";
import { REPORT_REASON } from "@/lib/taxonomy";
import { type FormState, isUuid, parseForm, profileInput, reportInput } from "@/lib/validation";

const MAX_PROFILES = 10;
const MAX_ANSWER_LENGTH = 1000;

/**
 * Save an uploaded resume, if the form carried one. Returns the new file's id, nothing when no file
 * was chosen, or a message to show.
 * ponytail: a replaced resume is kept, because applications already sent still point to it. Old files
 * go only when the account is deleted. Add a clean-up when a retention policy exists.
 */
async function storeResume(ownerId: string, upload: FormDataEntryValue | null): Promise<{ fileId?: string; error?: string }> {
  if (!(upload instanceof File) || upload.size === 0) return {};
  if (upload.size > MAX_RESUME_BYTES) return { error: "The resume must be 2 MB or smaller." };
  const bytes = new Uint8Array(await upload.arrayBuffer());
  if (!isPdf(bytes)) return { error: "The resume must be a PDF file." };

  const id = crypto.randomUUID();
  await putFile(id, bytes);
  await db.insert(file).values({
    id,
    ownerId,
    name: upload.name.slice(0, 200) || "resume.pdf",
    size: bytes.length,
    contentType: "application/pdf",
    storageKey: id,
  });
  return { fileId: id };
}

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

  // A newly uploaded resume replaces the current one; ticking "Remove it" clears it.
  const upload = await storeResume(user.id, formData.get("resume"));
  if (upload.error) return { error: upload.error };
  const values = {
    ...parsed.data,
    ...(upload.fileId ? { resumeFileId: upload.fileId } : formData.get("removeResume") === "on" ? { resumeFileId: null } : {}),
  };

  if (profileId) {
    const updated = await db
      .update(candidateProfile)
      .set(values)
      .where(and(eq(candidateProfile.id, profileId), eq(candidateProfile.userId, user.id)))
      .returning({ id: candidateProfile.id });
    if (!updated[0]) return { error: "Profile not found." };
  } else {
    const existing = await db.$count(candidateProfile, eq(candidateProfile.userId, user.id));
    if (existing >= MAX_PROFILES) return { error: `You can keep up to ${MAX_PROFILES} profiles.` };
    await db.insert(candidateProfile).values({ ...values, userId: user.id });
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
      title: job.title,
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
  if (target.resumeRequired && !profile.resumeFileId && !profile.resumeUrl) {
    return { error: "This job needs a resume. Add one to your profile, then apply." };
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
        resumeFileId: profile.resumeFileId,
      },
      answers,
    })
    .onConflictDoNothing({ target: [application.jobId, application.userId] })
    .returning({ id: application.id });
  if (!created[0]) return { error: "You have already applied to this job." };

  await notifyCompany(
    target.companyId,
    {
      title: `New applicant for ${target.title}`,
      body: `${user.name} applied as ${profile.title}.`,
      href: `/employer/jobs/${jobId}`,
    },
    user.id, // someone on the hiring team applying to their own company's job needs no alert
  );
  refresh();
  return null;
}

/** Flag a job as suspicious. Each person can report a job once; a platform admin reviews it. */
export async function reportJob(jobId: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/jobs");
  if (!isUuid(jobId)) return { error: "Job not found." };
  const parsed = parseForm(reportInput, formData);
  if (!parsed.ok) return { error: parsed.error };

  const [target] = await db.select({ slug: job.slug, title: job.title }).from(job).where(eq(job.id, jobId)).limit(1);
  if (!target) return { error: "Job not found." };

  const created = await db
    .insert(jobReport)
    .values({ jobId, reporterId: user.id, ...parsed.data })
    .onConflictDoNothing()
    .returning({ id: jobReport.id });
  if (created[0]) {
    await notifyAdmins({
      title: `Job reported: ${target.title}`,
      body: REPORT_REASON[parsed.data.reason],
      href: "/admin",
    });
  }
  redirect(`/jobs/${target.slug}/report?sent=1`);
}

/** Save a job for later, or remove it if it is already saved. */
export async function toggleSavedJob(jobId: string) {
  const user = await requireUser("/jobs");
  if (!isUuid(jobId)) return;

  const removed = await db
    .delete(savedJob)
    .where(and(eq(savedJob.userId, user.id), eq(savedJob.jobId, jobId)))
    .returning({ jobId: savedJob.jobId });
  if (!removed[0]) {
    const [exists] = await db.select({ id: job.id }).from(job).where(eq(job.id, jobId)).limit(1);
    if (exists) await db.insert(savedJob).values({ userId: user.id, jobId }).onConflictDoNothing();
  }
  refresh();
}

export async function markNotificationsRead() {
  const user = await requireUser("/notifications");
  await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(eq(notification.userId, user.id), isNull(notification.readAt)));
  refresh();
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
