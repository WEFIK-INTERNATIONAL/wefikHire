# Changelog

What changed, newest first. Add an entry in the same change that ships the work.

## Unreleased

### Changed
- **A logo of its own**: an H whose second half is an "i", so it says "Hi". It is in the header, footer, browser
  icon, phone home-screen icon and share picture.
- **Asset library** at `/asset-library`: the logo in five shapes and four colour versions, as SVG, PNG, JPG, WebP, PDF
  and EPS, one ZIP with everything, the colours, and how to use them. It replaces the short-lived `/brand` page.

### Added

- **Fill a profile from a resume.** Choose a PDF and the form fills itself in: title, contact, experience,
  education, skills, languages and work history. Check it, change anything, save; one tap undoes it. Off
  until `ANTHROPIC_API_KEY` is set.
- **For job seekers:** job alerts, “Jobs for you” with the reasons, interviews with accept, decline and a
  calendar file, work history and qualification on profiles, sharing a job, name and password changes.
- **For employers:** a company page with a logo, invitations for people without an account, applicant
  search and ordering, moving many applicants at once with a message, scores, interviews, questions with a
  list of answers, and a short set-up list for new companies.
- **For staff:** numbers, messages from the Contact page, search for companies and people, and blocking a
  person.
- **Search:** experience, education, shift, area and PIN code, highest pay first, and filters you can remove
  one by one.
- **Pages:** kinds of work, companies hiring, how it works, help and safety, contact, privacy and terms, and
  a page for when something breaks.

### Changed

- The candidate, employer and staff areas have tabs. On phones the header links sit behind a menu.
- A resume that no profile or application uses is deleted at once, instead of when the account is deleted.
- `fresher=1` in search links still works; new links use `experience=0`.

### Fixed

- The hiring team is told when a candidate withdraws. Before, a booked interview just vanished from their list.
- Deleting an account is all or nothing: a database error can no longer leave an account without its resumes.
- On phones, the current tab in the employer, candidate and staff areas scrolls into view.
- `pnpm typecheck` works on a fresh copy of the repository.
- Page links in search dropped any filter whose value was 1, such as “last 24 hours”.

## 16 December 2026

### `74e6d6a` Email, resume uploads, account tools, company suspension and insights

#### Added

- **Email.** Notifications are also sent by email, through any SMTP server named in `SMTP_URL`. With no
  `SMTP_URL`, nothing is sent and the site works as before. Development uses a mail catcher at
  `http://localhost:8025`.
- **Email confirmation.** A link is sent at sign-up. Signing in never needs it; creating a company,
  publishing a job and being added to a team do.
- **Password reset** from the sign-in page.
- **Account page** at `/account`: email preference, download my data, delete my account. It replaces the
  "Sign out" button in the header.
- **Resume upload**: a PDF up to 2 MB on each profile, opened by the candidate, by a company that received
  an application with it, and by staff. Nobody else.
- **Company suspension** in the admin console, with a required reason, and a **staff activity log**.
- **Search filters**: minimum monthly pay, freshers, and posted date.
- **Hiring insights** at `/employer/insights`, and **Download CSV** on each job's applicant list.
- **Site icon and social image**, drawn from the wordmark.
- **Automated checks** in `.github/workflows/ci.yml`.

#### Changed

- A job taken down by staff now answers "not found" on its own page and in `GET /api/v1/jobs/{slug}`.
  Before, both still showed the description, marked as closed.
- A suspended company's careers page and jobs feed answer "not found".
- Responses carry basic security headers.

#### Removed

- The default `favicon.ico` that came with the project template.

## 15 December 2026

### `28aeba6` Redesign, trust tools, notifications, team and docs

#### Design

- New look drawn from wefik.in: paper background, deep olive green for actions, lime as an accent on dark
  surfaces. Light by default with a dark theme toggle. See [DESIGN.md](DESIGN.md).
- Host Grotesk for headings and Inter for text, both with the rupee sign.
- Rebuilt home page, header, footer, job cards and job page (sticky summary with pay and Apply).
- Native smooth scrolling, and no motion for people who ask for less.

#### Added

- **Admin console** at `/admin`: verification requests, reported jobs, take down and restore, set a
  company's level. Staff are granted with `pnpm admin:grant <email>`.
- **Employer verification**: request form and status page at `/employer/verification`.
- **Report a job** from any job page.
- **In-app notifications** with a bell in the header and an inbox at `/notifications`.
- **Team**: add people by email with a role, change roles, remove them, at `/employer/team`.
- **Team notes** on applicants, and **Duplicate** for jobs.
- **Saved jobs** for candidates.
- **City pages** such as `/jobs/in/kolkata`, linked from the home page and listed in the sitemap once a
  city has three open jobs.
- **API**: `GET /api/v1/jobs/{slug}`.
- **WordPress plugin** in `integrations/wordpress/wefikhire-jobs/`.
- **Documentation set** in `docs/`, plus `DESIGN.md`, `CONTRIBUTING.md` and this file.

#### Changed

- Pages moved into `app/(main)/` so the home page can use full-width sections. Addresses are unchanged.
- A job taken down by staff is no longer "open" anywhere (`isLive` in `lib/jobs.ts`).
- The demo seed adds a platform admin and can be run repeatedly.

#### Fixed

- Session checks no longer run while a page shell is being prerendered.
- The phone header no longer breaks its labels onto two lines.

### `9b3b8f3` Embed widget

- `public/embed/v1/widget.js`: a company's open jobs on any website, with search, paging, layouts, themes
  and an accent colour.
- The jobs API accepts `?q=` and returns readable labels.
- Employers see a ready-made snippet on their Hire page.
- `examples/static-site/`: a plain HTML page using the widget.

### `a5bc6ce` Foundation

- Job marketplace: home, search with filters, job pages, company careers pages.
- Employers: company workspace, one posting form, screening questions, applicant pipeline.
- Candidates: several profiles per account, apply, track, withdraw.
- Search engines: JobPosting structured data tied to the job's lifecycle, canonical URLs, sitemap, robots.
- Public jobs feed per company.
- Next.js 16, PostgreSQL with Drizzle, Better Auth.
