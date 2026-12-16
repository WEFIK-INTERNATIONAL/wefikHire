"use client";

import { type ReactNode, startTransition, useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/lib/validation";
import { button } from "./styles";

/**
 * A form bound to a server action that reports failures as `{ error }`.
 * Shows the error, disables the button while saving, and still works without JavaScript.
 */
export function ActionForm({
  action,
  submitLabel,
  className = "space-y-5",
  busy = false,
  children,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  className?: string;
  /** Holds the submit button back while the form is being changed by something else. */
  busy?: boolean;
  children: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);

  // A form that stays on the page after succeeding (add a person, send an invitation) starts fresh.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending && !state) form.current?.reset();
    wasPending.current = pending;
  }, [pending, state]);

  return (
    <form
      ref={form}
      action={formAction}
      // Dispatching by hand stops React from clearing the fields when the server reports an error.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
      className={className}
    >
      {children}
      <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm font-medium text-danger empty:hidden">
        {state?.error}
      </p>
      <button type="submit" disabled={pending || busy} className={button}>
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
