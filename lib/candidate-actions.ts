"use server";

import { and, eq, gt, inArray, isNull, ne, notExists, notInArray, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { application, candidateProfile, file, interview, job, jobAlert, jobReport, notification, savedJob } from "@/db/schema";
import { alertLabel, cleanAlert } from "@/lib/alert-filters";
import { db } from "@/lib/db";
import { MAX_RESUME_BYTES, formatDateTime, safeNext } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { notifyAdmins, notifyCompany } from "@/lib/notifications";
import { type ProfileDraft, aiConfigured, readResumePdf } from "@/lib/resume-ai";
import { requireUser } from "@/lib/session";
import { deleteFile, isPdf, putFile } from "@/lib/storage";
import { CLOSED_STAGES, REPORT_REASON } from "@/lib/taxonomy";
import { overDailyLimit } from "@/lib/usage";
import { type FormState, isUuid, parseForm, profileInput, reportInput } from "@/lib/validation";

const MAX_PROFILES = 10;
const MAX_ANSWER_LENGTH = 1000;

/** The bytes of an uploaded resume: nothing when no file was chosen, or a message when it is not acceptable. */
async function checkResume(upload: FormDataEntryValue | null): Promise<{ bytes?: Uint8Array; error?: string }> {
  if (!(upload instanceof File) || upload.size === 0) return {};
  if (upload.size > MAX_RESUME_BYTES) return { error: "The resume must be 2 MB or smaller." };
  const bytes = new Uint8Array(await upload.arrayBuffer());
  return isPdf(bytes) ? { bytes } : { error: "The resume must be a PDF file." };
}

/**
 * Remove this person's uploads that nothing points to any more: replaced, taken off a profile, or left by a
 * deleted profile. A resume that was sent with an application stays, because the employer still reads it.
 */
async function dropUnusedFiles(ownerId: string) {
  const onProfile = db.select({ id: candidateProfile.id }).from(candidateProfile).where(eq(candidateProfile.resumeFileId, file.id));
  const onApplication = db
    .select({ id: application.id })
    .from(application)
    .where(and(eq(application.userId, ownerId), sql`${application.snapshot}->>'resumeFileId' = ${file.id}::text`));
  const dropped = await db
    .delete(file)
    .where(and(eq(file.ownerId, ownerId), notExists(onProfile), notExists(onApplication)))
    .returning({ storageKey: file.storageKey });
  await Promise.all(dropped.map((item) => deleteFile(item.storageKey)));
}

/** Keep an already checked resume and return the new file's id. */
async function storeResume(ownerId: string, name: string, bytes: Uint8Array) {
  const id = crypto.randomUUID();
  await putFile(id, bytes);
  await db.insert(file).values({
    id,
    ownerId,
    name: name.slice(0, 200) || "resume.pdf",
    size: bytes.length,
    contentType: "application/pdf",
    storageKey: id,
  });
  return id;
}

/**
 * Read a resume PDF with AI and return values for the profile form. Nothing is saved here:
 * the file is stored only when the person saves the profile.
 */
export async function readResume(formData: FormData): Promise<{ draft: ProfileDraft } | { error: string }> {
  const user = await requireUser("/candidate");
  if (!aiConfigured) return { error: "Filling in from a resume is switched off. Please fill in the form yourself." };
  const { bytes, error } = await checkResume(formData.get("resume"));
  if (!bytes) return { error: error ?? "Choose a PDF first." };

  const over = await overDailyLimit(user.id, "resume_read");
  if (over === "person") {
    return { error: "You have had 10 resumes read today. Please fill in the form yourself, or try again tomorrow." };
  }
  if (over) return { error: "Many resumes are being read today. Please fill in the form yourself, or try again tomorrow." };
  return readResumePdf(bytes);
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
  const upload = formData.get("resume");
  const { bytes, error } = await checkResume(upload);
  if (error) return { error };

  // Checked before the file is stored, so a refused form leaves nothing behind.
  if (profileId) {
    const mine = await db.$count(candidateProfile, and(eq(candidateProfile.id, profileId), eq(candidateProfile.userId, user.id)));
    if (!mine) return { error: "Profile not found." };
  } else if ((await db.$count(candidateProfile, eq(candidateProfile.userId, user.id))) >= MAX_PROFILES) {
    return { error: `You can keep up to ${MAX_PROFILES} profiles.` };
  }

  const values = {
    ...parsed.data,
    ...(bytes
      ? { resumeFileId: await storeResume(user.id, (upload as File).name, bytes) }
      : formData.get("removeResume") === "on"
        ? { resumeFileId: null }
        : {}),
  };
  if (profileId) {
    await db
      .update(candidateProfile)
      .set(values)
      .where(and(eq(candidateProfile.id, profileId), eq(candidateProfile.userId, user.id)));
  } else {
    await db.insert(candidateProfile).values({ ...values, userId: user.id });
  }
  await dropUnusedFiles(user.id);
  // After creating a profile from a job page, go back to that job to finish applying.
  redirect(safeNext(formData.get("next"), "/candidate/profiles"));
}

export async function deleteProfile(profileId: string) {
  const user = await requireUser("/candidate");
  if (!isUuid(profileId)) return;
  // Past applications keep their snapshot; only the reusable profile goes away.
  await db
    .delete(candidateProfile)
    .where(and(eq(candidateProfile.id, profileId), eq(candidateProfile.userId, user.id)));
  await dropUnusedFiles(user.id);
  redirect("/candidate/profiles");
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

  const answers: Record<string, string> = {};
  for (const question of target.questions) {
    const raw = formData.get(`answer_${question.id}`);
    const answer = typeof raw === "string" ? raw.trim().slice(0, MAX_ANSWER_LENGTH) : "";
    const choices = question.type === "yes_no" ? ["yes", "no"] : question.type === "choice" ? (question.options ?? []) : null;
    const valid = !answer || !choices || choices.includes(answer);
    if (!valid || (question.required && !answer)) return { error: `Please answer: ${question.label}` };
    answers[question.id] = answer;
  }

  // Reading the profile and storing the application happen as one step, with the profile held still. Otherwise
  // replacing the resume in another tab at the same moment could delete the file this application points to.
  const result = await db.transaction(async (tx) => {
    const [profile] = await tx
      .select()
      .from(candidateProfile)
      .where(and(eq(candidateProfile.id, profileId), eq(candidateProfile.userId, user.id)))
      .limit(1)
      .for("update");
    if (!profile) return { error: "Choose a profile to apply with." };
    if (target.resumeRequired && !profile.resumeFileId && !profile.resumeUrl) {
      return { error: "This job needs a resume. Add one to your profile, then apply." };
    }

    const created = await tx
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
          qualification: profile.qualification,
          workHistory: profile.workHistory,
        },
        answers,
      })
      .onConflictDoNothing({ target: [application.jobId, application.userId] })
      .returning({ id: application.id });
    return created[0] ? { profileTitle: profile.title } : { error: "You have already applied to this job." };
  });
  if ("error" in result) return { error: result.error ?? "Please try again." };

  await notifyCompany(
    target.companyId,
    {
      title: `New applicant for ${target.title}`,
      body: `${user.name} applied as ${result.profileTitle}.`,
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

/** Accept or decline an interview. The person can change their mind until it starts. */
export async function respondToInterview(interviewId: string, formData: FormData) {
  const user = await requireUser("/candidate");
  const response = formData.get("response");
  if (!isUuid(interviewId) || (response !== "accepted" && response !== "declined")) return;

  const mine = db
    .select({ id: application.id })
    .from(application)
    .where(and(eq(application.userId, user.id), notInArray(application.stage, [...CLOSED_STAGES])));
  const [updated] = await db
    .update(interview)
    .set({ status: response })
    .where(
      and(
        eq(interview.id, interviewId),
        inArray(interview.applicationId, mine),
        ne(interview.status, "cancelled"),
        ne(interview.status, response), // pressing twice is not news
        gt(interview.startsAt, sql`now()`),
      ),
    )
    .returning({ companyId: interview.companyId, applicationId: interview.applicationId, startsAt: interview.startsAt });

  if (updated) {
    const [sent] = await db.select({ jobId: application.jobId }).from(application).where(eq(application.id, updated.applicationId)).limit(1);
    await notifyCompany(updated.companyId, {
      title: response === "accepted" ? `${user.name} confirmed the interview` : `${user.name} cannot make the interview`,
      body: formatDateTime(updated.startsAt),
      href: sent ? `/employer/jobs/${sent.jobId}` : "/employer/interviews",
    });
  }
  refresh();
}

const MAX_ALERTS = 10;

/** Save the current search, so new jobs that match it reach this person. */
export async function saveAlert(formData: FormData) {
  const raw = Object.fromEntries(formData);
  const filters = cleanAlert(raw);
  const query = new URLSearchParams(Object.entries(filters).map(([name, value]) => [name, String(value)]));
  const user = await requireUser(`/jobs?${query}`);
  if (Object.keys(filters).length === 0) redirect("/jobs"); // an alert for every job would only be noise

  if ((await db.$count(jobAlert, eq(jobAlert.userId, user.id))) >= MAX_ALERTS) redirect("/candidate/alerts?full=1");
  await db.insert(jobAlert).values({ userId: user.id, label: alertLabel(filters), filters }).onConflictDoNothing();
  redirect("/candidate/alerts?saved=1");
}

export async function deleteAlert(alertId: string) {
  const user = await requireUser("/candidate/alerts");
  if (!isUuid(alertId)) return;
  await db.delete(jobAlert).where(and(eq(jobAlert.id, alertId), eq(jobAlert.userId, user.id)));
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
  const [withdrawn] = await db
    .update(application)
    .set({ stage: "withdrawn" })
    .where(
      and(
        eq(application.id, applicationId),
        eq(application.userId, user.id),
        notInArray(application.stage, [...CLOSED_STAGES]),
      ),
    )
    .returning({ companyId: application.companyId, jobId: application.jobId });
  if (withdrawn) {
    // A withdrawn application drops off the interviews page, so without this the team would wait for nobody.
    const [posting] = await db.select({ title: job.title }).from(job).where(eq(job.id, withdrawn.jobId)).limit(1);
    await notifyCompany(withdrawn.companyId, {
      title: `${user.name} withdrew their application for ${posting?.title ?? "a job"}`,
      body: "Any interview with them will not take place.",
      href: `/employer/jobs/${withdrawn.jobId}`,
    });
  }
  refresh();
}
