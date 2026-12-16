import { resendVerification } from "@/lib/account-actions";
import { needsEmailVerification } from "@/lib/session";

/** Shown on dashboards until the person confirms their email. Renders nothing when email is switched off. */
export function VerifyEmailBanner({ user }: { user: { email: string; emailVerified: boolean } }) {
  if (!needsEmailVerification(user)) return null;
  return (
    <div role="status" className="mb-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-warn-soft px-4 py-3 text-warn">
      <p className="font-medium">
        Confirm your email to post jobs and join a hiring team. We sent a link to {user.email}.
      </p>
      <form action={resendVerification}>
        <button type="submit" className="min-h-11 rounded-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand">
          Send it again
        </button>
      </form>
    </div>
  );
}
