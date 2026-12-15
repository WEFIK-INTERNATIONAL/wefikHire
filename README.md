# wefikHire

**Post once. Hire anywhere.** A hiring platform that combines a job marketplace, a lightweight applicant tracking system and (next) an embeddable hiring engine, all on one job database.

## What works today

- **Marketplace** — home page, search with filters (keyword, city, employment type, work arrangement, category, industry), job pages, and a hosted careers page per company.
- **Employers** — company workspace, one posting form for every kind of work, screening questions, an applicant pipeline from New to Hired, and pause / close / automatic expiry.
- **Candidates** — one account with several professional profiles, apply with the profile that fits, track and withdraw applications. Applying is free.
- **SEO** — `JobPosting` structured data that disappears when a job closes or expires, canonical URLs, `sitemap.xml` and `robots.txt`.
- **Public API** — `GET /api/v1/companies/{slug}/jobs` returns a company's open jobs as JSON with CORS enabled. Website widgets and plugins will build on it.
- **Trust basics** — unverified companies can keep three jobs open at a time; every employer query is scoped to its own company.

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · PostgreSQL with Drizzle ORM · Better Auth.

## Run it locally

Needs Node.js 22+, pnpm and Docker.

```bash
docker compose up -d        # Postgres on 127.0.0.1:54329
cp .env.example .env        # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm install
pnpm db:migrate
pnpm db:seed                # optional demo employer, candidate and jobs
pnpm dev
```

Open http://localhost:3000. The demo sign-in details are at the top of [db/seed.ts](db/seed.ts).

`pnpm build` reads the database to prerender the home page, so the database must be reachable at build time.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the development server |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm test` | Unit tests for validation, formatting and structured data |
| `pnpm typecheck` / `pnpm lint` | TypeScript and ESLint |
| `pnpm db:generate` | Create a SQL migration after changing `db/schema.ts` |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:seed` | Insert demo data (refuses to run in production) |

## Where things live

| Path | Contents |
| --- | --- |
| `app/` | Pages and route handlers: marketplace, `employer/`, `candidate/`, `api/` |
| `components/` | Shared UI and the job, profile and sign-in forms |
| `lib/taxonomy.ts` | Employment types, stages and other enums with their labels |
| `lib/jobs.ts` | Cached public queries and the single definition of an "open" job |
| `lib/*-actions.ts` | Server actions. Each one checks the session and company before writing |
| `lib/validation.ts` | Form validation |
| `db/schema.ts` | Database tables. `db/migrations/` holds the generated SQL |

## Not built yet

Payments and job credits · email, SMS and Telegram notifications · employer verification workflow and admin moderation · reporting a suspicious job · resume file uploads (a profile currently holds a resume link) · team invitations · the embeddable widget, WordPress plugin and React SDK · SEO landing pages by city and category · regional languages.
