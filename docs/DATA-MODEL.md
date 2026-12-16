# Data model

Every table, what it is for, and how the tables relate. The source of truth is
[db/schema.ts](../db/schema.ts); the SQL that created it is in [db/migrations/](../db/migrations/).

## Map

```
user ──< company_member >── company ──< job ──< application >── user (candidate)
  │                            │          │          │
  │                            │          │          ├──< application_note
  │                            │          │          └──< interview
  │                            │          ├──< job_report >── user (reporter)
  │                            │          └──< saved_job >── user
  │                            ├──< verification_request
  │                            └──< company_invitation   (by email address, not by user)
  ├──< candidate_profile ──< application (profile_id, optional)
  ├──< file                        (uploaded resumes; a profile points to one)
  ├──< notification
  ├─── user_settings
  ├──< job_alert, support_request, usage_event
  ├─── user_suspension
  ├─── platform_admin ──< audit_log (actor)
  └──< session, account            (Better Auth)
```

`A ──< B` means one A has many B.

## Accounts (Better Auth)

Generated into [db/auth-schema.ts](../db/auth-schema.ts). Regenerate with the Better Auth CLI if you add
auth plugins; do not edit by hand.

| Table | Purpose |
| --- | --- |
| `user` | One row per person: `id` (text), `name`, `email` (unique), `email_verified` |
| `session` | Signed-in sessions with expiry, IP and user agent |
| `account` | How a user signs in. The password hash lives here |
| `verification` | Short-lived tokens for email confirmation and password reset links |

There is no "candidate" or "employer" flag. A user is an employer if they have a `company_member` row, and
a candidate if they have profiles or applications. One account can be both.

## Companies and teams

### `company` (the tenant)

| Column | Notes |
| --- | --- |
| `id` | uuid |
| `slug` | Unique. Used in `/companies/{slug}`, the API and the widget's `data-company` |
| `name`, `type`, `about`, `website`, `city` | `type` is the `company_type` enum |
| `verification` | `unverified` (default), `verified`, `trusted`. Changed only by platform staff |
| `suspended_at`, `suspended_reason` | Set by platform staff. While set, the company cannot publish, and its careers page and feed answer "not found" |

`logo_key` and `logo_type` point to the logo in storage. A new logo gets a new key and the old file is
deleted, so browsers can keep a logo for a year.

Suspending a company also takes its jobs down with the reason `Company suspended`. Lifting the suspension
restores only the jobs that carry that reason, so a job staff took down for its own reason stays down.

### `company_member`

Primary key `(company_id, user_id)`. `role` is one of owner, hr_manager, recruiter, hiring_manager,
interviewer, viewer. The person who creates a company becomes its owner.

### `company_invitation`

Someone asked to join a team who had no confirmed account: `email`, `role`, `invited_by` (a name). Unique on
`(company_id, email)`. They see it on `/employer` when signed in with that address. Accepting or declining
deletes it.

### `verification_request`

An employer's request to be verified: `contact_phone` (required), optional `gstin`,
`registration_number`, `proof_url`, `note`. `status` is pending, approved or rejected, with the
reviewer's `review_note`, `reviewed_by` and `reviewed_at`. One pending request per company is enforced in
the action, not by the database.

## Jobs

### `job`

| Group | Columns |
| --- | --- |
| Identity | `id`, `company_id`, `slug` (unique, `title-city-xxxxxx`) |
| Content | `title`, `description` (plain text) |
| Classification | `employment_type`, `work_arrangement`, `work_category` (enums), `industry` (text) |
| Place | `city`, `area`, `pincode` |
| Pay | `salary_min`, `salary_max` (whole rupees), `salary_period`, `salary_public` |
| Requirements | `experience_min` (years), `education`, `skills[]`, `shift`, `benefits[]`, `vacancies` |
| Applying | `resume_required`, `questions` (JSON list of `{id, label, type, required}`; type `choice` also has `options`) |
| Lifecycle | `status` (draft, published, paused, closed), `published_at`, `expires_at` |
| Moderation | `suspended_at`, `suspended_reason`. Set by platform staff; overrides `status` |

A job is **open** when `status = 'published'`, `suspended_at` is null and `expires_at` is in the future.
That rule is the `isLive` expression in `lib/jobs.ts`; never re-implement it.

Pay is always stored, even when `salary_public` is false, so matching can use it later. Only
`formatSalary()` decides whether to show it.

Indexes: by company, by `(status, published_at)` for listings, and a GIN full-text index on title plus
description that `searchJobs` relies on.

### `job_report`

A signed-in person flagging a job: `reason` (enum), optional `details`, `status` (open, dismissed,
actioned). Unique on `(job_id, reporter_id)`, so one report per person per job.

### `saved_job`

Primary key `(user_id, job_id)`. A candidate's bookmarks.

## Candidates and applications

### `candidate_profile`

Several per user: one for each kind of work. `title`, `summary`, `phone`, `city`, `experience_years`,
`education`, `qualification` (free text), `skills[]`, `languages[]`, `work_history` (JSON list of
`{role, company, start, end, details}`, dates as typed), `resume_file_id` (an uploaded PDF, see `file`) and `resume_url` (a
link). Either counts as a resume for a job that requires one; the upload is shown first.

### `file`

One row per uploaded file: `owner_id`, `name` (as the person named it, shown only as text),
`size` (bytes), `content_type`, `storage_key`. The bytes are not in the database: `lib/storage.ts` keeps
them under `storage_key`, which is the row's id and never the typed name. Only PDFs up to 2 MB are
accepted today.

After a profile is saved or deleted, uploads that no profile and no application snapshot refers to are
deleted, row and bytes (`dropUnusedFiles` in `lib/candidate-actions.ts`). One that was sent with an
application stays until the account is deleted.

### `application`

| Column | Notes |
| --- | --- |
| `job_id`, `company_id` | `company_id` is copied from the job so employer queries are scoped without a join |
| `user_id` | The candidate. Unique with `job_id`: one application per person per job |
| `profile_id` | The profile used. Becomes null if that profile is deleted |
| `snapshot` | JSON copy of the profile and the candidate's name and email at the moment of applying, including `resumeFileId` when the profile had an upload. This is what the employer sees, and what gives their company the right to open that file |
| `answers` | JSON map of question id to answer |
| `stage` | new, review, shortlisted, interview_scheduled, interview_done, offer, hired, rejected, withdrawn |

Only the candidate can set `withdrawn`. Only the employer sets the others.

### `application_note`

A recruiter's private note: `body`, `author_id`, `author_name` (kept so the note still reads well if the
author's account is removed), `rating` (1 to 5, or null), `company_id` for scoping. Candidates never see
notes or scores.

### `interview`

`starts_at`, `minutes`, `mode` (phone, video, in_person), `place` (address, link or who will call), `note`,
`status` (proposed, accepted, declined, cancelled). The employer proposes and cancels; the candidate accepts
or declines, and can change their mind until it starts. `company_id` is copied for scoping.

## Platform

### `platform_admin`

One row per staff member (`user_id`). Granted with `pnpm admin:grant <email>` only.

### `notification`

`user_id`, `title`, `body`, `href` (a same-site path), `read_at`, `emailed_at`. The in-app inbox, and the
outbox for other channels. `emailed_at` is set when the email copy was sent; it stays empty when email is
off, the person opted out, or the send failed.

### `user_settings`

One optional row per user: `email_notifications` (default true). No row means the defaults.

### `job_alert`

A saved search: `filters` (JSON, the fields of `AlertFilters`) and `label`, the same search in words. Unique
on `(user_id, label)`. Matched by `lib/alerts.ts` with the same rules as the search page.

### `usage_event`

One row for each use of something with a daily limit (`kind`: `resume_read`, `invitation`). Counted over the last
day by `lib/usage.ts`, which holds the limits.

### `user_suspension`

One row while a person is blocked, with the `reason`. Removing the row unblocks them.

### `support_request`

A message from the Contact page: `subject`, `message`, `resolved_at` once staff have answered.

### `audit_log`

What platform staff did: `actor_id`, `actor_name` (kept if the staff account is removed), `action`
(for example "Suspended company"), `target` (the company or job name), `detail` (the reason or note).
Rows are only ever added, by the `audit` helper in `lib/admin-actions.ts`.

## Enums

Defined once in [lib/taxonomy.ts](../lib/taxonomy.ts) with their labels. The database enums are built
from those objects, so adding a value means: add it to the object, then `pnpm db:generate` and
`pnpm db:migrate`.

`education`, `shift` and `industry` are stored as text and validated in the form, because those lists are
expected to change.

## What happens on delete

| Deleting | Also removes | Keeps |
| --- | --- | --- |
| A user | Their sessions, memberships, profiles, applications, reports, saved jobs, notifications, settings, file rows, admin row | Notes they wrote (author name stays), verification requests they sent, audit log rows (actor name stays) |
| A company | Its members, jobs, applications, notes, verification requests | The users |
| A job | Its applications, their notes, reports, saved-job rows | |
| A candidate profile | Nothing else | Applications sent with it (they hold a snapshot) |

Nothing is soft-deleted. People delete their own account on `/account` (`deleteAccount` in
`lib/account-actions.ts`), which also deletes their stored files from disk and any company they own
alone. Deleting a user row directly in the database leaves the files behind. There is no screen for
deleting a company on its own.

## Changing the schema

1. Edit `db/schema.ts` (and `lib/taxonomy.ts` for enum values).
2. `pnpm db:generate` writes a new numbered SQL file in `db/migrations/`. Read it.
3. `pnpm db:migrate` applies it.
4. Commit the schema change and the migration together. Never edit a migration that has been applied
   anywhere else; add a new one.
5. Update this file.
