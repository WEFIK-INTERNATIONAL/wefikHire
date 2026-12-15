# Roadmap and status

What is built, what is left, and what each remaining piece needs. Update this file in the same change
that finishes or starts a feature.

**Last updated:** 15 December 2026

Status words: **Done** works and was checked in the running app. **Partly** has a usable first version
with gaps listed. **Not started** has no code.

## Where things stand

The marketplace, the employer pipeline, candidate profiles, the admin console, in-app notifications, the
embed widget and the WordPress plugin all work locally. Nothing is deployed. Nothing that needs an outside
account (payments, email, SMS, file storage, custom domains) is built; each has a prepared hook point
described below and in [DEPLOYMENT.md](DEPLOYMENT.md).

## Do next, in this order

1. **Deploy** to a staging address. Everything below builds on a live environment. See
   [DEPLOYMENT.md](DEPLOYMENT.md).
2. **Email delivery** for the notifications that already exist in the database (new applicant, stage
   change, verification result). Smallest step to a product employers can rely on.
3. **Email verification and password reset.** Needs email delivery. Sign-up currently trusts the email
   typed.
4. **Resume upload.** Needs file storage. Profiles hold a link today.
5. **Payments and job credits.** Needs a payment gateway account.
6. **Phase 0 validation**, in parallel with all of the above: interview 15–20 small employers and 20–30
   job seekers, and test the ₹20/₹50/₹100 prices. Not a coding task, and not done.

## Phase 1: marketplace and basic hiring

| Feature | Status | Where | Left to do / needs |
| --- | --- | --- | --- |
| Public job marketplace (home, search, job page) | Done | `app/page.tsx`, `app/(main)/jobs/` | |
| Search and filters | Partly | `lib/jobs.ts` `searchJobs` | Has keyword, city, type, arrangement, category, industry. Missing: salary range, experience, education, shift, benefits, posted date, radius and PIN search |
| Employer sign-up and company profile | Done | `app/(main)/employer/page.tsx` | Company logo and branding need file storage |
| Candidate sign-up | Done | `app/(main)/sign-up/` | Email and phone verification need email and SMS providers |
| Several profiles per candidate | Done | `app/(main)/candidate/` | Visibility controls and searchable profiles are not built |
| Resumes | Partly | `candidate_profile.resume_url` | A link only. Upload, resume builder and parsing need file storage |
| Universal job-posting form | Done | `components/job-form.tsx` | Interview method, joining date, several locations per job, walk-in slots |
| Screening questions | Done | `components/question-builder.tsx` | Text and yes/no. Multiple choice and file answers are not built |
| Quick apply | Done | `lib/candidate-actions.ts` `applyToJob` | |
| Application tracking for candidates | Done | `app/(main)/candidate/page.tsx` | |
| Saved jobs | Done | `saved_job` table, job page, candidate page | Job alerts need email |
| Applicant pipeline | Done | `app/(main)/employer/jobs/[id]/page.tsx` | Fixed stages. Custom stages per job type are Phase 3 |
| Team notes on applicants | Done | same page, `application_note` | |
| Duplicate a job | Done | `duplicateJob` | Named templates are not built |
| Job pause, close, expiry | Done | status field + `expires_at` | |
| Team members and roles | Partly | `app/(main)/employer/team/page.tsx` | Add by email of an existing account. Email invitations need email. One company per user |
| Employer verification | Done | `app/(main)/employer/verification/`, `app/(main)/admin/` | Document upload needs file storage. Company-domain email check needs email |
| Posting limit for unverified employers | Done | `saveJob`, 3 open jobs | |
| Report a job | Done | `app/(main)/jobs/[slug]/report/` | |
| Admin moderation | Partly | `app/(main)/admin/page.tsx` | Has verification queue, report queue, take down, restore, set level. Missing: suspend a company or user, audit log, search, duplicate-job detection |
| In-app notifications | Done | `lib/notifications.ts`, `app/(main)/notifications/` | |
| Email notifications | Not started | hook: `notification` table as outbox | Needs an email provider |
| Payments and job credits | Not started | | Needs a payment gateway (UPI and subscriptions) |
| Mobile-first interface | Done | all pages | Checked at phone width on the home page and widget only |

## Phase 2: career infrastructure

| Feature | Status | Where | Left to do / needs |
| --- | --- | --- | --- |
| Hosted careers page per company | Partly | `app/(main)/companies/[slug]/` | No custom branding or layout options |
| Public jobs API | Partly | `app/api/v1/` | Read-only: company job list and job detail. No keys, no write API, no rate limit |
| Embed widget for any website | Done | `public/embed/v1/widget.js` | Applying happens on wefikHire, not inside the widget. No language option |
| WordPress plugin | Partly | `integrations/wordpress/wefikhire-jobs/` | Shortcode and settings page. Syntax-checked, not yet run in a WordPress site. No Gutenberg block, no Elementor widget, no native job pages |
| React and Next.js SDK | Not started | | A small wrapper around the widget, or server components on the API. Publishing needs an npm account |
| Webhooks | Not started | | Signed events for new application, stage change, job change |
| Custom domains (`careers.company.com`) | Not started | | Needs DNS and hosting accounts |
| JobPosting structured data | Done | `lib/jsonld.ts` | |
| Automatic removal of closed jobs from search | Partly | `isLive` in `lib/jobs.ts` | Markup, sitemap and noindex are handled. Google Indexing API calls need a Google account |
| City landing pages | Done | `app/(main)/jobs/in/[city]/` | Category and type landing pages, and combined ones, are not built |
| Sitemap and robots | Partly | `app/sitemap.ts`, `app/robots.ts` | One sitemap file; split into an index before 45,000 open jobs |
| Zapier, n8n | Not started | | Needs webhooks first |

## Phase 3: advanced hiring

| Feature | Status | Notes |
| --- | --- | --- |
| Custom pipelines per job type | Not started | Stages are a fixed list in `lib/taxonomy.ts` |
| Bulk actions on applicants | Not started | |
| Applicant filters and saved filters | Not started | |
| Tags and custom fields on applicants | Not started | |
| Interview scheduling and self-booking | Not started | Calendar integrations need Google or Microsoft accounts |
| Interview scorecards | Not started | |
| Talent pools | Not started | |
| Resume parsing | Not started | Needs file storage and a parser |
| Offer letters | Not started | |
| Email templates | Not started | Needs email |
| Hiring analytics | Not started | Counts per stage are easy from `application`; views need event tracking |
| Agency accounts (many client companies) | Not started | Today a user belongs to one company: see `getWorkspace` in `lib/session.ts` |
| Campus hiring | Not started | |
| Bulk job creation, CSV import | Not started | |
| Walk-in mode, urgent mode, QR posters, referrals | Not started | |

## Phase 4: distribution and intelligence

| Feature | Status | Needs |
| --- | --- | --- |
| Telegram bot | Not started | A bot token. Link accounts with a one-time code; never use Telegram as the only OTP |
| WhatsApp | Not started | An official WhatsApp Business account |
| SMS OTP | Not started | An SMS provider |
| Passkeys, authenticator app | Not started | Better Auth has plugins for both |
| Regional languages | Not started | Fonts are ready (see [DESIGN.md](../DESIGN.md)); text is hard-coded in English |
| Voice-assisted profile creation | Not started | |
| Job description assistant | Not started | An AI model account |
| Explainable candidate matching | Not started | An AI model account. Must never auto-reject |
| Conversational job search | Not started | |
| Skill assessments | Not started | |
| Posting to other job boards | Not started | |
| White-label, API marketplace | Not started | |

## Platform work that is not a feature

| Item | Status | Notes |
| --- | --- | --- |
| Deployment | Not started | [DEPLOYMENT.md](DEPLOYMENT.md) |
| Continuous integration | Not started | Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` on every push |
| End-to-end tests | Not started | Flows were checked by hand. Unit tests cover validation and formatting only |
| Error monitoring and logs | Not started | |
| Rate limiting | Partly | Sign-in is limited in memory per server. The public API and search have none |
| Analytics and the success metrics | Not started | See "How success is measured" in [PRODUCT.md](PRODUCT.md) |
| Privacy workflows (export, delete account, retention) | Not started | Deleting a user row cascades correctly; there is no screen for it. See [SECURITY.md](SECURITY.md) |
| Terms, privacy policy, cookie notice | Not started | Needs legal text |
| Real logo, favicon, social image | Not started | See open decisions in [DESIGN.md](../DESIGN.md) |
| Accessibility audit | Not started | Built with labels, focus states and contrast in mind; not audited |

## Known limits of what exists

- A missing job address answers with the "not found" page but status 200 (it is marked noindex).
- Search matches whole words in the title and description, plus parts of the title and company name.
- `pnpm build` reads the database to prerender the home page, so the database must be reachable at build.
- The light theme is the default; dark is a manual toggle and was not checked on every page.
- The embed widget does not pick up a placeholder added to the page after it loads.
