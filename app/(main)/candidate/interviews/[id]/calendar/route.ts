import { and, eq } from "drizzle-orm";
import { application, company, interview, job } from "@/db/schema";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/format";
import { interviewIcs } from "@/lib/ics";
import { getUser } from "@/lib/session";
import { isUuid } from "@/lib/validation";

/** The candidate's own interview as a calendar file. */
export async function GET(_request: Request, { params }: RouteContext<"/candidate/interviews/[id]/calendar">) {
  const { id } = await params;
  const user = await getUser();
  if (!user || !isUuid(id)) return new Response("Not found", { status: 404 });

  const [found] = await db
    .select({ interview, jobTitle: job.title, companyName: company.name })
    .from(interview)
    .innerJoin(application, eq(application.id, interview.applicationId))
    .innerJoin(job, eq(job.id, application.jobId))
    .innerJoin(company, eq(company.id, interview.companyId))
    .where(and(eq(interview.id, id), eq(application.userId, user.id)))
    .limit(1);
  if (!found) return new Response("Not found", { status: 404 });

  const { id: uid, startsAt, minutes, place, createdAt } = found.interview;
  return new Response(
    interviewIcs({
      id: uid,
      startsAt,
      minutes,
      place,
      title: `Interview: ${found.jobTitle} at ${found.companyName}`,
      url: `${SITE_URL}/candidate`,
      stamp: createdAt,
    }),
    {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="interview.ics"',
        "Cache-Control": "private, no-store",
      },
    },
  );
}
