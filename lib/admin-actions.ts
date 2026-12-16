"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import {
  auditLog,
  company,
  job,
  jobReport,
  platformAdmin,
  session,
  supportRequest,
  user,
  userSuspension,
  verificationRequest,
} from "@/db/schema";
import { db } from "@/lib/db";
import { notifyCompany } from "@/lib/notifications";
import { requireAdmin } from "@/lib/session";
import { REPORT_REASON, VERIFICATION, keys } from "@/lib/taxonomy";
import { isUuid } from "@/lib/validation";

// Every action here starts with requireAdmin(): platform staff only.
// Every action that changes something also writes one line to the audit log.

/** The reason stored on a job that is down because its whole company is suspended. */
const COMPANY_SUSPENDED = "Company suspended";

const shortText = (formData: FormData, field: string) => {
  const value = formData.get(field);
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 500) : null;
};

const audit = (actor: { id: string; name: string }, action: string, target: string, detail?: string | null) =>
  db.insert(auditLog).values({ actorId: actor.id, actorName: actor.name, action, target, detail: detail ?? null });

/** A company's public details changed: refresh its careers page, its job pages and the listings. */
function refreshCompany(slug: string) {
  updateTag(`company:${slug}`);
  updateTag("jobs");
}

async function setVerification(companyId: string, level: keyof typeof VERIFICATION) {
  const [updated] = await db
    .update(company)
    .set({ verification: level })
    .where(eq(company.id, companyId))
    .returning({ slug: company.slug, name: company.name });
  if (updated) refreshCompany(updated.slug);
  return updated;
}

export async function reviewVerification(requestId: string, formData: FormData) {
  const admin = await requireAdmin();
  const decision = z.enum(["approved", "rejected"]).safeParse(formData.get("decision"));
  if (!isUuid(requestId) || !decision.success) return;
  const note = shortText(formData, "note");

  // Only a pending request can be decided, so two admins cannot both act on it.
  const [request] = await db
    .update(verificationRequest)
    .set({ status: decision.data, reviewNote: note, reviewedBy: admin.id, reviewedAt: new Date() })
    .where(and(eq(verificationRequest.id, requestId), eq(verificationRequest.status, "pending")))
    .returning({ companyId: verificationRequest.companyId });
  if (!request) return;

  const approved = decision.data === "approved";
  const [target] = approved
    ? [await setVerification(request.companyId, "verified")]
    : await db.select({ name: company.name }).from(company).where(eq(company.id, request.companyId)).limit(1);
  await audit(admin, approved ? "Approved verification" : "Declined verification", target?.name ?? "Unknown company", note);
  await notifyCompany(request.companyId, {
    title: approved ? "Your company is now verified" : "Your verification request was not approved",
    body: note ?? (approved ? "Your jobs now show the Verified badge." : "You can send a new request with more details."),
    href: "/employer/verification",
  });
  refresh();
}

/** Set a company's level directly, for example to mark a long-standing employer as trusted. */
export async function setCompanyVerification(companyId: string, formData: FormData) {
  const admin = await requireAdmin();
  const level = z.enum(keys(VERIFICATION)).safeParse(formData.get("level"));
  if (!isUuid(companyId) || !level.success) return;
  const updated = await setVerification(companyId, level.data);
  if (updated) await audit(admin, `Set level to ${VERIFICATION[level.data]}`, updated.name);
  refresh();
}

/**
 * Suspend a whole company: it can no longer publish, and every job it has up is taken down.
 * Jobs that staff had already taken down for their own reason keep that reason.
 */
export async function suspendCompany(companyId: string, formData: FormData) {
  const admin = await requireAdmin();
  if (!isUuid(companyId)) return;
  const reason = shortText(formData, "reason");
  if (!reason) return; // the form requires it; the employer and the audit log both need to know why

  const [suspended] = await db
    .update(company)
    .set({ suspendedAt: new Date(), suspendedReason: reason })
    .where(and(eq(company.id, companyId), isNull(company.suspendedAt)))
    .returning({ slug: company.slug, name: company.name });
  if (!suspended) return;

  await db
    .update(job)
    .set({ suspendedAt: new Date(), suspendedReason: COMPANY_SUSPENDED })
    .where(and(eq(job.companyId, companyId), isNull(job.suspendedAt)));
  refreshCompany(suspended.slug);
  await audit(admin, "Suspended company", suspended.name, reason);
  await notifyCompany(companyId, {
    title: `${suspended.name} has been suspended`,
    body: `Reason: ${reason}. Your jobs are hidden from candidates. Contact support if you think this is a mistake.`,
    href: "/employer",
  });
  refresh();
}

/** Lift a suspension, and put back the jobs that were down only because of it. */
export async function restoreCompany(companyId: string) {
  const admin = await requireAdmin();
  if (!isUuid(companyId)) return;

  const [restored] = await db
    .update(company)
    .set({ suspendedAt: null, suspendedReason: null })
    .where(eq(company.id, companyId))
    .returning({ slug: company.slug, name: company.name });
  if (!restored) return;

  await db
    .update(job)
    .set({ suspendedAt: null, suspendedReason: null })
    .where(and(eq(job.companyId, companyId), eq(job.suspendedReason, COMPANY_SUSPENDED)));
  refreshCompany(restored.slug);
  await audit(admin, "Restored company", restored.name);
  await notifyCompany(companyId, { title: `${restored.name} is active again`, href: "/employer" });
  refresh();
}

/**
 * Block a person: they are signed out everywhere and cannot sign in (see the session hook in lib/auth.ts).
 * Their applications stay with the employers who received them. Staff cannot be blocked from here.
 */
export async function blockPerson(userId: string, formData: FormData) {
  const admin = await requireAdmin();
  const reason = shortText(formData, "reason");
  if (!reason) return; // the form requires it; the activity log needs to say why

  const [person] = await db
    .select({ name: user.name, staff: platformAdmin.userId })
    .from(user)
    .leftJoin(platformAdmin, eq(platformAdmin.userId, user.id))
    .where(eq(user.id, userId))
    .limit(1);
  if (!person || person.staff) return;

  const [blocked] = await db
    .insert(userSuspension)
    .values({ userId, reason })
    .onConflictDoNothing()
    .returning({ userId: userSuspension.userId });
  // Blocked first, then signed out, so nobody can sign straight back in between the two.
  await db.delete(session).where(eq(session.userId, userId));
  if (blocked) await audit(admin, "Blocked person", person.name, reason);
  refresh();
}

export async function unblockPerson(userId: string) {
  const admin = await requireAdmin();
  const removed = await db.delete(userSuspension).where(eq(userSuspension.userId, userId)).returning({ userId: userSuspension.userId });
  if (!removed[0]) return;
  const [person] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId)).limit(1);
  await audit(admin, "Unblocked person", person?.name ?? "Unknown person");
  refresh();
}

/** Staff have answered a message from the Contact page. */
export async function resolveSupportRequest(requestId: string) {
  const admin = await requireAdmin();
  if (!isUuid(requestId)) return;
  const [closed] = await db
    .update(supportRequest)
    .set({ resolvedAt: new Date() })
    .where(and(eq(supportRequest.id, requestId), isNull(supportRequest.resolvedAt)))
    .returning({ subject: supportRequest.subject });
  if (closed) await audit(admin, "Closed message", closed.subject);
  refresh();
}

/** Close a report: dismiss it, or take the job down (which also settles every other open report on it). */
export async function resolveReport(reportId: string, formData: FormData) {
  const admin = await requireAdmin();
  const decision = z.enum(["dismiss", "remove"]).safeParse(formData.get("decision"));
  if (!isUuid(reportId) || !decision.success) return;

  const [report] = await db
    .select({ jobId: jobReport.jobId, reason: jobReport.reason, jobTitle: job.title })
    .from(jobReport)
    .innerJoin(job, eq(job.id, jobReport.jobId))
    .where(and(eq(jobReport.id, reportId), eq(jobReport.status, "open")))
    .limit(1);
  if (!report) return;
  const resolved = { resolvedBy: admin.id, resolvedAt: new Date() };

  if (decision.data === "dismiss") {
    await db.update(jobReport).set({ status: "dismissed", ...resolved }).where(eq(jobReport.id, reportId));
    await audit(admin, "Dismissed report", report.jobTitle, REPORT_REASON[report.reason]);
  } else {
    const [removed] = await db
      .update(job)
      .set({ suspendedAt: new Date(), suspendedReason: REPORT_REASON[report.reason] })
      .where(eq(job.id, report.jobId))
      .returning({ id: job.id, slug: job.slug, title: job.title, companyId: job.companyId });
    await db
      .update(jobReport)
      .set({ status: "actioned", ...resolved })
      .where(and(eq(jobReport.jobId, report.jobId), eq(jobReport.status, "open")));
    await audit(admin, "Took job down", report.jobTitle, REPORT_REASON[report.reason]);
    if (removed) {
      updateTag("jobs");
      updateTag(`job:${removed.slug}`);
      await notifyCompany(removed.companyId, {
        title: `"${removed.title}" was taken down`,
        body: `Reason: ${REPORT_REASON[report.reason]}. Reply to support if you think this is a mistake.`,
        href: `/employer/jobs/${removed.id}`,
      });
    }
  }
  refresh();
}

/** Put a job that was taken down back up. */
export async function restoreJob(jobId: string) {
  const admin = await requireAdmin();
  if (!isUuid(jobId)) return;
  const [restored] = await db
    .update(job)
    .set({ suspendedAt: null, suspendedReason: null })
    .where(eq(job.id, jobId))
    .returning({ id: job.id, slug: job.slug, title: job.title, companyId: job.companyId });
  if (restored) {
    updateTag("jobs");
    updateTag(`job:${restored.slug}`);
    await audit(admin, "Restored job", restored.title);
    await notifyCompany(restored.companyId, {
      title: `"${restored.title}" is visible again`,
      href: `/employer/jobs/${restored.id}`,
    });
  }
  refresh();
}
