# Security, trust and privacy

What protects people on wefikHire today, and what is still missing. A hiring site holds phone numbers,
work history and resumes, and attracts fake employers, so this is part of the product, not an add-on.

## In place

### Accounts and sessions

- Passwords are hashed and sessions stored by Better Auth. Session cookies are HTTP-only.
- Sign-in and sign-up go through `/api/auth/*`, where Better Auth's rate limiter applies.
- After sign-in, redirects go only to same-site paths (`safeNext` in `lib/format.ts`, with tests).
- Passwords need at least 8 characters.
- **Email confirmation** is sent at sign-up when email is switched on (`SMTP_URL`). It is a soft gate:
  signing in, browsing and applying never need it; creating a company, publishing a job and being added
  to a team do (`needsEmailVerification` in `lib/session.ts`). With email switched off, nobody is asked.
- **Password reset** uses a single-use link sent by email. The answer on screen is the same whether or
  not the address has an account. Resetting signs out every other session of that account.
- People can **delete their account** and **download their data** from `/account`.

### Access control

- Every server action checks the caller first: `requireUser`, `requireWorkspace` or `requireAdmin`.
- Employer reads and writes are filtered by the caller's own `company_id`. Another company's job id leads
  to "not found". Checked by hand with two companies.
- Candidate reads and writes are filtered by the caller's own `user_id`.
- Company roles: only `WRITE_ROLES` change jobs and applicants; only the owner manages the team; owners
  cannot be changed or removed from the team page.
- Platform staff are rows in `platform_admin`, added only with `pnpm admin:grant`. The admin area answers
  "not found" to everyone else.
- An uploaded file is served only through `/files/{id}`, which answers "not found" unless the caller is
  the owner, a member of a company that received an application carrying that file, or staff. Checked by
  hand with each kind of account and signed out.
- The applicants CSV is scoped to the caller's company like every other employer read.
- `/logos/{key}` is public and serves only keys that are a company's current logo, so it cannot be used to
  fetch a resume.
- An **invitation** to a hiring team can be accepted only by someone signed in with that address, once the
  address is confirmed. Accepting uses it up. One person can send 20 a day, so the site cannot be used to
  mail strangers in bulk.
- A **blocked person** is signed out everywhere, and no new session can be created for them, whichever way
  they sign in (`databaseHooks` in `lib/auth.ts`). Staff cannot be blocked from the staff area.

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
- **Uploads** are PDF only, 2 MB at most. The type is decided from the file's first bytes, not its name
  or what the browser claims. Files are stored under a random id, never under the name typed, and are
  sent back with `X-Content-Type-Options: nosniff`, no caching, and a file name reduced to plain letters.
- **Logos** are PNG, JPG or WebP, 1 MB at most, judged by their first bytes. SVG is refused because it can
  carry scripts.
- **Resumes read by AI** are treated as data: the request tells the model to ignore instructions inside the
  file, the answer must match a fixed shape, every value is trimmed to what the form accepts, and it only
  ever lands in that person's own form. Nothing is saved until they save it. Ten readings a day for each
  person and 1,000 in all.
- **CSV export** prefixes cells that start with `=`, `+`, `-` or `@`, so a spreadsheet does not run text
  typed by an applicant as a formula (`toCsv` in `lib/format.ts`, with tests).
- Every response carries `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN` and a
  `Permissions-Policy` (`next.config.ts`).

### Marketplace trust

- Employers are unverified, verified or trusted. Only staff change the level.
- Unverified companies can keep 3 jobs open at once.
- A verification request needs only a phone number. GSTIN is optional by design.
- Any signed-in person can report a job, once per job. Staff review reports, and can take a job down and
  restore it. A job that is taken down disappears from search, the sitemap, the API and structured data,
  and its own page answers "not found".
- Staff can **suspend a company**, with a reason that the employer sees. Its jobs come down, its careers
  page and feed answer "not found", and it cannot publish until staff lift the suspension.
- **Staff actions are recorded** in `audit_log` (who, what, which company or job, the reason) and listed
  at the bottom of `/admin`.
- Reports are private: the employer is told the reason category, not who reported.
- The site says in several places that applying is free and nobody should pay for a job.

### Candidate privacy

- An employer sees a candidate's details only after that candidate applies to one of their jobs, and sees
  only the profile used: a snapshot stored on the application.
- A candidate's other profiles, and the list of other jobs they applied to, are never shown to an employer.
- Recruiter notes are never shown to the candidate.
- Pay marked private by the employer is not sent to browsers or the API.
- A resume is sent to the AI service only when the person chooses a PDF to fill in the form (or presses the
  button, when editing), and the form says so beside the control. AI is not used to rank or judge anyone.
- A resume that no profile or application uses any more is deleted straight away.
- Emails about applications and jobs can be switched off on the account page. Emails about the account
  itself (confirmation, password reset) are always sent.
- Deleting an account removes the person's profiles, applications, uploaded files, reports and
  notifications. A company they own alone goes with them; one with other members must be emptied first.

## Missing, most important first

| Gap | Risk | What it needs |
| --- | --- | --- |
| Email confirmation and password reset are off until `SMTP_URL` is set | Without it, someone can register with an address they do not own, and a forgotten password locks the person out | An email service. See [DEPLOYMENT.md](DEPLOYMENT.md) |
| Rate limiting counts in memory, per server | Weak once there is more than one instance. The public API and search have none | Redis or the host's rate limiting. See [DEPLOYMENT.md](DEPLOYMENT.md) |
| The audit log covers staff only | No record of what an employer's team changed | Call the same `audit` helper from employer actions |
| No retention policy | Old applications, with the resume sent with them, are kept until the candidate deletes their account | A policy, then a scheduled clean-up |
| Uploads are not scanned | A PDF can still carry something harmful for the person who opens it | A scanning step before the file is offered to employers |
| Privacy notice and terms are unreviewed, and consent is not recorded | Needed before real users | Legal text, then a consent step at sign-up |
| No two-factor sign-in for staff | An admin password is a single point of failure | Better Auth's two-factor plugin |
| Resume links are still allowed beside uploads | The platform cannot protect or delete what a link points to | Decide whether to drop the link field once uploads are on real storage |
| Uploads sit on the server's disk | Lost on hosts without a permanent disk; not encrypted beyond the disk itself | Private object storage. See [DEPLOYMENT.md](DEPLOYMENT.md) |
| No content checks on job text | Scam wording is caught only by reports | Keyword checks, then review of new unverified employers' first jobs |
| No bot protection on forms | Automated sign-ups and reports | A challenge such as Cloudflare Turnstile |
| No Content-Security-Policy | The basic headers are set; a CSP is not | See the framework's CSP guide in `node_modules/next/dist/docs/` |

## India's Digital Personal Data Protection Rules, 2025

The product is meant to meet them. Status against the main duties:

| Duty | Status |
| --- | --- |
| Tell people clearly what is collected and why | Drafted at `/privacy`, linked from sign-up and the footer. Needs legal review |
| Consent and a way to withdraw it | Not started |
| Share data only for the purpose given | In place by design: data goes to an employer only on applying |
| Let people see, correct and delete their data | In place: profiles can be edited and deleted; the account page has a data download and account deletion |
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
