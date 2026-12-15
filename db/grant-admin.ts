// Make an existing account a platform admin:  pnpm admin:grant person@example.com
// Admin rights are granted only from the command line, never from the website.
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { platformAdmin, user } from "./schema";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: pnpm admin:grant <email>");

  const [person] = await db.select({ id: user.id, name: user.name }).from(user).where(eq(user.email, email)).limit(1);
  if (!person) throw new Error(`No account uses ${email}. Ask them to sign up first.`);

  await db.insert(platformAdmin).values({ userId: person.id }).onConflictDoNothing();
  console.log(`${person.name} <${email}> is a platform admin. They can open /admin.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
