# Integrations

How other websites show wefikHire jobs: the public API, the embed widget and the WordPress plugin. All
three show the same jobs and link to the same canonical job page.

**Principle:** create a job once, show it anywhere, receive every application in one place.

In the examples, replace `https://hire.example.com` with the wefikHire site's address and `your-company`
with the last part of the company's careers page address (`/companies/your-company`).

## Public API (v1)

Read-only. No key. Any origin may call it. It returns only what public job pages already show; pay is
`null` when the employer keeps it private. Responses may be cached for 60 seconds.

### List a company's open jobs

```
GET /api/v1/companies/{company}/jobs?q={search}&page={n}
```

| Parameter | Meaning |
| --- | --- |
| `company` | The company's address name |
| `q` | Optional search words |
| `page` | Optional, starts at 1. 20 jobs per page |

```json
{
  "company": { "name": "Example Stores", "slug": "example-stores", "url": "https://hire.example.com/companies/example-stores" },
  "jobs": [
    {
      "id": "517e17ef-ce59-45f1-9ed0-df9a0c8100d7",
      "title": "Delivery Partner",
      "city": "Kolkata",
      "area": null,
      "employmentType": "daily_wage",
      "employmentTypeLabel": "Daily wage",
      "workArrangement": "field",
      "workArrangementLabel": "Field work",
      "salary": "₹700 – ₹900 / day",
      "publishedAt": "2026-12-15T10:30:23.780Z",
      "url": "https://hire.example.com/jobs/delivery-partner-kolkata-abc123"
    }
  ],
  "page": 1,
  "hasNext": false
}
```

An unknown company, or one that staff have suspended, answers `404` with
`{ "error": "Company not found" }`.

### One job

```
GET /api/v1/jobs/{slug}
```

Returns the job's title, description, `open` (true or false), company, place, classification with labels,
`salary`, `experienceMinYears`, `education`, `shift`, `skills`, `benefits`, `vacancies`, `publishedAt`,
`applyBy` and its canonical `url`. An unknown or draft job answers `404`, and so does a job that staff
have taken down.

A job that was closed, paused or ran past its date still answers, with `"open": false`. Check that field
before showing an apply button.

Code: [app/api/v1/](../app/api/v1/).

### Not in the API yet

Keys, write access (creating jobs or applications), webhooks and rate limits. See
[ROADMAP.md](ROADMAP.md).

## Embed widget

Two lines on any website. No framework, no backend, no build step.

```html
<div data-hiring-board data-company="your-company"></div>
<script src="https://hire.example.com/embed/v1/widget.js" defer></script>
```

Each employer's Company page (Hire, then the Company tab) shows this snippet with their own values filled in.

| Attribute on the `div` | Values | Default |
| --- | --- | --- |
| `data-company` | The company's address name | required |
| `data-layout` | `list`, `grid` | `list` |
| `data-theme` | `light`, `dark`, `auto` | `light` |
| `data-accent` | Any CSS colour, for buttons and links | wefikHire green |

What it does:

- Lists the company's open jobs with a search box and a "Show more jobs" button.
- Job titles and Apply buttons open the job's page on wefikHire in a new tab. Applying happens there.
- Draws inside a shadow root, so the host site's styles and the widget's styles cannot affect each other.
- Picks black or white button text to stay readable on the chosen accent colour.
- Shows a plain message if jobs cannot be loaded.

Things to know:

- The widget cannot see the host page's background. Use `data-theme="dark"` on a dark site, and `auto`
  only if the site itself follows the visitor's device theme.
- It looks for placeholders once, when the script runs. A placeholder added later by a single-page app is
  not picked up; include the script again after adding it.
- Several boards can be on one page. Load the script once.
- The widget shows jobs to visitors. It does not make those jobs indexable on the host site: search
  engines are pointed at the canonical job pages on wefikHire.

Code: [public/embed/v1/widget.js](../public/embed/v1/widget.js). Example page:
[examples/static-site/index.html](../examples/static-site/index.html).

To try it locally, run `pnpm dev`, then in another terminal:

```bash
python3 -m http.server 8899 --bind 127.0.0.1 --directory examples/static-site
```

Open http://localhost:8899. The page is on a different origin from the app, as a real site would be.

## WordPress plugin

Folder: [integrations/wordpress/wefikhire-jobs/](../integrations/wordpress/wefikhire-jobs/). It is a thin
wrapper: it prints the widget's placeholder and loads the widget script.

Install:

1. Zip the `wefikhire-jobs` folder and upload it under Plugins → Add New → Upload Plugin, or copy the
   folder into `wp-content/plugins/`.
2. Activate it.
3. Open Settings → wefikHire Jobs. Enter the wefikHire address and the company.
4. Add the shortcode to a page.

```
[wefikhire_jobs]
[wefikhire_jobs layout="grid" theme="dark" accent="#3f5c10"]
[wefikhire_jobs company="another-company"]
```

Requires WordPress 6.3 and PHP 7.4 or newer.

**Status:** the PHP passes a syntax check. It has not been installed and run inside a WordPress site yet.
Do that before giving it to an employer.

Not built: a block for the block editor, an Elementor widget, job pages generated inside WordPress, and
listing in the WordPress plugin directory.

## Planned

| Integration | What it will be |
| --- | --- |
| React and Next.js package | Components over the same API, with server rendering for Next.js sites |
| Webhooks | Signed events when an application arrives or a job changes |
| Custom-domain careers site | The hosted careers page on `careers.company.com`, server-rendered so the employer's domain can rank |
| Zapier, n8n | After webhooks |

## Rules for anyone extending this

- Anything served to other sites is versioned in its path (`/api/v1`, `/embed/v1`). A breaking change gets
  a new version beside the old one.
- The public API never exposes more than the public job page shows.
- Every integration links to the canonical job page. Do not create a second address for the same job.
- A key that is safe to put in a web page must never unlock private data. Private access will need
  server-side keys.
