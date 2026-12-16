"use client";

import { createAuthClient } from "better-auth/react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { button, input, link } from "./styles";
import { Field } from "./ui";

const authClient = createAuthClient();

/** Email + password sign-in or sign-up. `next` must already be a validated same-site path. */
export function AuthForm({ mode, next }: { mode: "sign-in" | "sign-up"; next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setPending(true);
    setError(null);

    const result =
      mode === "sign-up"
        ? await authClient.signUp.email({ name: String(form.get("name")), email, password })
        : await authClient.signIn.email({ email, password });

    if (result.error) {
      setError(result.error.message ?? "Something went wrong. Please try again.");
      setPending(false);
      return;
    }
    // A full navigation, so every server-rendered part of the page sees the new session.
    window.location.assign(next);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {mode === "sign-up" && (
        <Field label="Your name">
          <input name="name" required maxLength={80} autoComplete="name" className={input} />
        </Field>
      )}
      <Field label="Email">
        <input name="email" type="email" required autoComplete="email" className={input} />
      </Field>
      <Field label="Password" hint={mode === "sign-up" ? "At least 8 characters." : undefined}>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
          className={input}
        />
      </Field>
      <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm font-medium text-danger empty:hidden">
        {error}
      </p>
      {mode === "sign-up" && (
        <p className="text-sm text-muted">
          By creating an account you agree to the{" "}
          <Link href="/terms" className={link}>
            terms
          </Link>{" "}
          and to{" "}
          <Link href="/privacy" className={link}>
            how we use your data
          </Link>
          .
        </p>
      )}
      <button type="submit" disabled={pending} className={`${button} w-full`}>
        {pending ? "Please wait…" : mode === "sign-up" ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}
