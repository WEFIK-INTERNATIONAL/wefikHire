import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true },
  // ponytail: the built-in rate limiter counts in memory, per server instance.
  // Switch to `rateLimit: { storage: "database" }` before running more than one instance.
  // nextCookies must stay last: it lets server actions set the session cookie.
  plugins: [nextCookies()],
});
