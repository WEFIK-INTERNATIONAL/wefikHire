import nodemailer, { type Transporter } from "nodemailer";
import { SITE_NAME, SITE_URL } from "@/lib/format";

/**
 * Email is off until SMTP_URL is set. Any provider that offers SMTP works.
 * Features that depend on email check this flag: with email off, nothing asks people to verify
 * an address and no email is attempted.
 */
export const mailConfigured = Boolean(process.env.SMTP_URL);

// One connection pool, reused across dev hot reloads.
const globalForMail = globalThis as unknown as { mailer?: Transporter };
const transporter = () => (globalForMail.mailer ??= nodemailer.createTransport(process.env.SMTP_URL));

/** Send one plain-text email. Returns false, without trying, when email is off. Throws if sending fails. */
export async function sendMail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (!mailConfigured) return false;
  await transporter().sendMail({
    from: process.env.MAIL_FROM ?? `${SITE_NAME} <no-reply@localhost>`,
    to,
    subject,
    text: `${text}\n\n--\n${SITE_NAME}\n${SITE_URL}`,
  });
  return true;
}
