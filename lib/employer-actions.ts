"use server";

import { and, count, eq, ne, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import {
  application,
  applicationNote,
  company,
  companyMember,
  job,
  user as userTable,
  verificationRequest,
} from "@/db/schema";
import { sendJobAlerts } from "@/lib/alerts";
import { db } from "@/lib/db";
import { slugify } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { notify, notifyAdmins } from "@/lib/notifications";
import { getWorkspace, needsEmailVerification, requireUser, requireWorkspace } from "@/lib/session";
import { MEMBER_ROLE, STAGE, TEAM_ADMIN_ROLES, WRITE_ROLES, keys } from "@/lib/taxonomy";
import {
  type FormState,
  companyInput,
  isUuid,
  jobInput,
  memberInput,
  noteInput,
  parseForm,
  verificationInput,
} from "@/lib/validation";

// Unverified employers may keep only a few jobs open: cheap posting must not mean free spam.
const UNVERIFIED_OPEN_JOBS = 3;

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

export async function moveApplication(applicationId: string, formData: FormData) {
  const { company: employer } = await requireWriter();
  // Only the candidate can withdraw; employers choose among the remaining stages.
  const stage = z.enum(keys(STAGE)).exclude(["withdrawn"]).safeParse(formData.get("stage"));
  if (!isUuid(applicationId) || !stage.success) return;

  const [moved] = await db
    .update(application)
    .set({ stage: stage.data })
    .where(
      and(
        eq(application.id, applicationId),
        eq(application.companyId, employer.id),
        ne(application.stage, "withdrawn"),
        ne(application.stage, stage.data), // moving to the same stage is not news
      ),
    )
    .returning({ userId: application.userId, jobId: application.jobId });

  if (moved) {
    const [posting] = await db.select({ title: job.title }).from(job).where(eq(job.id, moved.jobId)).limit(1);
    const title = posting?.title ?? "a job";
    await notify(
      [moved.userId],
      stage.data === "rejected"
        ? { title: `Update on your application for ${title}`, body: "The employer has decided not to move forward this time.", href: "/candidate" }
        : { title: `Your application for ${title} is now: ${STAGE[stage.data]}`, href: "/candidate" },
    );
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
    body: parsed.data.body,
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

/** Add someone who already has an account to this company's hiring team. */
export async function addMember(_: FormState, formData: FormData): Promise<FormState> {
  const { company: employer } = await requireTeamAdmin();
  const parsed = parseForm(memberInput, formData);
  if (!parsed.ok) return { error: parsed.error };

  const [person] = await db
    .select({ id: userTable.id, emailVerified: userTable.emailVerified })
    .from(userTable)
    .where(eq(userTable.email, parsed.data.email))
    .limit(1);
  if (!person) {
    return { error: "No account uses that email yet. Ask them to create a free wefikHire account first." };
  }
  // Without this, someone could sign up with a colleague's address and be handed that colleague's access.
  if (needsEmailVerification(person)) {
    return { error: "That person has not confirmed their email yet. Ask them to open the link we sent them." };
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
