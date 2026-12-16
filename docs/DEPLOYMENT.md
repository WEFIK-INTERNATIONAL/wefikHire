# Deployment and outside services

wefikHire is not deployed yet and uses no outside accounts. Email and uploads work locally through
stand-ins (a mail catcher and a folder on disk). This file says what each planned account is
for, exactly where it connects in the code, and the order to do things in. Tick items off here as they
are done.

## What runs today

| Piece | Local setup | In production it needs |
| --- | --- | --- |
| The app | `pnpm dev` | A Node.js 22+ host |
| PostgreSQL | Docker, `docker-compose.yml` | A managed PostgreSQL database |
| Email | Mailpit in Docker catches every message; read them at `http://localhost:8025` | Any service that offers SMTP. Set `SMTP_URL` and `MAIL_FROM` |
| Uploaded resumes | A folder, `.data/uploads` | Object storage, or a host with a permanent disk. See "Uploads" below |

## Environment variables

These are all the app reads today. `.env.example` lists them. The first four are required.

| Variable | Used for | Example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection | `postgres://user:pass@host:5432/db` |
| `BETTER_AUTH_SECRET` | Signs sessions. Long, random, secret, different per environment | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | The site's own address, for auth | `https://hire.wefik.in` |
| `NEXT_PUBLIC_SITE_URL` | Canonical links, sitemap, structured data, the embed snippet shown to employers | `https://hire.wefik.in` |
| `SMTP_URL` | Sending email. Leave it unset and no email is sent, and nobody is asked to confirm their email | `smtps://user:pass@smtp.example.com:465` |
| `MAIL_FROM` | The sender shown on emails. Must be an address the email service lets you send from | `wefikHire <no-reply@wefik.in>` |
| `ANTHROPIC_API_KEY` | Filling a profile from a resume with AI. Leave it unset and the option does not appear | a key from the Claude Console |
| `SUPPORT_EMAIL` | An address shown on the Contact page, which people who are signed out or blocked need | `help@wefik.in` |
| `STORAGE_DIR` | Folder for uploaded files. Defaults to `.data/uploads` | `/var/data/uploads` |

`BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` must be the real public address. If they are wrong, sign-in
fails, the links in emails point to the wrong place, and search engines are sent to the wrong place.
Never commit `.env`. `SMTP_URL` and `ANTHROPIC_API_KEY` are secrets: treat them like `BETTER_AUTH_SECRET`.

## AI resume reading

The app sends the chosen PDF to Anthropic's Claude API from the server and shows the answer in the form.

- [ ] Create a key in the [Claude Console](https://platform.claude.com), in a workspace of its own, and set a
      monthly spend limit there. The app's own limits (`READS_PER_PERSON` and `READS_PER_DAY` in
      `lib/candidate-actions.ts`) are the second line, not the first.
- [ ] Set `ANTHROPIC_API_KEY` and restart. The card on the profile form changes to “Upload your resume and we
      fill this in”.
- [ ] Try it with ten real resumes, including a scanned one and one that is not in English. This has not been
      done: it was built against a stand-in.
- [ ] Check Anthropic's data terms against your privacy notice. `/privacy` tells people the file is sent.

The model is `MODEL` in `lib/resume-ai.ts`. A smaller model costs less; compare the results on the same ten
resumes before changing it. Reading can take half a minute, so the host must allow a request that long.

## Uploads

Resumes are written by `lib/storage.ts` to `STORAGE_DIR` and read back through `/files/{id}`, which checks
who is asking. Two things to know before deploying:

- **A host without a permanent disk loses the files** on every deploy and does not share them between
  instances. Vercel is such a host. Before deploying there, replace the bodies of `putFile`, `getFile`
  and `deleteFile` in `lib/storage.ts` with calls to object storage (Cloudflare R2, below). The `file`
  table, the upload form and the download route stay as they are. Keep the bucket private; the download
  route is the access check.
- **Upload size.** Resumes are capped at 2 MB and the server accepts form posts up to 3 MB
  (`next.config.ts`). Vercel's own limit on a request is 4.5 MB, so this fits. Raising the cap beyond
  that needs direct-to-storage uploads.

On a host with a permanent disk (a Render web service with a disk, a VPS), set `STORAGE_DIR` to a path on
that disk and include it in backups.

## Automated checks

`.github/workflows/ci.yml` runs on every push to `main` and on every pull request: install, migrate a
throwaway PostgreSQL, lint, typecheck, tests, build. It needs no secrets.

## The accounts you plan to add

### Vercel: hosts the app

- [ ] Import the GitHub repository as a project. The framework is detected.
- [ ] Add a PostgreSQL database from the Vercel Marketplace (or use the one on Render, below) and make
      sure `DATABASE_URL` is set for Production and Preview.
- [ ] Set the other three required variables, and `SMTP_URL` and `MAIL_FROM` once there is an email
      service.
- [ ] Move uploads to object storage first (see "Uploads" above), or accept that resumes uploaded on
      Vercel will disappear.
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
| R2 object storage for resumes and company logos, then verification documents | `lib/storage.ts` only: `putFile`, `getFile`, `deleteFile`. Both kinds of upload already work against a local folder. Verification documents need their own form |
| Turnstile on sign-up and report forms | `components/auth-form.tsx`, `app/(main)/jobs/[slug]/report/page.tsx` |

If the site is proxied through Cloudflare while hosted on Vercel, follow both providers' current guidance
for that setup before turning the proxy on.

### Render: database or background workers

Two possible uses. Decide which before creating anything:

- **PostgreSQL**, as an alternative to a Marketplace database. Only `DATABASE_URL` changes.
- **A background worker** for jobs that should not run inside a web request: retrying emails that failed
  (rows in `notification` with no `emailed_at`), SMS and Telegram; later resume parsing and search
  indexing. Email is sent today by the app itself, right after the response (see "Notifications" in
  [ARCHITECTURE.md](ARCHITECTURE.md)). The worker does not exist yet.
- **The app itself**, with a permanent disk, if you would rather not move uploads to object storage yet.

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
| An email sending service with SMTP | Notification emails, email confirmation, password reset. The code is in place: set `SMTP_URL` and `MAIL_FROM`. Set up the sender domain's SPF and DKIM records as the service instructs, or mail lands in spam |
| A payment gateway with UPI and subscriptions | Job credits and employer plans |
| An SMS provider | Phone OTP, if not Firebase |
| Google Search Console, Bing Webmaster Tools | Submitting the sitemap and watching indexing |
| A Google Cloud project | The Indexing API for job pages (optional) |
| An error monitoring service | Knowing when production breaks |

## First deployment, step by step

1. Create the database. Copy its connection string.
2. Create the hosting project from the repository. Set the four required variables, and the email and
   storage ones if you have those services.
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
- [ ] With email switched on: a new sign-up receives the confirmation email and its link points to the
      production address; "Forgot your password?" sends a working link.
- [ ] Upload a PDF resume on a profile, apply with it, and open it from the employer's applicant list.
      Redeploy and open it again.

## Before real users

Not optional. Each is tracked in [ROADMAP.md](ROADMAP.md) or [SECURITY.md](SECURITY.md).

- [x] Email confirmation and password reset (built; they switch on when `SMTP_URL` is set)
- [ ] A real email service, with the sender domain's SPF and DKIM records
- [ ] Uploads on storage that survives a deploy
- [ ] Rate limits that work across instances
- [x] Account deletion and data export (on the account page)
- [ ] Privacy notice and terms checked by a lawyer (drafts are at `/privacy` and `/terms`)
- [ ] `SUPPORT_EMAIL` set
- [ ] Resume reading tried with real resumes, and a spend limit set
- [ ] Database backups switched on and a restore tested
- [ ] Error monitoring
- [x] Automated checks on every push
