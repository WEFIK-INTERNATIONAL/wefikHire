# Security, trust and privacy

What protects people on wefikHire today, and what is still missing. A hiring site holds phone numbers,
work history and resumes, and attracts fake employers, so this is part of the product, not an add-on.

## In place

### Accounts and sessions

- Passwords are hashed and sessions stored by Better Auth. Session cookies are HTTP-only.
- Sign-in and sign-up go through `/api/auth/*`, where Better Auth's rate limiter applies.
- After sign-in, redirects go only to same-site paths (`safeNext` in `lib/format.ts`, with tests).
- Passwords need at least 8 characters.

### Access control

- Every server action checks the caller first: `requireUser`, `requireWorkspace` or `requireAdmin`.
- Employer reads and writes are filtered by the caller's own `company_id`. Another company's job id leads
  to "not found". Checked by hand with two companies.
- Candidate reads and writes are filtered by the caller's own `user_id`.
- Company roles: only `WRITE_ROLES` change jobs and applicants; only the owner manages the team; owners
  cannot be changed or removed from the team page.
- Platform staff are rows in `platform_admin`, added only with `pnpm admin:grant`. The admin area answers
  "not found" to everyone else.

### Input and output

- Every form is validated on the server with a Zod schema (`lib/validation.ts`), with length limits.
- Ids from the browser are checked with `isUuid` before they reach the database.
- All queries are parameterised through Drizzle. Search input is passed as a parameter, and `LIKE`
  wildcards in it are escaped.
- Text people type is rendered as text, never as HTML.
- Links people type (website, resume, proof) must be `http` or `https`, checked when saved and again when
  shown. Links to them use `rel="noopener noreferrer nofollow"`.
- JSON-LD is escaped so job text cannot close the script tag.
- The embed widget builds its page with text nodes only and accepts only `http(s)` links.

### Marketplace trust

- Employers are unverified, verified or trusted. Only staff change the level.
- Unverified companies can keep 3 jobs open at once.
- A verification request needs only a phone number. GSTIN is optional by design.
- Any signed-in person can report a job, once per job. Staff review reports, and can take a job down and
  restore it. A job that is taken down disappears from search, the sitemap, the API and structured data.
- Reports are private: the employer is told the reason category, not who reported.
- The site says in several places that applying is free and nobody should pay for a job.

### Candidate privacy

- An employer sees a candidate's details only after that candidate applies to one of their jobs, and sees
  only the profile used: a snapshot stored on the application.
- A candidate's other profiles, and the list of other jobs they applied to, are never shown to an employer.
- Recruiter notes are never shown to the candidate.
- Pay marked private by the employer is not sent to browsers or the API.

## Missing, most important first

| Gap | Risk | What it needs |
| --- | --- | --- |
| Email is not verified at sign-up | Someone can register with an address they do not own. An employer who adds that address to their team would give access to the wrong person | An email provider, then Better Auth's email verification |
| No password reset | A person who forgets their password is locked out | An email provider |
| Rate limiting counts in memory, per server | Weak once there is more than one instance. The public API and search have none | Redis or the host's rate limiting. See [DEPLOYMENT.md](DEPLOYMENT.md) |
| No suspend for a company or a user | Staff can take down jobs one at a time only | New columns and admin actions |
| No audit log | No record of who verified, took down or changed what | A table written by admin and employer actions |
| No account deletion or data export screen | Required for privacy law, and expected by users | Two flows; the database already cascades correctly on delete |
| No retention policy | Old applications and resumes are kept for ever | A policy, then a scheduled clean-up |
| No privacy policy, terms or consent records | Needed before real users | Legal text, then a consent step at sign-up |
| No two-factor sign-in for staff | An admin password is a single point of failure | Better Auth's two-factor plugin |
| Resumes are outside links | The platform cannot protect, scan or delete them | File storage with private access and short-lived links |
| No content checks on job text | Scam wording is caught only by reports | Keyword checks, then review of new unverified employers' first jobs |
| No bot protection on forms | Automated sign-ups and reports | A challenge such as Cloudflare Turnstile |
| No security headers policy | No Content-Security-Policy yet | See the framework's CSP guide in `node_modules/next/dist/docs/` |

## India's Digital Personal Data Protection Rules, 2025

The product is meant to meet them. Status against the main duties:

| Duty | Status |
| --- | --- |
| Tell people clearly what is collected and why | Not started (needs the privacy notice) |
| Consent and a way to withdraw it | Not started |
| Share data only for the purpose given | In place by design: data goes to an employer only on applying |
| Let people see, correct and delete their data | Partly: profiles can be edited and deleted; no account deletion or export |
| Keep data only as long as needed | Not started |
| Protect data, and report breaches | Partly: access control is in place; no monitoring or breach process |
| Contracts with companies that process applicant data | Not started (employer terms) |

Get legal advice before launch. This table is an engineering checklist, not legal advice.

## Rules for contributors

1. A server action is a public endpoint. Check the caller, validate the input, scope the query.
2. Never decide whose data to touch from an id in the form. Use the session.
3. Never render typed text as HTML.
4. Never send a private field to the browser "because the page does not show it". If it is in the props
   or the API response, it is public.
5. Secrets live in environment variables. `.env` is never committed. The seed's demo password exists only
   in development databases, and the seed refuses to run in production.
6. New public endpoints go under a versioned path and expose only what a public page shows.

## Reporting a problem

Until there is a public address for this, tell the WEFIK team directly and privately. Do not open a
public issue for a security problem.
