"use server";

import { and, eq } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { company, job, jobReport, verificationRequest } from "@/db/schema";
import { db } from "@/lib/db";
import { notifyCompany } from "@/lib/notifications";
import { requireAdmin } from "@/lib/session";
import { REPORT_REASON, VERIFICATION, keys } from "@/lib/taxonomy";
import { isUuid } from "@/lib/validation";

// Every action here starts with requireAdmin(): platform staff only.

const reviewNote = (formData: FormData) => {
  const value = formData.get("note");
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 500) : null;
};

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
    .returning({ slug: company.slug });
  if (updated) refreshCompany(updated.slug);
}

export async function reviewVerification(requestId: string, formData: FormData) {
  const admin = await requireAdmin();
  const decision = z.enum(["approved", "rejected"]).safeParse(formData.get("decision"));
  if (!isUuid(requestId) || !decision.success) return;
  const note = reviewNote(formData);

  // Only a pending request can be decided, so two admins cannot both act on it.
  const [request] = await db
    .update(verificationRequest)
    .set({ status: decision.data, reviewNote: note, reviewedBy: admin.id, reviewedAt: new Date() })
    .where(and(eq(verificationRequest.id, requestId), eq(verificationRequest.status, "pending")))
    .returning({ companyId: verificationRequest.companyId });
  if (!request) return;

  const approved = decision.data === "approved";
  if (approved) await setVerification(request.companyId, "verified");
  await notifyCompany(request.companyId, {
    title: approved ? "Your company is now verified" : "Your verification request was not approved",
    body: note ?? (approved ? "Your jobs now show the Verified badge." : "You can send a new request with more details."),
    href: "/employer/verification",
  });
  refresh();
}

/** Set a company's level directly, for example to mark a long-standing employer as trusted. */
export async function setCompanyVerification(companyId: string, formData: FormData) {
  await requireAdmin();
  const level = z.enum(keys(VERIFICATION)).safeParse(formData.get("level"));
  if (!isUuid(companyId) || !level.success) return;
  await setVerification(companyId, level.data);
  refresh();
}

/** Close a report: dismiss it, or take the job down (which also settles every other open report on it). */
export async function resolveReport(reportId: string, formData: FormData) {
  const admin = await requireAdmin();
  const decision = z.enum(["dismiss", "remove"]).safeParse(formData.get("decision"));
  if (!isUuid(reportId) || !decision.success) return;

  const [report] = await db
    .select({ jobId: jobReport.jobId, reason: jobReport.reason })
    .from(jobReport)
    .where(and(eq(jobReport.id, reportId), eq(jobReport.status, "open")))
    .limit(1);
  if (!report) return;
  const resolved = { resolvedBy: admin.id, resolvedAt: new Date() };

  if (decision.data === "dismiss") {
    await db.update(jobReport).set({ status: "dismissed", ...resolved }).where(eq(jobReport.id, reportId));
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
  await requireAdmin();
  if (!isUuid(jobId)) return;
  const [restored] = await db
    .update(job)
    .set({ suspendedAt: null, suspendedReason: null })
    .where(eq(job.id, jobId))
    .returning({ id: job.id, slug: job.slug, title: job.title, companyId: job.companyId });
  if (restored) {
    updateTag("jobs");
    updateTag(`job:${restored.slug}`);
    await notifyCompany(restored.companyId, {
      title: `"${restored.title}" is visible again`,
      href: `/employer/jobs/${restored.id}`,
    });
  }
  refresh();
}
