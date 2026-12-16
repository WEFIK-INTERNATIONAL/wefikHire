# Development guide

How to run wefikHire, where to put new code, and the rules that keep it working. Read
[ARCHITECTURE.md](ARCHITECTURE.md) once first.

## Set up

Needs Node.js 22 or newer, pnpm, and Docker.

```bash
docker compose up -d        # PostgreSQL on 127.0.0.1:54329, and a mail catcher on 127.0.0.1:8025
cp .env.example .env        # then set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm install
pnpm db:migrate
pnpm db:seed                # demo employer, candidate, admin and six jobs
pnpm dev                    # http://localhost:3000
```

**Email in development.** `.env.example` points `SMTP_URL` at Mailpit, the mail catcher started by
`docker compose`. Nothing leaves your machine: every email the app sends appears at
http://localhost:8025. A new account you create will be asked to confirm its email, so open that inbox
and click the link. To work with email switched off, remove `SMTP_URL` from `.env`.

**AI in development.** Filling a profile from a resume is off until `.env` has an `ANTHROPIC_API_KEY`. The tests do
not need one: `lib/resume-ai.test.ts` runs the real client against a local server.

**Uploads in development** are written to `.data/uploads/`, which git ignores.

The demo sign-ins are at the top of [db/seed.ts](../db/seed.ts): an employer who owns a verified company,
a candidate with two profiles, a platform admin, and three made-up applicants for the shop job. All three are marked as having confirmed their
email. The seed can be run again safely and refuses to run in production.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Development server |
| `pnpm build` | Production build. Needs the database running and migrated |
| `pnpm start` | Serve the production build |
| `pnpm test` | Unit tests (`lib/*.test.ts`, Node's built-in test runner) |
| `pnpm typecheck` | TypeScript. Run `pnpm exec next typegen` first after adding or moving a route |
| `pnpm lint` | ESLint |
| `pnpm db:generate` | Write a migration from changes in `db/schema.ts` |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:seed` | Insert demo data |
| `pnpm brand:build` | Redraw every logo file and site icon from `lib/brand.ts` |
| `pnpm admin:grant <email>` | Make an existing account a platform admin |

Before you push: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

## Where things go

| You are adding | Put it in |
| --- | --- |
| A page | `app/(main)/<route>/page.tsx` (centred layout). Only the home page lives outside `(main)` |
| A public JSON endpoint | `app/api/v1/<...>/route.ts` |
| Something that writes | A server action in `lib/employer-actions.ts`, `lib/candidate-actions.ts`, `lib/admin-actions.ts` or `lib/account-actions.ts` |
| A file the person downloads | A `route.ts` beside the page it belongs to, with the same access check as that page (see `app/files/[id]/route.ts`) |
| Sending an email | Usually `notify` (below). For anything else, `sendMail` from `lib/mailer.ts` |
| Reading or writing an uploaded file | `lib/storage.ts`, and only there |
| A page in the candidate, employer or staff area | The page, then its tab in that area's `layout.tsx` |
| A search filter | `JobFilters` and `jobConditions` in `lib/jobs.ts`, then the form and chips in `app/(main)/jobs/page.tsx`. If it makes sense in an alert, also `lib/alert-filters.ts` |
| Something the AI should read from a resume | The schema and `toProfileDraft` in `lib/resume-ai.ts`, then `ProfileForm` |
| A cached public query | `lib/jobs.ts` |
| A form's rules | A schema in `lib/validation.ts` |
| A list of choices | `lib/taxonomy.ts` |
| A table or column | `db/schema.ts`, then a migration |
| A reusable piece of UI | `components/` |
| A colour, radius or font | `app/globals.css` and [DESIGN.md](../DESIGN.md) |

## Rules

### Every write checks who is calling

A server action is a public endpoint: anyone can call it with any arguments. So each one begins with
`requireUser`, `requireWorkspace` (or the local `requireWriter`) or `requireAdmin`, validates its input
with `parseForm` or `isUuid`, and filters its query by the caller's own `user.id` or `company.id`. Never
trust an id from the form to decide whose data to change.

### Pages follow the Suspense pattern

This Next.js version prerenders a shell for every page. Anything that reads the session, the URL or fresh
data must be inside a `<Suspense>` boundary in the page file:

```tsx
export default function ThingPage(props: PageProps<"/thing/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/thing/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/thing/${id}`);
  // read and render
}
```

If you skip this, the development overlay shows an "Issue" or "Insight" badge at the bottom-left. Read it:
it names the file and line. The common causes:

| Message mentions | Fix |
| --- | --- |
| URL data outside of Suspense | Move the `await params` or `await searchParams` into `Content` |
| Uncached data outside of Suspense | Same pattern for the database read |
| `new Date()` while prerendering | Call it after `requireUser()` or `await io()`, pass `now` as a prop, or compute it in SQL |

The framework's own guides are in `node_modules/next/dist/docs/`. They are the reference for this exact
version and differ from older tutorials.

### After a write, refresh what changed

- The page the person is on: call `refresh()` or `redirect(...)`.
- Cached public data: call `updateTag(...)` with the tags in the table in
  [ARCHITECTURE.md](ARCHITECTURE.md#cache-tags).

### Forms

Use `ActionForm` for any form that can fail. The action has the signature
`(state: FormState, formData: FormData) => Promise<FormState>`, returns `{ error: "..." }` to show a
message, and redirects or returns `null` on success. Write error messages a shop owner can act on.

Give every control native validation too (`required`, `type`, `maxLength`, `min`), so most mistakes are
caught before the request.

Plain `<form action={serverAction.bind(null, id)}>` is fine for one-button actions that cannot fail in a
way the person can fix (move stage, remove, mark as read).

### Showing text people typed

Render it as text. Never use `dangerouslySetInnerHTML` with it. For links people typed (website, resume,
proof), validate with `optionalLink` when saving and check `isHttpUrl` again when rendering.

### Design

Use the class strings in `components/styles.ts` and the token names in [DESIGN.md](../DESIGN.md). No raw
colour values in components. Every control needs a label, a visible focus state and a 44px touch target.

## Recipes

### Add a field to jobs

1. Column in `db/schema.ts`, then `pnpm db:generate && pnpm db:migrate`.
2. Rule in `jobInput` (`lib/validation.ts`).
3. Input in `components/job-form.tsx`.
4. Show it on `app/(main)/jobs/[slug]/page.tsx`. Add it to `lib/jsonld.ts` if Google's JobPosting has a
   matching property, and to `app/api/v1/jobs/[slug]/route.ts` if it is public.
5. A case in `lib/core.test.ts`.
6. Update [DATA-MODEL.md](DATA-MODEL.md).

### Add a choice to a list (for example a new employment type)

1. Add the value and label to the object in `lib/taxonomy.ts`.
2. If the list is a database enum (see [DATA-MODEL.md](DATA-MODEL.md#enums)): `pnpm db:generate && pnpm db:migrate`.
3. For employment types, also map it in `GOOGLE_EMPLOYMENT_TYPE` in `lib/jsonld.ts`. TypeScript will tell
   you if you forget.

### Add a notification

Call `notify`, `notifyCompany` or `notifyAdmins` from the server action after the write succeeds. Give it
a title that makes sense on its own and an `href` that starts with `/`. The title becomes the email's
subject and the body its text, so write both to be read out of context. Add the event to the table in
[ARCHITECTURE.md](ARCHITECTURE.md#notifications).

### Accept another kind of upload

1. Add the checks beside `isPdf` in `lib/storage.ts`: a size limit, and a test of the file's first bytes.
   Never trust the file name or the type the browser reports.
2. Store it the way `storeResume` in `lib/candidate-actions.ts` does: `putFile` under a new random id,
   then a `file` row.
3. Decide who may open it and add that case to `app/files/[id]/route.ts`. Anyone not covered must get
   "not found".
4. If the file can be bigger than 2 MB, raise `bodySizeLimit` in `next.config.ts` and read "Uploads" in
   [DEPLOYMENT.md](DEPLOYMENT.md) first.

### Record a staff action

Call `audit(admin, "What happened", targetName, detail)` in `lib/admin-actions.ts` after the write. It
shows at the bottom of `/admin`.

### Gate an action on a confirmed email

`if (needsEmailVerification(user)) return { error: "..." }` after `requireUser`. Use it for actions that
put something in front of other people. Do not use it for browsing or applying.

### Add an icon

Add its paths to `components/icons.tsx`: 24 by 24 viewBox, line style, no fill.

### Add a page only staff may see

Put it under `app/(main)/admin/`, start `Content` with `await requireAdmin()`, and start every action it
uses the same way.

## Testing

- **Unit tests** cover the pure logic: validation, formatting, redirects, structured data, CSV output and
  the upload checks. Add a case when you add a rule.
- **Every push** runs lint, typecheck, tests and build in `.github/workflows/ci.yml`.
- **Flows** (sign in, post, apply, moderate) have been checked by hand in the browser, not by automated
  tests. End-to-end tests are on the [roadmap](ROADMAP.md).
- To check a flow by hand, use the three demo accounts and the checklist in
  [CONTRIBUTING.md](../CONTRIBUTING.md).

## Things that will surprise you

- **A change made straight in the database does not clear cached pages.** Go through the app, or restart
  the dev server.
- **Route types are generated.** After adding, moving or renaming a route, run `pnpm exec next typegen`
  (or just `pnpm dev`) before `pnpm typecheck`.
- **`db/schema.ts` imports with relative paths**, not `@/`, because the migration tool loads it outside
  Next.js.
- **Streaming hides errors from the status code.** A missing job renders the "not found" page with status
  200. That is expected with this rendering model.
- **New accounts cannot create a company or publish until their email is confirmed**, when `SMTP_URL` is
  set. If a test account seems stuck, open http://localhost:8025 and click its link.
- **Email is sent after the response.** A notification email arrives a moment after the page updates, and
  a failure appears only in the server log.
- **`lib/storage.ts` marks its file paths with `turbopackIgnore` comments.** Without them the build
  traces the whole project into the server bundle and warns. Keep them when editing.
- **The header bell count** is read on each request; it does not update live while a page is open.
- **A constant exported from a `"use client"` file is not that constant on the server.** A server file
  that imports it gets a placeholder function. Put shared constants in a plain module such as
  `lib/format.ts` (this is why `THEME_KEY` lives there). TypeScript does not catch this.
