<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## wefikHire project rules

Everything above is managed by Next.js. These rules are the project's own.

Read before changing anything:

- `docs/ROADMAP.md`: what is built, what is left, what each remaining piece needs.
- `docs/DEVELOPMENT.md`: where code goes, the rules, and step-by-step recipes.
- `docs/ARCHITECTURE.md`: tenancy, caching, the Suspense pattern every page follows.
- `docs/PRODUCT.md`: product decisions that are already made. Do not reopen them.

Rules that are easy to break:

1. Every server action starts with `requireUser`, `requireWorkspace` or `requireAdmin`, validates input
   with `parseForm` or `isUuid`, and scopes its query by the caller's own user or company id.
2. Every page that reads the session, the URL or fresh data does it inside a `<Suspense>` boundary in the
   page file (default export renders the boundary, an async `Content` component does the reading).
3. The meaning of an "open" job is the `isLive` expression in `lib/jobs.ts`. Reuse it; never rewrite it.
4. After a write, call `updateTag` for the cached data it changed (tags are listed in
   `docs/ARCHITECTURE.md`) and `refresh()` or `redirect()` for the current page.
5. Enum values and labels live in `lib/taxonomy.ts`. Colours and shapes live in `app/globals.css` and
   `components/styles.ts`, documented in `DESIGN.md`. No raw colour values in components.
6. Text typed by people is rendered as text. Links typed by people are checked with `isHttpUrl`.
7. Do not add an outside service, a dependency or a deployment without being asked. Accounts are added
   by the owners; `docs/DEPLOYMENT.md` says where each one connects.
8. Finish a change by updating the docs named in the table at the end of `CONTRIBUTING.md`.

Before finishing: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
