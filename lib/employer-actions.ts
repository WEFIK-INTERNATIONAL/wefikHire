"use server";

import { and, count, eq, ne, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { application, company, companyMember, job } from "@/db/schema";
import { db } from "@/lib/db";
import { slugify } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { getWorkspace, requireUser, requireWorkspace } from "@/lib/session";
import { STAGE, WRITE_ROLES, keys } from "@/lib/taxonomy";
import { type FormState, companyInput, isUuid, jobInput, parseForm } from "@/lib/validation";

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
  const { company: employer } = await requireWriter();
  if (jobId !== null && !isUuid(jobId)) return { error: "Job not found." };

  const parsed = parseForm(jobInput, formData);
  if (!parsed.ok) return { error: parsed.error };
  const { deadline, ...input } = parsed.data;
  const publishing = input.status === "published";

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
  redirect(`/employer/jobs/${saved[0].id}`);
}

export async function moveApplication(applicationId: string, formData: FormData) {
  const { company: employer } = await requireWriter();
  // Only the candidate can withdraw; employers choose among the remaining stages.
  const stage = z.enum(keys(STAGE)).exclude(["withdrawn"]).safeParse(formData.get("stage"));
  if (!isUuid(applicationId) || !stage.success) return;

  await db
    .update(application)
    .set({ stage: stage.data })
    .where(
      and(
        eq(application.id, applicationId),
        eq(application.companyId, employer.id),
        ne(application.stage, "withdrawn"),
      ),
    );
  refresh();
}
