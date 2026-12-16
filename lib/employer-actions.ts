"use server";

import { and, count, eq, gt, inArray, ne, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import {
  application,
  applicationNote,
  company,
  companyInvitation,
  companyMember,
  interview,
  job,
  user as userTable,
  verificationRequest,
} from "@/db/schema";
import { sendJobAlerts } from "@/lib/alerts";
import { db } from "@/lib/db";
import { MAX_LOGO_BYTES, SITE_NAME, SITE_URL, formatDateTime, slugify } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { mailConfigured, sendMail } from "@/lib/mailer";
import { notify, notifyAdmins, notifyCompany } from "@/lib/notifications";
import { getWorkspace, needsEmailVerification, requireUser, requireWorkspace } from "@/lib/session";
import { deleteFile, imageType, putFile } from "@/lib/storage";
import { overDailyLimit } from "@/lib/usage";
import { INTERVIEW_MODE, MEMBER_ROLE, STAGE, TEAM_ADMIN_ROLES, WRITE_ROLES, keys } from "@/lib/taxonomy";
import {
  type FormState,
  companyInput,
  interviewInput,
  isUuid,
  jobInput,
  memberInput,
  noteInput,
  parseForm,
  verificationInput,
} from "@/lib/validation";

// Unverified employers may keep only a few jobs open: cheap posting must not mean free spam.
const UNVERIFIED_OPEN_JOBS = 3;
const MAX_INVITATIONS = 20;

const suffix = () => crypto.randomUUID().slice(0, 6);

/** Every employer mutation starts here: signed in, in a company, with a role allowed to write. */
async function requireWriter() {
  const workspace = await requireWorkspace();
  if (!WRITE_ROLES.includes(workspace.role)) {
    throw new Error("Your role cannot change jobs or applicants.");
  }
  return workspace;
}

export async function createCompany(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/employer");
  if (await getWorkspace()) redirect("/employer");
  if (needsEmailVerification(user)) {
    return { error: "Confirm your email first. Open the link we sent you, or send it again from your Account page." };
  }

  const parsed = parseForm(companyInput, formData);
  if (!parsed.ok) return { error: parsed.error };

  const base = slugify(parsed.data.name) || "company";
  const [taken] = await db.select({ id: company.id }).from(company).where(eq(company.slug, base)).limit(1);

  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(company)
      .values({ ...parsed.data, slug: taken ? `${base}-${suffix()}` : base })
      .returning({ id: company.id });
    await tx.insert(companyMember).values({ companyId: created.id, userId: user.id, role: "owner" });
  });
  redirect("/employer");
}

/** Change the company's public details, and its logo when a new one is chosen. Owner only. */
export async function updateCompany(_: FormState, formData: FormData): Promise<FormState> {
  const { company: employer } = await requireTeamAdmin();
  const parsed = parseForm(companyInput, formData);
  if (!parsed.ok) return { error: parsed.error };

  const upload = formData.get("logo");
  let logo: { logoKey: string; logoType: string } | undefined;
  if (upload instanceof File && upload.size > 0) {
    if (upload.size > MAX_LOGO_BYTES) return { error: "The logo must be 1 MB or smaller." };
    const bytes = new Uint8Array(await upload.arrayBuffer());
    const logoType = imageType(bytes);
    if (!logoType) return { error: "The logo must be a PNG, JPG or WebP image." };
    // A new key for every logo: browsers may keep the old address for a year.
    logo = { logoKey: crypto.randomUUID(), logoType };
    await putFile(logo.logoKey, bytes);
  }

  await db.update(company).set({ ...parsed.data, ...logo }).where(eq(company.id, employer.id));
  if (logo && employer.logoKey) await deleteFile(employer.logoKey);
  updateTag(`company:${employer.slug}`);
  updateTag("jobs");
  redirect("/employer/company?saved=1");
}

export async function removeLogo() {
  const { company: employer } = await requireTeamAdmin();
  if (!employer.logoKey) return;
  await db.update(company).set({ logoKey: null, logoType: null }).where(eq(company.id, employer.id));
  await deleteFile(employer.logoKey);
  updateTag(`company:${employer.slug}`);
  updateTag("jobs");
  refresh();
}

/** Create a job (jobId null) or update one of this company's jobs. */
export async function saveJob(
  jobId: string | null,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { company: employer, user } = await requireWriter();
  if (jobId !== null && !isUuid(jobId)) return { error: "Job not found." };

  const parsed = parseForm(jobInput, formData);
  if (!parsed.ok) return { error: parsed.error };
  const { deadline, ...input } = parsed.data;
  const publishing = input.status === "published";

  if (publishing && employer.suspendedAt) {
    return { error: "Your company is suspended, so jobs cannot be published. Contact support." };
  }
  if (publishing && needsEmailVerification(user)) {
    return { error: "Confirm your email before publishing. You can save this job as a draft for now." };
  }

  if (publishing && employer.verification === "unverified") {
    const [{ open }] = await db
      .select({ open: count() })
      .from(job)
      .where(and(eq(job.companyId, employer.id), isLive, jobId ? ne(job.id, jobId) : undefined));
    if (open >= UNVERIFIED_OPEN_JOBS) {
      return {
        error: `Unverified companies can keep ${UNVERIFIED_OPEN_JOBS} jobs open at a time. Close another job, or save this one as a draft.`,
      };
    }
  }

  // Alerts go out once, when a job is first published; edits and reopening stay quiet.
  const [before] = jobId
    ? await db.select({ publishedAt: job.publishedAt }).from(job).where(and(eq(job.id, jobId), eq(job.companyId, employer.id))).limit(1)
    : [];
  const values = { ...input, expiresAt: deadline };
  const saved = jobId
    ? await db
        .update(job)
        .set({
          ...values,
          // The first publication date is kept when a job is edited, paused or reopened.
          publishedAt: publishing ? sql`coalesce(${job.publishedAt}, now())` : undefined,
        })
        // Scoped by company: a job id from another tenant matches nothing.
        .where(and(eq(job.id, jobId), eq(job.companyId, employer.id)))
        .returning({ id: job.id, slug: job.slug })
    : await db
        .insert(job)
        .values({
          ...values,
          companyId: employer.id,
          slug: `${slugify(`${input.title} ${input.city}`) || "job"}-${suffix()}`,
          publishedAt: publishing ? new Date() : null,
        })
        .returning({ id: job.id, slug: job.slug });

  if (!saved[0]) return { error: "Job not found." };

  updateTag("jobs");
  updateTag(`job:${saved[0].slug}`);
  if (publishing && !before?.publishedAt) after(() => sendJobAlerts(saved[0].id));
  redirect(`/employer/jobs/${saved[0].id}`);
}

const shortMessage = (formData: FormData) => {
  const value = formData.get("message");
  return typeof value === "string" ? value.trim().slice(0, 1000) || null : null;
};

/**
 * Move one or many applicants to a stage and tell each of them, with an optional message.
 * Used by a single card and by the "move selected" bar; both send the applicants as `ids`.
 */
export async function moveApplications(formData: FormData) {
  const { company: employer } = await requireWriter();
  // Only the candidate can withdraw; employers choose among the remaining stages.
  const stage = z.enum(keys(STAGE)).exclude(["withdrawn"]).safeParse(formData.get("stage"));
  const ids = formData.getAll("ids").filter(isUuid).slice(0, 200);
  if (ids.length === 0 || !stage.success) return;
  const message = shortMessage(formData);

  const moved = await db
    .update(application)
    .set({ stage: stage.data })
    .where(
      and(
        inArray(application.id, ids),
        eq(application.companyId, employer.id),
        ne(application.stage, "withdrawn"),
        ne(application.stage, stage.data), // moving to the same stage is not news
      ),
    )
    .returning({ userId: application.userId, jobId: application.jobId });

  const titles = new Map<string, string>();
  for (const { userId, jobId } of moved) {
    if (!titles.has(jobId)) {
      const [posting] = await db.select({ title: job.title }).from(job).where(eq(job.id, jobId)).limit(1);
      titles.set(jobId, posting?.title ?? "a job");
    }
    const title = titles.get(jobId);
    await notify(
      [userId],
      stage.data === "rejected"
        ? {
            title: `Update on your application for ${title}`,
            body: message ?? "The employer has decided not to move forward this time.",
            href: "/candidate",
          }
        : { title: `Your application for ${title} is now: ${STAGE[stage.data]}`, body: message, href: "/candidate" },
    );
  }
  refresh();
}

/** The candidate and job behind an application, if it belongs to this company. */
async function applicantOf(companyId: string, applicationId: string) {
  const [found] = await db
    .select({ userId: application.userId, stage: application.stage, jobTitle: job.title })
    .from(application)
    .innerJoin(job, eq(job.id, application.jobId))
    .where(and(eq(application.id, applicationId), eq(application.companyId, companyId)))
    .limit(1);
  return found;
}

/** Propose an interview. The candidate is told at once and answers from their applications page. */
export async function scheduleInterview(applicationId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { company: employer } = await requireWriter();
  if (!isUuid(applicationId)) return { error: "Applicant not found." };
  const parsed = parseForm(interviewInput, formData);
  if (!parsed.ok) return { error: parsed.error };

  const applicant = await applicantOf(employer.id, applicationId);
  if (!applicant) return { error: "Applicant not found." };
  if (applicant.stage === "withdrawn") return { error: "This person has withdrawn their application." };

  await db.insert(interview).values({ ...parsed.data, applicationId, companyId: employer.id });
  // Someone already past this point keeps their stage: a second interview is not a step back.
  await db
    .update(application)
    .set({ stage: "interview_scheduled" })
    .where(and(eq(application.id, applicationId), inArray(application.stage, ["new", "review", "shortlisted"])));

  await notify([applicant.userId], {
    title: `Interview for ${applicant.jobTitle} at ${employer.name}`,
    body: [
      `${formatDateTime(parsed.data.startsAt)}, ${parsed.data.minutes} minutes.`,
      `${INTERVIEW_MODE[parsed.data.mode]}: ${parsed.data.place}`,
      parsed.data.note,
      "Please say whether you can make it.",
    ]
      .filter(Boolean)
      .join("\n"),
    href: "/candidate",
  });
  refresh();
  return null;
}

export async function cancelInterview(interviewId: string) {
  const { company: employer } = await requireWriter();
  if (!isUuid(interviewId)) return;
  const [cancelled] = await db
    .update(interview)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(interview.id, interviewId),
        eq(interview.companyId, employer.id),
        ne(interview.status, "cancelled"),
        gt(interview.startsAt, sql`now()`),
      ),
    )
    .returning({ applicationId: interview.applicationId, startsAt: interview.startsAt });
  if (cancelled) {
    const applicant = await applicantOf(employer.id, cancelled.applicationId);
    if (applicant) {
      await notify([applicant.userId], {
        title: `Interview cancelled: ${applicant.jobTitle} at ${employer.name}`,
        body: `The interview on ${formatDateTime(cancelled.startsAt)} will not take place.`,
        href: "/candidate",
      });
    }
  }
  refresh();
}

/** Ask the platform to verify this company. One request can be open at a time. */
export async function requestVerification(_: FormState, formData: FormData): Promise<FormState> {
  const { company: employer, user } = await requireWriter();
  if (employer.verification !== "unverified") return { error: "Your company is already verified." };

  const parsed = parseForm(verificationInput, formData);
  if (!parsed.ok) return { error: parsed.error };

  const [pending] = await db
    .select({ id: verificationRequest.id })
    .from(verificationRequest)
    .where(and(eq(verificationRequest.companyId, employer.id), eq(verificationRequest.status, "pending")))
    .limit(1);
  if (pending) return { error: "A request is already waiting for review." };

  await db.insert(verificationRequest).values({ ...parsed.data, companyId: employer.id, submittedBy: user.id });
  await notifyAdmins({ title: `Verification request from ${employer.name}`, href: "/admin" });
  redirect("/employer/verification");
}

/** Add a private note to an applicant. Everyone on the team except viewers can write notes. */
export async function addNote(applicationId: string, formData: FormData) {
  const { company: employer, user, role } = await requireWorkspace();
  if (role === "viewer" || !isUuid(applicationId)) return;
  const parsed = parseForm(noteInput, formData);
  if (!parsed.ok) return;

  const [target] = await db
    .select({ id: application.id })
    .from(application)
    .where(and(eq(application.id, applicationId), eq(application.companyId, employer.id)))
    .limit(1);
  if (!target) return;

  await db.insert(applicationNote).values({
    applicationId,
    companyId: employer.id,
    authorId: user.id,
    authorName: user.name,
    ...parsed.data,
  });
  refresh();
}

/** Copy a job into a new draft, so a repeat vacancy takes seconds to post. */
export async function duplicateJob(jobId: string) {
  const { company: employer } = await requireWriter();
  if (!isUuid(jobId)) return;
  const [source] = await db
    .select()
    .from(job)
    .where(and(eq(job.id, jobId), eq(job.companyId, employer.id)))
    .limit(1);
  if (!source) return;

  const [created] = await db
    .insert(job)
    .values({
      ...source,
      id: undefined,
      createdAt: undefined,
      updatedAt: undefined,
      slug: `${slugify(`${source.title} ${source.city}`) || "job"}-${suffix()}`,
      title: `${source.title} (copy)`.slice(0, 120),
      status: "draft",
      publishedAt: null,
      suspendedAt: null,
      suspendedReason: null,
    })
    .returning({ id: job.id });
  redirect(`/employer/jobs/${created.id}/edit`);
}

async function requireTeamAdmin() {
  const workspace = await requireWorkspace();
  if (!TEAM_ADMIN_ROLES.includes(workspace.role)) {
    throw new Error("Only the company owner can manage the team.");
  }
  return workspace;
}

/** One open invitation per address. Asking again replaces the role and sends the email again. */
async function inviteByEmail(
  employer: { id: string; name: string },
  { id: inviterId, name: inviter }: { id: string; name: string },
  email: string,
  role: keyof typeof MEMBER_ROLE,
) {
  const open = await db.$count(companyInvitation, eq(companyInvitation.companyId, employer.id));
  if (open >= MAX_INVITATIONS) return { error: `You have ${MAX_INVITATIONS} invitations waiting. Cancel one first.` };
  // Each one emails an address we know nothing about, so inviting and cancelling in a loop has to end somewhere.
  if (await overDailyLimit(inviterId, "invitation")) return { error: "That is enough invitations for one day. Please try again tomorrow." };

  await db
    .insert(companyInvitation)
    .values({ companyId: employer.id, email, role, invitedBy: inviter })
    .onConflictDoUpdate({ target: [companyInvitation.companyId, companyInvitation.email], set: { role, invitedBy: inviter } });

  if (mailConfigured) {
    after(() =>
      sendMail({
        to: email,
        subject: `${inviter} invited you to hire for ${employer.name} on ${SITE_NAME}`,
        text: `${inviter} asked you to join the hiring team at ${employer.name} as ${MEMBER_ROLE[role]}.\n\nSign in or create an account with this email address, then accept here:\n${SITE_URL}/employer\n\nIf you were not expecting this, you can ignore this email.`,
      }).catch((error) => console.error("Could not send invitation", error)),
    );
  }
  refresh();
  return null;
}

/** Add someone to this company's hiring team. Without a confirmed account yet, they get an invitation instead. */
export async function addMember(_: FormState, formData: FormData): Promise<FormState> {
  const { company: employer, user } = await requireTeamAdmin();
  const parsed = parseForm(memberInput, formData);
  if (!parsed.ok) return { error: parsed.error };

  const [person] = await db
    .select({ id: userTable.id, emailVerified: userTable.emailVerified })
    .from(userTable)
    .where(eq(userTable.email, parsed.data.email))
    .limit(1);
  // Adding an unconfirmed account outright would let someone sign up with a colleague's address and be
  // handed that colleague's access. An invitation can be accepted only once the address is confirmed.
  if (!person || needsEmailVerification(person)) {
    return inviteByEmail(employer, user, parsed.data.email, parsed.data.role);
  }

  const [membership] = await db
    .select({ companyId: companyMember.companyId })
    .from(companyMember)
    .where(eq(companyMember.userId, person.id))
    .limit(1);
  if (membership) {
    return {
      error:
        membership.companyId === employer.id
          ? "That person is already on your team."
          : "That person already hires for another company.",
    };
  }

  await db.insert(companyMember).values({ companyId: employer.id, userId: person.id, role: parsed.data.role });
  await notify([person.id], { title: `You were added to the hiring team at ${employer.name}`, href: "/employer" });
  refresh();
  return null;
}

export async function cancelInvitation(invitationId: string) {
  const { company: employer } = await requireTeamAdmin();
  if (!isUuid(invitationId)) return;
  await db
    .delete(companyInvitation)
    .where(and(eq(companyInvitation.id, invitationId), eq(companyInvitation.companyId, employer.id)));
  refresh();
}

/** Accept or decline an invitation sent to the signed-in person's own, confirmed email address. */
export async function answerInvitation(invitationId: string, formData: FormData) {
  const user = await requireUser("/employer");
  if (!isUuid(invitationId) || needsEmailVerification(user)) return;

  const mine = and(eq(companyInvitation.id, invitationId), eq(companyInvitation.email, user.email));
  const accepted = formData.get("answer") === "accept";
  if (accepted && (await getWorkspace())) return; // one company per person for now

  // Removing the invitation and joining happen together, so one invitation can never be used twice.
  const joined = await db.transaction(async (tx) => {
    const [invitation] = await tx.delete(companyInvitation).where(mine).returning();
    if (!invitation || !accepted) return null;
    await tx.insert(companyMember).values({ companyId: invitation.companyId, userId: user.id, role: invitation.role });
    return invitation;
  });
  if (joined) {
    await notifyCompany(joined.companyId, { title: `${user.name} joined your hiring team`, href: "/employer/team" }, user.id);
  }
  redirect("/employer");
}

// Owners are never changed or removed from the team page, which also keeps the last owner in place.
const nonOwnerMember = (companyId: string, userId: string) =>
  and(eq(companyMember.companyId, companyId), eq(companyMember.userId, userId), ne(companyMember.role, "owner"));

export async function updateMemberRole(userId: string, formData: FormData) {
  const { company: employer } = await requireTeamAdmin();
  const role = z.enum(keys(MEMBER_ROLE)).exclude(["owner"]).safeParse(formData.get("role"));
  if (!role.success) return;
  await db.update(companyMember).set({ role: role.data }).where(nonOwnerMember(employer.id, userId));
  refresh();
}

export async function removeMember(userId: string) {
  const { company: employer } = await requireTeamAdmin();
  await db.delete(companyMember).where(nonOwnerMember(employer.id, userId));
  refresh();
}
