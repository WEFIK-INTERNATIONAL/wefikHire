import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { SITE_NAME } from "@/lib/format";
import { mailConfigured, sendMail } from "@/lib/mailer";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    // Signing in never needs a verified email: many job seekers barely use email. Verification is
    // required only for hiring actions (see needsEmailVerification in lib/session.ts).
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: `Reset your ${SITE_NAME} password`,
        text: `Hello ${user.name},\n\nOpen this link to choose a new password. It works once and expires in an hour.\n\n${url}\n\nIf you did not ask for this, you can ignore this email.`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: mailConfigured,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: `Confirm your email for ${SITE_NAME}`,
        text: `Hello ${user.name},\n\nOpen this link to confirm that this email address is yours.\n\n${url}\n\nIf you did not create a ${SITE_NAME} account, you can ignore this email.`,
      });
    },
  },
  databaseHooks: {
    session: {
      create: {
        // Every way of signing in ends by creating a session, so this one check covers them all.
        before: async ({ userId }) => {
          const blocked = await db.$count(schema.userSuspension, eq(schema.userSuspension.userId, userId));
          if (blocked) {
            throw new APIError("FORBIDDEN", { message: "This account is blocked. Contact us if you think this is a mistake." });
          }
        },
      },
    },
  },
  // ponytail: the built-in rate limiter counts in memory, per server instance.
  // Switch to `rateLimit: { storage: "database" }` before running more than one instance.
  // nextCookies must stay last: it lets server actions set the session cookie.
  plugins: [nextCookies()],
});
