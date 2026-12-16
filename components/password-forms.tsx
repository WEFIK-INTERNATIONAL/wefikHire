"use client";

import { createAuthClient } from "better-auth/react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { button, input, link } from "./styles";
import { Field } from "./ui";

const authClient = createAuthClient();

const errorBox = "rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger empty:hidden";

/** Asks for a reset link. Always answers the same way, so it never reveals whether an email has an account. */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setPending(true);
    await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setSent(true);
  }

  if (sent) {
    return (
      <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-brand">
        If that email has an account, a reset link is on its way. It works for one hour.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="Email">
        <input name="email" type="email" required autoComplete="email" className={input} />
      </Field>
      <button type="submit" disabled={pending} className={`${button} w-full`}>
        {pending ? "Please wait…" : "Send reset link"}
      </button>
    </form>
  );
}

/** Sets a new password using the token from the emailed link. */
export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newPassword = String(new FormData(event.currentTarget).get("password"));
    setPending(true);
    setError(null);
    const result = await authClient.resetPassword({ newPassword, token });
    if (result.error) {
      setError(result.error.message ?? "This link no longer works. Ask for a new one.");
      setPending(false);
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-brand">
        Your password is changed.{" "}
        <Link href="/sign-in" className={link}>
          Sign in
        </Link>
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="New password" hint="At least 8 characters.">
        <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={input} />
      </Field>
      <p role="alert" className={errorBox}>
        {error}
      </p>
      <button type="submit" disabled={pending} className={`${button} w-full`}>
        {pending ? "Please wait…" : "Change password"}
      </button>
    </form>
  );
}
