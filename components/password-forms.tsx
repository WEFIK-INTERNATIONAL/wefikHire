"use client";

import { createAuthClient } from "better-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { button, buttonQuiet, input, link } from "./styles";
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

type Result = { error?: { message?: string } | null };

/** Runs one account change and reports how it went. The request goes to the sign-in service, so its rate limits apply. */
function useAccountChange(success: string) {
  const [state, setState] = useState<{ pending?: boolean; error?: string; done?: string }>({});
  const router = useRouter();
  async function run(change: () => Promise<Result>, form?: HTMLFormElement) {
    setState({ pending: true });
    const result = await change().catch((): Result => ({ error: {} }));
    if (result.error) return setState({ error: result.error.message ?? "Something went wrong. Please try again." });
    form?.reset();
    setState({ done: success });
    router.refresh();
  }
  return { ...state, run };
}

function Outcome({ error, done }: { error?: string; done?: string }) {
  return (
    <>
      <p role="alert" className={errorBox}>
        {error}
      </p>
      <p role="status" className="text-sm font-medium text-brand empty:hidden">
        {done}
      </p>
    </>
  );
}

/** Change the name employers and team members see. Applications already sent keep the old one. */
export function NameForm({ name }: { name: string }) {
  const { run, pending, ...outcome } = useAccountChange("Your name is saved.");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const next = String(new FormData(event.currentTarget).get("name")).trim();
        void run(() => authClient.updateUser({ name: next }));
      }}
      className="space-y-4"
    >
      <Field label="Your name">
        {/* The pattern needs one visible character, so a name of only spaces is refused. */}
        <input name="name" required maxLength={80} pattern=".*\S.*" title="Enter your name" autoComplete="name" defaultValue={name} className={input} />
      </Field>
      <Outcome {...outcome} />
      <button type="submit" disabled={pending} className={buttonQuiet}>
        {pending ? "Please wait…" : "Save name"}
      </button>
    </form>
  );
}

/** Change the password while signed in. Every other device is signed out. */
export function ChangePasswordForm() {
  const { run, pending, ...outcome } = useAccountChange("Your password is changed. Other devices are signed out.");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        void run(
          () =>
            authClient.changePassword({
              currentPassword: String(data.get("current")),
              newPassword: String(data.get("password")),
              revokeOtherSessions: true,
            }),
          form,
        );
      }}
      className="space-y-4"
    >
      <Field label="Current password">
        <input name="current" type="password" required maxLength={128} autoComplete="current-password" className={input} />
      </Field>
      <Field label="New password" hint="At least 8 characters.">
        <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={input} />
      </Field>
      <Outcome {...outcome} />
      <button type="submit" disabled={pending} className={buttonQuiet}>
        {pending ? "Please wait…" : "Change password"}
      </button>
    </form>
  );
}
