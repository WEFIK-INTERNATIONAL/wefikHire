# Roadmap and status

What is built, what is left, and what each remaining piece needs. Update this file in the same change
that finishes or starts a feature.

**Last updated:** 16 December 2026

Status words: **Done** works and was checked in the running app. **Partly** has a usable first version
with gaps listed. **Not started** has no code.

## Where things stand

The product works end to end on one machine: the marketplace, profiles that fill themselves in from a
resume, job alerts, the applicant pipeline with interviews and scores, team invitations, company pages,
the staff area, email, the embed widget and the WordPress plugin. Nothing is deployed.

Reading resumes with AI is built and checked against a stand-in for the AI service. It has **not been run
with the real model**, because that needs a key: set `ANTHROPIC_API_KEY`, then try it with a few real
resumes before launch.

Two things work locally through stand-ins that a real service must replace before launch: email goes to
whatever SMTP server `SMTP_URL` names (a mail catcher in development), and uploads are written to a folder
on the server's disk. Nothing else that needs an outside account (payments, SMS, object storage, custom
domains) is built; each has a prepared hook point described below and in [DEPLOYMENT.md](DEPLOYMENT.md).

## Do next, in this order

1. **Deploy** to a staging address. Everything below builds on a live environment. See
   [DEPLOYMENT.md](DEPLOYMENT.md).
2. **Connect a real email service** by setting `SMTP_URL` and `MAIL_FROM`. No code change. Until they are
   set, no email is sent and nobody is asked to confirm their email.
3. **Object storage for uploads.** Resumes are saved to a folder on the server, which is lost on hosts
   without a permanent disk. Replace the three functions in `lib/storage.ts`; nothing else changes.
4. **Turn on resume reading** by setting `ANTHROPIC_API_KEY`, and have a lawyer check `/privacy` and
   `/terms`. Both pages say on screen that they have not been reviewed yet.
5. **Payments and job credits.** Needs a payment gateway account.
6. **Phone sign-in by OTP.** Needs an SMS provider. Most job seekers here have a phone before an email.
7. **Phase 0 validation**, in parallel with all of the above: interview 15–20 small employers and 20–30
   job seekers, and test the ₹20/₹50/₹100 prices. Not a coding task, and not done.

## Phase 1: marketplace and basic hiring

| Feature | Status | Where | Left to do / needs |
| --- | --- | --- | --- |
| Public job marketplace (home, search, job page) | Done | `app/page.tsx`, `app/(main)/jobs/` | |
| Search and filters | Done | `lib/jobs.ts` `jobConditions` | Keyword, city, area or PIN code, type, arrangement, category, industry, pay, experience, education, shift, posted date, order by date or pay. Missing: distance from a place, benefits |
| Employer sign-up and company page | Done | `app/(main)/employer/page.tsx`, `employer/company/` | Logo upload, owner can edit. No cover image or colours |
| Candidate sign-up | Done | `app/(main)/sign-up/` | Phone verification needs an SMS provider |
| Email confirmation | Done | `lib/auth.ts`, `components/verify-banner.tsx` | Asked for only when email is switched on. Signing in never needs it; creating a company, publishing a job and joining a team do |
| Password reset | Done | `app/(main)/forgot-password/`, `app/(main)/reset-password/` | |
| Account page | Done | `app/(main)/account/` | Name, password, email preference, download my data, delete my account. Changing the email address is not built |
| Several profiles per candidate | Done | `app/(main)/candidate/profiles/` | With qualification and work history. Visibility controls and searchable profiles are not built |
| Resumes | Partly | `lib/storage.ts`, `app/files/[id]/` | PDF up to 2 MB, or a link. Files sit on the server's disk: object storage is needed before a serverless deploy. No virus scan or resume builder |
| Fill a profile from a resume (AI) | Built, not run with the real model | `lib/resume-ai.ts`, `components/profile-form.tsx` | Off until `ANTHROPIC_API_KEY` is set. PDF only, no photos or Word files. 10 a day each, 1,000 a day in all |
| Universal job-posting form | Done | `components/job-form.tsx` | Interview method, joining date, several locations per job, walk-in slots |
| Screening questions | Done | `components/question-builder.tsx` | Text, yes/no and a list to choose from. File answers are not built |
| Quick apply | Done | `lib/candidate-actions.ts` `applyToJob` | |
| Application tracking for candidates | Done | `app/(main)/candidate/page.tsx` | |
| Saved jobs | Done | `app/(main)/candidate/saved/` | |
| Job alerts | Done | `lib/alerts.ts`, `app/(main)/candidate/alerts/` | Sent once, when a job is first published. One message per job, no daily summary |
| Jobs for you | Done | `app/(main)/candidate/for-you/`, `lib/match.ts` | Compares facts and says why. No AI. Ranks the newest jobs only |
| Applicant pipeline | Done | `app/(main)/employer/jobs/[id]/page.tsx` | Find, filter, order by match or score, move many at once with a message. Fixed stages; all applicants load on one page |
| Interviews | Done | `scheduleInterview` in `lib/employer-actions.ts`, `app/(main)/employer/interviews/` | Propose, accept or decline, cancel, calendar file. No reminders, no self-booking, no calendar sync |
| Applicants as CSV | Done | `app/(main)/employer/jobs/[id]/export/` | One job at a time. The file has no resume links |
| Team notes and scores | Done | same page, `application_note` | A score from 1 to 5 with a note; the card shows the average |
| Duplicate a job | Done | `duplicateJob` | Named templates are not built |
| Job pause, close, expiry | Done | status field + `expires_at` | |
| Team members and roles | Done | `app/(main)/employer/team/page.tsx` | People without a confirmed account get an invitation. One company per user. Invitations do not expire |
| Employer verification | Done | `app/(main)/employer/verification/`, `app/(main)/admin/` | Proof is a link; document upload can reuse `lib/storage.ts`. Company-domain email check is not built |
| Posting limit for unverified employers | Done | `saveJob`, 3 open jobs | |
| Report a job | Done | `app/(main)/jobs/[slug]/report/` | |
| Staff area | Done | `app/(main)/admin/` | Verification, reports, messages, companies and people with search, suspend a company, block a person, activity log. Missing: duplicate-job detection, lists longer than 50 |
| Help, contact, privacy and terms | Partly | `app/(main)/help/` and beside it | Privacy and terms need a lawyer. Contact needs `SUPPORT_EMAIL` for people who are signed out |
| In-app notifications | Done | `lib/notifications.ts`, `app/(main)/notifications/` | |
| Email notifications | Done | `lib/notifications.ts`, `lib/mailer.ts` | Plain text, sent once after the action. A failed send is not retried (`notification.emailed_at` stays empty). No digest. The off switch is on the account page, not in the email |
| Payments and job credits | Not started | | Needs a payment gateway (UPI and subscriptions) |
| Mobile-first interface | Done | all pages | Checked at phone width on the home page, widget, employer dashboard, insights and account pages |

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
| City and kind-of-work pages | Done | `app/(main)/jobs/in/[city]/`, `app/(main)/jobs/kind/[kind]/` | Combined pages (retail jobs in Kolkata) are not built |
| Companies directory | Done | `app/(main)/companies/page.tsx` | The busiest 200. No search |
| Sitemap and robots | Partly | `app/sitemap.ts`, `app/robots.ts` | One sitemap file; split into an index before 45,000 open jobs |
| Zapier, n8n | Not started | | Needs webhooks first |

## Phase 3: advanced hiring

| Feature | Status | Notes |
| --- | --- | --- |
| Custom pipelines per job type | Not started | Stages are a fixed list in `lib/taxonomy.ts` |
| Bulk actions on applicants | Done | Move, with a message. See the applicant pipeline above |
| Applicant filters and saved filters | Partly | Filters work; saving a filter is not built |
| Tags and custom fields on applicants | Not started | |
| Interview scheduling and self-booking | Partly | Scheduling works. Self-booking and calendar sync are not built; sync needs Google or Microsoft accounts |
| Interview scorecards | Partly | One overall score per note. Separate criteria are not built |
| Talent pools | Not started | |
| Resume parsing | Partly | Candidates' own resumes, with AI, into their profile. Employers cannot parse a batch of resumes |
| Offer letters | Not started | |
| Email templates | Not started | Needs email |
| Hiring analytics | Partly | `app/(main)/employer/insights/`: totals, applicants per stage, per job, time to first applicant. Views and sources need event tracking |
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
| Explainable candidate matching | Done without AI | `lib/match.ts` lists what fits and what does not. It never hides or rejects anyone |
| Conversational job search | Not started | |
| Skill assessments | Not started | |
| Posting to other job boards | Not started | |
| White-label, API marketplace | Not started | |

## Platform work that is not a feature

| Item | Status | Notes |
| --- | --- | --- |
| Deployment | Not started | [DEPLOYMENT.md](DEPLOYMENT.md) |
| Continuous integration | Done | `.github/workflows/ci.yml` runs lint, typecheck, tests and build on every push to main and every pull request |
| End-to-end tests | Not started | Flows were checked by hand. Unit tests cover validation and formatting only |
| Error monitoring and logs | Not started | |
| Rate limiting | Partly | Sign-in is limited in memory per server. The public API and search have none |
| Analytics and the success metrics | Not started | See "How success is measured" in [PRODUCT.md](PRODUCT.md) |
| Privacy workflows (export, delete account, retention) | Partly | Export and delete are on the account page. No retention rules. See [SECURITY.md](SECURITY.md) |
| Terms, privacy policy, cookie notice | Partly | Written from what the code does. Needs a lawyer, then remove `LegalDraft` from both pages |
| Real logo, favicon, social image | Partly | `app/icon.svg`, `app/apple-icon.tsx` and `app/opengraph-image.tsx` are drawn from the wordmark. A designed logo is still an open decision in [DESIGN.md](../DESIGN.md) |
| Security headers | Partly | `next.config.ts` sets the no-sniff, referrer, framing and permissions headers. No Content-Security-Policy |
| Accessibility audit | Not started | Built with labels, focus states and contrast in mind; not audited |

## Known limits of what exists

- A missing or taken-down job address answers with the "not found" page but status 200 (it is marked
  noindex).
- Uploaded resumes live in `STORAGE_DIR` on the server. On a host without a permanent disk they are lost
  on every deploy.
- An email that fails to send is not retried. The notice is still in the person's inbox on the site.
- When `SMTP_URL` is not set, no email is sent and nobody is asked to confirm their email.
- Search matches whole words in the title and description, plus parts of the title and company name.
- `pnpm build` reads the database to prerender the home page, so the database must be reachable at build.
- The light theme is the default; dark is a manual toggle and was not checked on every page.
- The embed widget does not pick up a placeholder added to the page after it loads.
