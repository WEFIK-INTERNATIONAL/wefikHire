# Development guide

How to run wefikHire, where to put new code, and the rules that keep it working. Read
[ARCHITECTURE.md](ARCHITECTURE.md) once first.

## Set up

Needs Node.js 22 or newer, pnpm, and Docker.

```bash
docker compose up -d        # PostgreSQL on 127.0.0.1:54329
cp .env.example .env        # then set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm install
pnpm db:migrate
pnpm db:seed                # demo employer, candidate, admin and six jobs
pnpm dev                    # http://localhost:3000
```

The demo sign-ins are at the top of [db/seed.ts](../db/seed.ts): an employer who owns a verified company,
a candidate with two profiles, and a platform admin. The seed can be run again safely and refuses to run
in production.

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
| `pnpm admin:grant <email>` | Make an existing account a platform admin |

Before you push: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

## Where things go

| You are adding | Put it in |
| --- | --- |
| A page | `app/(main)/<route>/page.tsx` (centred layout). Only the home page lives outside `(main)` |
| A public JSON endpoint | `app/api/v1/<...>/route.ts` |
| Something that writes | A server action in `lib/employer-actions.ts`, `lib/candidate-actions.ts` or `lib/admin-actions.ts` |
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
a title that makes sense on its own and an `href` that starts with `/`. Add the event to the table in
[ARCHITECTURE.md](ARCHITECTURE.md#notifications).

### Add an icon

Add its paths to `components/icons.tsx`: 24 by 24 viewBox, line style, no fill.

### Add a page only staff may see

Put it under `app/(main)/admin/`, start `Content` with `await requireAdmin()`, and start every action it
uses the same way.

## Testing

- **Unit tests** cover the pure logic: validation, formatting, redirects, structured data. Add a case when
  you add a rule.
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
- **The header bell count** is read on each request; it does not update live while a page is open.
- **A constant exported from a `"use client"` file is not that constant on the server.** A server file
  that imports it gets a placeholder function. Put shared constants in a plain module such as
  `lib/format.ts` (this is why `THEME_KEY` lives there). TypeScript does not catch this.
