import { and, eq, gt, sql } from "drizzle-orm";
import { usageEvent } from "@/db/schema";
import { db } from "@/lib/db";

/** Things that cost money or reach people outside the site, so each has a ceiling for one day. */
const DAILY_LIMITS = {
  resume_read: { person: 10, everyone: 1000 },
  invitation: { person: 20, everyone: 2000 },
};

/**
 * Count one use and say whether it goes over a limit: the person's own, or the whole site's.
 * The use is counted before the check, so several requests at once cannot all slip under the limit.
 */
export async function overDailyLimit(userId: string, kind: keyof typeof DAILY_LIMITS): Promise<"person" | "everyone" | null> {
  const [use] = await db.insert(usageEvent).values({ userId, kind }).returning({ id: usageEvent.id });
  const [{ mine, all }] = await db
    .select({
      mine: sql<number>`count(*) filter (where ${usageEvent.userId} = ${userId})::int`,
      all: sql<number>`count(*)::int`,
    })
    .from(usageEvent)
    .where(and(eq(usageEvent.kind, kind), gt(usageEvent.createdAt, sql`now() - interval '1 day'`)));

  const limit = DAILY_LIMITS[kind];
  const over = mine > limit.person ? "person" : all > limit.everyone ? "everyone" : null;
  if (over) await db.delete(usageEvent).where(eq(usageEvent.id, use.id)); // a refused use is not a use
  return over;
}
