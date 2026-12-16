import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/password-forms";
import { card, link } from "@/components/styles";
import { mailConfigured } from "@/lib/mailer";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className={`${card} mx-auto max-w-md p-5 sm:p-8`}>
      <h1 className="text-2xl font-semibold">Forgot your password?</h1>
      {mailConfigured ? (
        <>
          <p className="mb-6 mt-2 text-muted">Enter your email and we will send you a link to choose a new one.</p>
          <ForgotPasswordForm />
        </>
      ) : (
        <p className="mt-3 text-muted">
          Password reset by email is not switched on yet. Please contact support to regain access.
        </p>
      )}
      <p className="mt-6 text-sm text-muted">
        Remembered it?{" "}
        <Link href="/sign-in" className={link}>
          Sign in
        </Link>
      </p>
    </div>
  );
}
