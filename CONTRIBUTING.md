# Contributing

Short version of how to work in this repository. The detail is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Before you start

1. Read [docs/PRODUCT.md](docs/PRODUCT.md) for what is already decided.
2. Find the feature in [docs/ROADMAP.md](docs/ROADMAP.md). It says what exists, what is missing and what
   it needs.
3. Set up and run the app: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#set-up).

## While you work

- Follow the rules in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#rules) and the security rules in
  [docs/SECURITY.md](docs/SECURITY.md#rules-for-contributors).
- Use the tokens and components in [DESIGN.md](DESIGN.md). No raw colours, no new fonts.
- Keep it small. Build what the task needs, not what it might need later.

## Before you push

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

Then check your change in the browser. If it touches a flow below, walk that flow with the demo accounts
from `db/seed.ts`:

| Flow | Steps |
| --- | --- |
| Apply | Candidate signs in, opens a job, applies with a profile. The job page shows "You applied" |
| Hire | Employer opens the job's applicants, adds a note, moves the stage. The candidate gets a notification |
| Post | Employer posts a job with a question. It appears on the home page and in `/api/v1/companies/<company>/jobs` |
| Close | Employer closes a job. It leaves search and the sitemap; its page says closed |
| Moderate | Candidate reports a job. Admin takes it down at `/admin`: its page and `/api/v1/jobs/<slug>` say "not found". Admin restores it |
| Suspend | Admin suspends the company with a reason. Its jobs leave search, its careers page says "not found", the employer sees the reason and cannot publish. Admin lifts it and everything returns |
| Email | Create a new account. The confirmation email is at http://localhost:8025. Before clicking it, creating a company is refused; after, it works |
| Password | "Forgot your password?" on the sign-in page. Use the emailed link once; a second use fails |
| Resume | Candidate uploads a PDF on a profile and applies with it. The employer opens it from the applicant list. A third account opening the same `/files/<id>` gets "not found" |
| Resume reading | With a key set, choose a PDF on a new profile. The fields fill in; change one; save. The change is kept. “Undo” empties the form again |
| Alerts | Candidate searches with a filter and presses “Alert me about new ones”. Employer publishes a job that matches: one notification. Editing the job sends nothing |
| Interview | Employer schedules one from the applicant card. The candidate accepts, and the employer sees “Confirmed” |
| Invite | Owner adds an email with no account. The person signs up, confirms, and joins from `/employer` |
| Block | Staff block a person: they are signed out and cannot sign in. Unblock restores them |
| Account | Switch emails off on `/account`; a stage change then sends no email. "Download my data" returns a file. Delete a throwaway account by typing DELETE |
| Verify | Employer requests verification. Admin approves. The badge appears |
| Tenancy | Signed in as one company, open another company's `/employer/jobs/<id>`. It must say "not found" |
| Widget | Serve `examples/static-site` on another port. Jobs load, search works |

## Commits

- One purpose per commit. Message in the form `type: what changed`, where type is `feat`, `fix`, `docs`,
  `refactor`, `test` or `chore`. Say why in the body when it is not obvious.
- Commit a schema change together with its migration.
- Never commit `.env` or real credentials.

## Documentation is part of the change

| If you | Update |
| --- | --- |
| Finish or start a feature | [docs/ROADMAP.md](docs/ROADMAP.md) and [CHANGELOG.md](CHANGELOG.md) |
| Change a table | [docs/DATA-MODEL.md](docs/DATA-MODEL.md) |
| Change the API, widget or plugin | [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) |
| Add an environment variable or outside service | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and `.env.example` |
| Change a colour, font or shared component | [DESIGN.md](DESIGN.md) |
| Close or open a security gap | [docs/SECURITY.md](docs/SECURITY.md) |
| Change how the pieces fit together | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
