import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { ActionForm } from "@/components/action-form";
import { ChangePasswordForm, NameForm } from "@/components/password-forms";
import { buttonQuiet, card, input } from "@/components/styles";
import { Badge, Field, PageHeading } from "@/components/ui";
import { userSettings } from "@/db/schema";
import { deleteAccount, resendVerification, setEmailNotifications } from "@/lib/account-actions";
import { signOut } from "@/lib/auth-actions";
import { db } from "@/lib/db";
import { firstParam } from "@/lib/format";
import { mailConfigured } from "@/lib/mailer";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function AccountPage(props: PageProps<"/account">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/account">) {
  const user = await requireUser("/account");
  const query = await searchParams;
  const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, user.id)).limit(1);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeading title="Account" />

      {firstParam(query.sent) && (
        <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 font-medium text-brand">
          We sent a confirmation link to {user.email}.
        </p>
      )}
      {firstParam(query.saved) && (
        <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 font-medium text-brand">
          Your settings are saved.
        </p>
      )}

      <section className={`${card} p-5 sm:p-6`}>
        <h2 className="text-xl font-semibold">{user.name}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
          {user.email}
          {mailConfigured && (
            <Badge tone={user.emailVerified ? "brand" : "warn"}>{user.emailVerified ? "Confirmed" : "Not confirmed"}</Badge>
          )}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {mailConfigured && !user.emailVerified && (
            <form action={resendVerification}>
              <button type="submit" className={buttonQuiet}>
                Send confirmation link
              </button>
            </form>
          )}
          <form action={signOut}>
            <button type="submit" className={buttonQuiet}>
              Sign out
            </button>
          </form>
        </div>
      </section>

      <section className={`${card} p-5 sm:p-6`}>
        <h2 className="mb-4 text-xl font-semibold">Name and password</h2>
        <NameForm name={user.name} />
        <div className="my-6 border-t border-border" />
        <ChangePasswordForm />
      </section>

      <section className={`${card} p-5 sm:p-6`}>
        <h2 className="text-xl font-semibold">Emails</h2>
        <form action={setEmailNotifications} className="mt-3 space-y-4">
          <label className="flex min-h-11 items-start gap-3">
            <input
              type="checkbox"
              name="emailNotifications"
              defaultChecked={settings?.emailNotifications ?? true}
              className="mt-1 size-5 accent-brand"
            />
            <span>
              Email me about my applications and jobs
              <span className="block text-sm text-muted">
                Every update also appears under the bell. Emails about your password and account are always sent.
              </span>
            </span>
          </label>
          <button type="submit" className={buttonQuiet}>
            Save
          </button>
        </form>
      </section>

      <section className={`${card} p-5 sm:p-6`}>
        <h2 className="text-xl font-semibold">Your data</h2>
        <p className="mt-2 text-muted">
          Download everything wefikHire holds about you: your profiles, applications, saved jobs and notifications.
        </p>
        <a href="/account/export" download className={`${buttonQuiet} mt-4`}>
          Download my data
        </a>
      </section>

      <section className={`${card} border-danger/30 p-5 sm:p-6`}>
        <h2 className="text-xl font-semibold">Delete account</h2>
        <p className="mb-5 mt-2 text-muted">
          This removes your account, profiles, uploaded resumes and applications for good. Employers you applied to
          will no longer see your details. It cannot be undone.
        </p>
        <ActionForm action={deleteAccount} submitLabel="Delete my account">
          <Field label="Type DELETE to confirm">
            <input name="confirm" required autoComplete="off" autoCapitalize="characters" className={input} />
          </Field>
        </ActionForm>
      </section>
    </div>
  );
}
