import { and, eq } from "drizzle-orm";
import { company, job, jobAlert } from "@/db/schema";
import { db } from "@/lib/db";
import { jobConditions } from "@/lib/jobs";
import { notify } from "@/lib/notifications";

/**
 * Tell everyone whose saved search matches this job. Runs after the response, when a job is first published.
 * ponytail: one small query per distinct saved search. Fine for thousands of alerts; past that, move it to a worker.
 */
export async function sendJobAlerts(jobId: string) {
  try {
    const alerts = await db.select({ userId: jobAlert.userId, filters: jobAlert.filters }).from(jobAlert);
    const searches = new Map<string, { filters: (typeof alerts)[number]["filters"]; userIds: string[] }>();
    for (const { userId, filters } of alerts) {
      const key = JSON.stringify(filters);
      const search = searches.get(key) ?? { filters, userIds: [] };
      search.userIds.push(userId);
      searches.set(key, search);
    }

    const matched = new Set<string>();
    for (const { filters, userIds } of searches.values()) {
      const [hit] = await db
        .select({ id: job.id })
        .from(job)
        .innerJoin(company, eq(company.id, job.companyId))
        .where(and(eq(job.id, jobId), jobConditions(filters)))
        .limit(1);
      if (hit) userIds.forEach((id) => matched.add(id));
    }
    if (matched.size === 0) return;

    const [posting] = await db
      .select({ title: job.title, city: job.city, slug: job.slug, companyName: company.name })
      .from(job)
      .innerJoin(company, eq(company.id, job.companyId))
      .where(eq(job.id, jobId))
      .limit(1);
    if (!posting) return;
    await notify([...matched], {
      title: `New job: ${posting.title} in ${posting.city}`,
      body: `${posting.companyName} just posted a job that matches your alert.`,
      href: `/jobs/${posting.slug}`,
    });
  } catch (error) {
    console.error("Could not send job alerts", jobId, error); // the job itself is already published
  }
}
