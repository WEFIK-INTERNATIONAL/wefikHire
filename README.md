# wefikHire

**Post once. Hire anywhere.** A hiring platform by [WEFIK](https://www.wefik.in): a job marketplace, a
lightweight applicant tracking system and an embeddable hiring engine, on one job database.

## Start here

| I want to | Read |
| --- | --- |
| Understand the product and what is already decided | [docs/PRODUCT.md](docs/PRODUCT.md) |
| See what is built and what is left | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Run it and add code | [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) |
| Understand how it fits together | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Look up a table or column | [docs/DATA-MODEL.md](docs/DATA-MODEL.md) |
| Deploy it, or connect Vercel, Cloudflare, Render, Redis, Firebase | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Use the API, the embed widget or the WordPress plugin | [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) |
| Know what is protected and what is not | [docs/SECURITY.md](docs/SECURITY.md) |
| Match the look | [DESIGN.md](DESIGN.md) |
| Make a change the right way | [CONTRIBUTING.md](CONTRIBUTING.md) |
| See what changed and when | [CHANGELOG.md](CHANGELOG.md) |

## What works today

- **Marketplace.** Home page, search with filters (place, type, pay, freshers, posted date), job pages,
  city pages, a careers page per company.
- **Employers.** Company workspace and team with roles, one posting form for every kind of work,
  screening questions, an applicant pipeline with notes, applicants as CSV, hiring insights, duplicate,
  pause, close and automatic expiry.
- **Candidates.** One account with several profiles, each with its own PDF resume; apply with the one
  that fits, track and withdraw applications, save jobs. Applying is free.
- **Accounts.** Email confirmation, password reset, an email preference, download my data, delete my
  account.
- **Trust.** Employer verification, a limit on open jobs for unverified employers, reporting a job, and an
  admin console to review requests, take jobs down, suspend a company, and see what staff did.
- **Notifications.** An in-app inbox for applicants, employers and staff, with a copy by email.
- **Search engines.** JobPosting structured data that disappears when a job closes, canonical URLs,
  sitemap and robots.
- **Integrations.** A public read-only API, a two-line embed widget for any website, and a WordPress
  plugin.

Email and uploads run locally through stand-ins (a mail catcher and a folder on disk); a real email
service and object storage plug in without code changes elsewhere. Not built: payments, SMS and phone
sign-in, custom domains. Nothing is deployed. The full list is in [docs/ROADMAP.md](docs/ROADMAP.md).

## Run it locally

Needs Node.js 22+, pnpm and Docker.

```bash
docker compose up -d        # PostgreSQL on 127.0.0.1:54329, mail catcher on 127.0.0.1:8025
cp .env.example .env        # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm install
pnpm db:migrate
pnpm db:seed                # demo employer, candidate, admin and jobs
pnpm dev
```

Open http://localhost:3000. The demo sign-ins are at the top of [db/seed.ts](db/seed.ts). Emails the app
sends show up at http://localhost:8025.

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · PostgreSQL with Drizzle ORM ·
Better Auth.

## Repository layout

Everything lives in this one repository.

| Path | Contents |
| --- | --- |
| `app/` | Pages and route handlers. `app/(main)/` holds every page except the home page; `app/api/` the endpoints; `app/files/` the checked download of uploads |
| `components/` | Shared interface pieces and forms |
| `lib/` | Server actions, queries, validation, session, formatting, email (`mailer.ts`) and file storage (`storage.ts`) |
| `db/` | Schema, migrations, seed and the admin-grant script |
| `public/embed/v1/` | The embed widget served to other websites |
| `integrations/wordpress/` | The WordPress plugin |
| `examples/static-site/` | A plain HTML page using the widget |
| `docs/` | The documentation listed above |
| `.github/workflows/` | The checks that run on every push |

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```
