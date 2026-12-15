# Changelog

What changed, newest first. Add an entry in the same change that ships the work.

## Unreleased

Not yet committed at the time of writing.

### Design

- New look drawn from wefik.in: paper background, deep olive green for actions, lime as an accent on dark
  surfaces. Light by default with a dark theme toggle. See [DESIGN.md](DESIGN.md).
- Host Grotesk for headings and Inter for text, both with the rupee sign.
- Rebuilt home page, header, footer, job cards and job page (sticky summary with pay and Apply).
- Native smooth scrolling, and no motion for people who ask for less.

### Added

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

### Changed

- Pages moved into `app/(main)/` so the home page can use full-width sections. Addresses are unchanged.
- A job taken down by staff is no longer "open" anywhere (`isLive` in `lib/jobs.ts`).
- The demo seed adds a platform admin and can be run repeatedly.

### Fixed

- Session checks no longer run while a page shell is being prerendered.
- The phone header no longer breaks its labels onto two lines.

## 15 December 2026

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
