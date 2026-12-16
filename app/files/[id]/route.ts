import { and, eq, sql } from "drizzle-orm";
import { application, file } from "@/db/schema";
import { db } from "@/lib/db";
import { getUser, getWorkspace, isAdmin } from "@/lib/session";
import { getFile, safeFileName } from "@/lib/storage";
import { isUuid } from "@/lib/validation";

// The same answer for "no such file" and "not yours", so file ids cannot be probed.
const notFound = () => new Response("Not found", { status: 404 });

/**
 * Download an uploaded resume. Allowed for: the person who uploaded it, a member of a company
 * that received an application carrying it, and platform staff. Nobody else, and never by URL alone.
 */
export async function GET(_request: Request, { params }: RouteContext<"/files/[id]">) {
  const { id } = await params;
  const user = await getUser();
  if (!user || !isUuid(id)) return notFound();

  const [record] = await db.select().from(file).where(eq(file.id, id)).limit(1);
  if (!record) return notFound();

  const allowed = record.ownerId === user.id || (await receivedByMyCompany(id)) || (await isAdmin());
  if (!allowed) return notFound();

  const bytes = await getFile(record.storageKey).catch(() => null);
  if (!bytes) return notFound();

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeFileName(record.name)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** True when the signed-in user's company holds an application whose shared profile includes this file. */
async function receivedByMyCompany(fileId: string) {
  const workspace = await getWorkspace();
  if (!workspace) return false;
  const [match] = await db
    .select({ id: application.id })
    .from(application)
    .where(and(eq(application.companyId, workspace.company.id), sql`${application.snapshot}->>'resumeFileId' = ${fileId}`))
    .limit(1);
  return Boolean(match);
}
