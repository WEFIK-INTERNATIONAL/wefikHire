import { eq } from "drizzle-orm";
import { company } from "@/db/schema";
import { db } from "@/lib/db";
import { getFile } from "@/lib/storage";
import { isUuid } from "@/lib/validation";

/** A company's logo. Public, like the careers page it appears on. A new logo gets a new key, so this never changes. */
export async function GET(_request: Request, { params }: RouteContext<"/logos/[key]">) {
  const { key } = await params;
  const notFound = () => new Response("Not found", { status: 404 });
  if (!isUuid(key)) return notFound();

  // Only keys that are a company's current logo are served, so this route can never hand out a resume.
  const [found] = await db.select({ type: company.logoType }).from(company).where(eq(company.logoKey, key)).limit(1);
  if (!found?.type) return notFound();
  const bytes = await getFile(key).catch(() => null);
  if (!bytes) return notFound();

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": found.type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
