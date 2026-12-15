# Deployment and outside services

wefikHire is not deployed yet and uses no outside accounts. This file says what each planned account is
for, exactly where it connects in the code, and the order to do things in. Tick items off here as they
are done.

## What runs today

| Piece | Local setup | In production it needs |
| --- | --- | --- |
| The app | `pnpm dev` | A Node.js 22+ host |
| PostgreSQL | Docker, `docker-compose.yml` | A managed PostgreSQL database |

## Environment variables

These four are all the app reads today. `.env.example` lists them.

| Variable | Used for | Example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection | `postgres://user:pass@host:5432/db` |
| `BETTER_AUTH_SECRET` | Signs sessions. Long, random, secret, different per environment | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | The site's own address, for auth | `https://hire.wefik.in` |
| `NEXT_PUBLIC_SITE_URL` | Canonical links, sitemap, structured data, the embed snippet shown to employers | `https://hire.wefik.in` |

`BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` must be the real public address. If they are wrong, sign-in
fails and search engines are sent to the wrong place. Never commit `.env`.

## The accounts you plan to add

### Vercel: hosts the app

- [ ] Import the GitHub repository as a project. The framework is detected.
- [ ] Add a PostgreSQL database from the Vercel Marketplace (or use the one on Render, below) and make
      sure `DATABASE_URL` is set for Production and Preview.
- [ ] Set the other three variables.
- [ ] Set the build command to `pnpm db:migrate && pnpm build`. The build prerenders the home page from
      the database, so the database must exist and be migrated first.
- [ ] Deploy, then run the checks at the end of this file.

Preview deployments each get their own address. Either give previews their own database or accept that
they share one; do not point previews at the production database.

### A subdomain of wefik: the public address

For example `hire.wefik.in`.

- [ ] Add the domain to the hosting project.
- [ ] Create the DNS record the host asks for (in Cloudflare, below).
- [ ] Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` to `https://hire.wefik.in` and redeploy.
- [ ] Tell employers already using the widget or the WordPress plugin the address, if it changed.

### Cloudflare: DNS, protection, file storage

| Use | Where it connects |
| --- | --- |
| DNS for the subdomain | No code change |
| Rate limiting and bot rules in front of the site | No code change. First targets: `/api/auth/*`, `/api/v1/*`, `/jobs` search |
| R2 object storage for resumes, company logos and verification documents | Replaces `resume_url` and `proof_url` links with uploads. Touches `components/profile-form.tsx`, `lib/validation.ts` and the verification form |
| Turnstile on sign-up and report forms | `components/auth-form.tsx`, `app/(main)/jobs/[slug]/report/page.tsx` |

If the site is proxied through Cloudflare while hosted on Vercel, follow both providers' current guidance
for that setup before turning the proxy on.

### Render: database or background workers

Two possible uses. Decide which before creating anything:

- **PostgreSQL**, as an alternative to a Marketplace database. Only `DATABASE_URL` changes.
- **A background worker** for jobs that should not run inside a web request: sending notifications by
  email, SMS and Telegram; later resume parsing and search indexing. The worker reads the `notification`
  table (see "Notifications" in [ARCHITECTURE.md](ARCHITECTURE.md)). It does not exist yet.

### Redis: shared short-lived state

Nothing needs Redis while the app runs as a single instance. It becomes necessary for:

| Use | Where it connects |
| --- | --- |
| Sign-in rate limiting across instances | `lib/auth.ts`, see the comment on `rateLimit` |
| A queue between the app and the notification worker | New code in `lib/notifications.ts` and the worker |
| Rate limiting the public API and search | New code in `app/api/v1/` and `lib/jobs.ts`, unless Cloudflare rules cover it |

### Firebase: decide the purpose first

Firebase is not used. The two uses that fit this product:

- **Phone number sign-in by OTP.** Most job seekers here have a phone number before an email address.
  This would sit beside Better Auth, or be replaced by Better Auth's own phone plugin with an SMS provider.
  Choose one; running two auth systems is costly.
- **Push notifications** through Cloud Messaging, as another channel reading the `notification` table.

## Accounts the roadmap needs that are not on your list

| Need | For |
| --- | --- |
| An email sending service | Notification emails, email verification, password reset. This is the next feature after deploying |
| A payment gateway with UPI and subscriptions | Job credits and employer plans |
| An SMS provider | Phone OTP, if not Firebase |
| Google Search Console, Bing Webmaster Tools | Submitting the sitemap and watching indexing |
| A Google Cloud project | The Indexing API for job pages (optional) |
| An error monitoring service | Knowing when production breaks |

## First deployment, step by step

1. Create the database. Copy its connection string.
2. Create the hosting project from the repository. Set the four variables.
3. Set the build command to `pnpm db:migrate && pnpm build`. Deploy.
4. Open the site and create your own account through "Create an account".
5. From a machine that has the production `DATABASE_URL` in its environment, run
   `pnpm admin:grant you@yourdomain`. You can now open `/admin`.
6. Do **not** run `pnpm db:seed`. It refuses to run in production, and demo accounts have a known password.
7. Run the checks below.
8. Add the site to Google Search Console and submit `/sitemap.xml`.

## Checks after every deployment

- [ ] The home page loads and lists jobs.
- [ ] `/robots.txt` and `/sitemap.xml` show the production address, not `localhost`.
- [ ] A job page's source contains `application/ld+json` and a canonical link with the production address.
- [ ] Sign up, sign out, sign in.
- [ ] Post a job as an employer; it appears on the home page within a minute.
- [ ] Apply to it as a candidate; the employer's bell shows 1.
- [ ] `/api/v1/companies/<your-company>/jobs` returns JSON.
- [ ] The embed snippet on the employer page shows the production address.
- [ ] `/admin` answers "not found" for a non-admin account.

## Before real users

Not optional. Each is tracked in [ROADMAP.md](ROADMAP.md) or [SECURITY.md](SECURITY.md).

- [ ] Email verification and password reset
- [ ] Rate limits that work across instances
- [ ] Privacy policy and terms, and the account deletion and data export flows
- [ ] Database backups switched on and a restore tested
- [ ] Error monitoring
- [ ] Automated checks on every push
