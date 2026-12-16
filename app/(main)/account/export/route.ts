import { desc, eq } from "drizzle-orm";
import {
  application,
  candidateProfile,
  company,
  companyMember,
  file,
  interview,
  job,
  jobAlert,
  jobReport,
  notification,
  savedJob,
  supportRequest,
  userSettings,
} from "@/db/schema";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

/** Everything the platform holds about the signed-in person, as one JSON download. */
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });

  const [settings, profiles, applications, saved, reports, notifications, memberships, files, alerts, messages, interviews] = await Promise.all([
    db.select().from(userSettings).where(eq(userSettings.userId, user.id)),
    db.select().from(candidateProfile).where(eq(candidateProfile.userId, user.id)),
    db
      .select({
        job: job.title,
        company: company.name,
        stage: application.stage,
        appliedAt: application.createdAt,
        sharedProfile: application.snapshot,
        answers: application.answers,
      })
      .from(application)
      .innerJoin(job, eq(job.id, application.jobId))
      .innerJoin(company, eq(company.id, application.companyId))
      .where(eq(application.userId, user.id))
      .orderBy(desc(application.createdAt)),
    db
      .select({ job: job.title, savedAt: savedJob.createdAt })
      .from(savedJob)
      .innerJoin(job, eq(job.id, savedJob.jobId))
      .where(eq(savedJob.userId, user.id)),
    db
      .select({ job: job.title, reason: jobReport.reason, details: jobReport.details, status: jobReport.status, reportedAt: jobReport.createdAt })
      .from(jobReport)
      .innerJoin(job, eq(job.id, jobReport.jobId))
      .where(eq(jobReport.reporterId, user.id)),
    db
      .select({ title: notification.title, body: notification.body, sentAt: notification.createdAt, readAt: notification.readAt })
      .from(notification)
      .where(eq(notification.userId, user.id))
      .orderBy(desc(notification.createdAt)),
    db
      .select({ company: company.name, role: companyMember.role, since: companyMember.createdAt })
      .from(companyMember)
      .innerJoin(company, eq(company.id, companyMember.companyId))
      .where(eq(companyMember.userId, user.id)),
    db.select({ name: file.name, size: file.size, uploadedAt: file.createdAt }).from(file).where(eq(file.ownerId, user.id)),
    db.select({ alert: jobAlert.label, since: jobAlert.createdAt }).from(jobAlert).where(eq(jobAlert.userId, user.id)),
    db
      .select({ subject: supportRequest.subject, message: supportRequest.message, sentAt: supportRequest.createdAt })
      .from(supportRequest)
      .where(eq(supportRequest.userId, user.id)),
    db
      .select({
        job: job.title,
        company: company.name,
        startsAt: interview.startsAt,
        minutes: interview.minutes,
        place: interview.place,
        note: interview.note,
        status: interview.status,
      })
      .from(interview)
      .innerJoin(application, eq(application.id, interview.applicationId))
      .innerJoin(job, eq(job.id, application.jobId))
      .innerJoin(company, eq(company.id, interview.companyId))
      .where(eq(application.userId, user.id)),
  ]);

  const data = {
    exportedAt: new Date().toISOString(),
    account: { name: user.name, email: user.email, emailConfirmed: user.emailVerified, createdAt: user.createdAt },
    settings: settings[0] ? { emailNotifications: settings[0].emailNotifications } : { emailNotifications: true },
    profiles,
    applications,
    savedJobs: saved,
    reports,
    notifications,
    hiringTeams: memberships,
    uploadedFiles: files,
    jobAlerts: alerts,
    interviews,
    messagesToSupport: messages,
  };

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="wefikhire-my-data.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
