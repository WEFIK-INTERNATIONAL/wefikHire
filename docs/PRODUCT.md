# Product

What wefikHire is, who it is for, and the decisions that are already made. Read this before proposing a
feature. It condenses the founding blueprint of 15 December 2026.

## What it is

**Post once. Hire anywhere.** wefikHire is hiring infrastructure, not only a job portal. Three products
share one job database:

1. **A job marketplace.** Candidates find jobs and apply.
2. **A lightweight applicant tracking system (ATS).** Employers post jobs and manage applicants from new
   to hired.
3. **An embeddable hiring engine.** Any company adds its jobs to its own website without building anything.

The third part is the differentiator. A pure job portal has a chicken-and-egg problem: candidates do not
come without jobs, and employers do not pay without candidates. Because a company can use wefikHire on its
own website with its own visitors, the product is useful before the marketplace has traffic, and every
company that embeds it becomes a distribution channel.

## Who it is for

| Person | What they need |
| --- | --- |
| Small employer (shop owner, startup, local business) | Post a vacancy from a phone, get applicants, call them |
| Growing company or agency | A team, a pipeline, a careers page, jobs on their own site |
| Job seeker, from daily wage to developer | Find real jobs nearby, apply fast, see what happens next |
| Platform staff | Keep fake jobs out, verify employers |

First market: India. First focus: local and operational hiring for small and medium employers (retail,
hospitality, delivery, warehouse, sales). The data model covers every kind of work from the start.

## Decisions that are locked

| Topic | Decision |
| --- | --- |
| Category | Hiring software plus a job marketplace, on one engine |
| Candidates | One account, several professional profiles, each with its own resume |
| Candidates and money | Applying is free. No pay-to-apply, no paid visibility. Ever |
| Employers | Company workspaces with several users and roles |
| Job model | One posting engine. Employment type, work arrangement, work category and industry are separate fields |
| Architecture | One modular application, multi-tenant by company, API-first. No microservices until they are needed |
| Integrations | Part of the foundation: public API, widget, WordPress, SDKs, custom-domain career sites |
| Canonical URL | A job has one canonical page, however many sites show it |
| Search engines | Built in from the start. Nobody can promise first place; the platform gives the right signals |
| AI | Only where it helps a measurable step. Explainable. Never rejects a candidate on its own |
| Growth | Search traffic, company integrations, direct employer acquisition |

## Three things that are not up for trade

1. **The integration engine is part of the foundation.** Do not build features that only work on the
   central site.
2. **Candidate trust beats cheap employer acquisition.** Fake jobs, misleading pay and loose access to
   candidate data would end the marketplace.
3. **Do not chase every competitor's feature.** Win on affordability, accessibility, integration and a
   simple hiring flow, then expand.

## Pricing (hypotheses, not tested)

Two separate things are sold:

- **Job credits**, pay per post: about ₹20 (basic, short), ₹50 (standard), ₹100 (priority, longer). Even
  the cheapest post needs limits and verification, or it attracts spam.
- **Employer subscriptions** for the software: Free, Starter (~₹199/month), Growth (~₹499), Business
  (~₹999), then custom plans for agencies and enterprises. Plans differ by open jobs, team size, analytics,
  integrations and API access.

Later revenue: featured jobs, extra seats, white-label career sites, API plans, bulk hiring.

None of this is built. See [ROADMAP.md](ROADMAP.md).

## Trust and safety principles

- Employers have a verification level: unverified, verified, trusted. Unverified employers are limited.
- GST registration is never compulsory. Many honest small businesses do not have it.
- Any signed-in person can report a job. Staff review reports and can take a job down.
- Candidate data is shared with an employer only when the candidate applies, and only the profile they
  chose.
- The product is designed for India's Digital Personal Data Protection Rules, 2025: consent, access
  controls, retention, deletion and export. See [SECURITY.md](SECURITY.md) for what exists today.

## How success is measured

Not sign-ups or page views. The numbers that matter:

- Verified, active employers and genuine open jobs
- Applications per job, and how many started applications are completed
- **Time to first qualified applicant** (the employer's real question)
- Time to first recruiter response
- Interview-to-hire conversion
- Employers who post again, and subscription renewals
- Websites using the embed
- Fraud reports and complaints

Measuring these is not built yet.

## Competitors worth studying

Learn the workflow, do not copy the interface.

| Product | Learn from it |
| --- | --- |
| Naukri | Structured posting, screening questions, response management |
| LinkedIn | Professional profiles, pipelines, notes, team collaboration |
| Indeed | Simple discovery and applying |
| Apna | Local and mass hiring, mobile-first |
| Workable | Career pages, embeds, API, scorecards, analytics |
| Zoho Recruit | Roles, automation, reporting |
| WP Job Manager | WordPress-native job listings |
