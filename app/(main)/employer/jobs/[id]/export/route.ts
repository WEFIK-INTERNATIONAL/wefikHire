import { and, desc, eq } from "drizzle-orm";
import { application, job } from "@/db/schema";
import { db } from "@/lib/db";
import { formatDate, toCsv } from "@/lib/format";
import { getWorkspace } from "@/lib/session";
import { EDUCATION, STAGE } from "@/lib/taxonomy";
import { isUuid } from "@/lib/validation";

const notFound = () => new Response("Not found", { status: 404 });

/** A job's applicants as a spreadsheet file. Scoped to the caller's own company like every employer read. */
export async function GET(_request: Request, { params }: RouteContext<"/employer/jobs/[id]/export">) {
  const { id } = await params;
  const workspace = await getWorkspace();
  if (!workspace || !isUuid(id)) return notFound();

  const [posting] = await db
    .select({ slug: job.slug, questions: job.questions })
    .from(job)
    .where(and(eq(job.id, id), eq(job.companyId, workspace.company.id)))
    .limit(1);
  if (!posting) return notFound();

  const applicants = await db
    .select()
    .from(application)
    .where(and(eq(application.jobId, id), eq(application.companyId, workspace.company.id)))
    .orderBy(desc(application.createdAt));

  const header = [
    "Name",
    "Email",
    "Phone",
    "Profile",
    "City",
    "Experience (years)",
    "Education",
    "Skills",
    "Languages",
    "Stage",
    "Applied",
    ...posting.questions.map((question) => question.label),
  ];
  const rows = applicants.map(({ snapshot, answers, stage, createdAt }) => [
    snapshot.name,
    snapshot.email,
    snapshot.phone,
    snapshot.title,
    snapshot.city,
    snapshot.experienceYears,
    EDUCATION[snapshot.education as keyof typeof EDUCATION] ?? snapshot.education,
    snapshot.skills.join("; "),
    snapshot.languages.join("; "),
    STAGE[stage],
    formatDate(createdAt),
    ...posting.questions.map((question) => answers[question.id] ?? ""),
  ]);

  // The leading mark tells Excel the file is UTF-8, so names and the rupee sign survive.
  return new Response(`﻿${toCsv([header, ...rows])}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="applicants-${posting.slug}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
