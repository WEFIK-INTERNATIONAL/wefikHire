# wefikHire design system

The look of wefikHire, and the reasons behind it. Every page follows this file. The values live in
[app/globals.css](app/globals.css) and [components/styles.ts](components/styles.ts); change them there and
here together.

## Direction

wefikHire is a product of [WEFIK](https://www.wefik.in). The parent site is lime and deep olive green on a
paper background, set in a neo-grotesque typeface with pill-shaped buttons. wefikHire keeps that family
resemblance and turns the volume down:

- **Light and calm by default.** People read job details and fill forms here, often on a phone, sometimes
  for a long time. A warm paper background and dark ink are easier on the eyes than pure white and black.
- **Green means go, and trust.** The deep olive green carries every action. It reads as steady and safe,
  which matters on a site where people share phone numbers and look for honest work.
- **Lime is a spark, not a paint.** The bright lime of the parent brand has almost no contrast on a light
  background, so it appears only on dark surfaces and as small decoration.

Sources: the colours, radii, easing curve and pill shapes were read from wefik.in's own stylesheets on
15 Dec 2026. No other sites were compared.

## Logo mark

The **Hi mark** (`public/brand/mark.svg`) is wefikHire's own identity — distinct from WEFIK. It is an
asymmetric H where the right stem carries a floating dot, reading as "Hi", the first word of "Hire" and
of every new connection. The tapered crossbar rises left-to-right like a wave.

| Variant | File | Use |
| --- | --- | --- |
| Light | `public/brand/mark.svg` | On `background`, `card`, or white |
| Dark | `public/brand/mark-dark.svg` | On `deep` (#121f04) |
| Mono | `public/brand/mark-mono.svg` | Single-colour print, embossing |

PNGs at 32, 64, 128, 256 and 512 px are pre-generated in `public/brand/`. The brand asset library is
at `/brand`.

## Colour

Components use the token names, never raw values. Light is the default for every visitor; dark is opt-in
through the header toggle and remembered in the browser.

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `background` | `#f6f8f1` | `#0c0f09` | Page background (paper) |
| `card` | `#ffffff` | `#151a10` | Raised surfaces: cards, inputs |
| `subtle` | `#edf1e4` | `#1c2315` | Quiet fills: chips, hover, section bands, skeletons |
| `foreground` | `#1c1c1c` | `#f1f4ec` | Body text and headings (ink) |
| `muted` | `#586054` | `#a7b09e` | Secondary text |
| `border` | `#dde3d3` | `#2a3222` | Hairlines and control borders |
| `brand` | `#3f5c10` | `#a3e635` | Primary buttons, links, focus rings |
| `brand-hover` | `#2c410a` | `#bef264` | Hover state of `brand` |
| `brand-fg` | `#ffffff` | `#0f1a05` | Text on `brand` |
| `brand-soft` | `#e7f2cf` | `#1e2e08` | Tinted fill behind brand-coloured text (badges, avatars) |
| `lime` | `#a3e635` | `#a3e635` | Accent on dark surfaces and small decoration only |
| `deep` | `#121f04` | `#070a04` | Dark surface: footer, employer panel |
| `deep-fg` | `#eef4de` | `#eef4de` | Text on `deep` |
| `danger` | `#b3261e` | `#ff8a80` | Errors and destructive actions |
| `warn` / `warn-soft` | `#7a4d00` / `#fbefc9` | `#f2c14e` / `#33270a` | Waiting and caution states |

Rules:

- Text on `background` or `card` uses `foreground` or `muted`. Both pass 4.5:1.
- `brand` on `card` is about 8:1. `brand` on `brand-soft` is about 6.5:1.
- Never put `lime` text on a light surface. On `deep` it is fine.
- Colour never carries meaning alone: badges and states always have a word.

## Typography

| Use | Family | Why |
| --- | --- | --- |
| Headings, logo | **Host Grotesk** | The closest free relative of the parent brand's PP Neue Montreal |
| Body, forms, numbers | **Inter** | Very legible at small sizes, has tabular figures and the rupee sign (₹) |

Both are loaded with `next/font` (self-hosted, no layout shift) with the `latin` and `latin-ext` subsets.
`latin-ext` matters: it contains ₹.

- Headings (`h1`–`h3`) get Host Grotesk, weight 600 and `-0.02em` tracking from the base styles. Use
  `font-sans tracking-normal` on a heading that should look like body text (small card titles).
- Scale: hero `text-6xl` (phone `2.5rem`), page title `text-3xl`/`text-4xl`, section `text-2xl`, card title
  `text-lg`, body `text-base` (16px), secondary `text-sm`, captions `text-xs`.
- Body text is 16px or larger. Long text is capped near 70 characters per line.
- Pay and other figures use `tabular-nums` so digits line up.
- The small uppercase label above a heading is the `eyebrow` style.

Regional languages are not built yet. When they are, pair these with Noto Sans Bengali and Noto Sans
Devanagari, which `next/font` also provides.

## Spacing and layout

- Tailwind's 4px scale throughout. Inside cards: `p-4` to `p-6`. Between sections on the home page:
  `py-14`, `sm:py-20`.
- Content width is `max-w-6xl`. Forms sit in `max-w-xl` to `max-w-3xl`.
- Every page except the home page is centred by [app/(main)/layout.tsx](<app/(main)/layout.tsx>). The home
  page manages its own width so sections can span the screen.
- Phone first. Layouts are single-column until `sm` or `md`; the job page gains its side column at `lg`.

## Shape and depth

| Element | Radius |
| --- | --- |
| Buttons, chips, badges | Full pill |
| Inputs, small tiles | `rounded-xl` (12px) |
| Cards and panels | `rounded-2xl` (16px) |

Two shadows, both tinted with the brand's dark green instead of grey: `shadow-card` at rest and
`shadow-lift` for hover and for the one emphasised panel. Borders do most of the separating; shadows stay
soft.

## Motion

- One easing curve, `ease-soft` (`cubic-bezier(0.16, 1, 0.3, 1)`, the parent site's curve), at 200ms.
- Cards that are links lift 2px on hover. Buttons press in slightly.
- Smooth scrolling is the browser's own (`scroll-behavior: smooth`) for in-page links such as "Apply now".
  There is no scroll-hijacking library: it slows budget phones, which many job seekers use.
- `prefers-reduced-motion` turns off smooth scrolling and all transitions.

## Components

All shared pieces are in [components/](components/).

| Piece | Where | Notes |
| --- | --- | --- |
| Primary button | `button` in `styles.ts` | Pill, `brand`. One per view where possible |
| Quiet button | `buttonQuiet` | Pill, bordered. Secondary actions and filter chips |
| Link | `link` | Brand colour, always underlined |
| Input, select, textarea | `input` | 44px tall, 16px text, brand border and soft ring on focus |
| Card | `card`, `cardHover` | Add `cardHover` when the whole card is a link |
| Field | `Field` in `ui.tsx` | Label wraps the control, optional hint below |
| Badge | `Badge` | Tones: neutral, brand, warn, danger |
| Company avatar | `CompanyAvatar` | The company's logo on white (`logo` token, the same in both themes), or its initial in a tinted tile |
| Tabs | `SectionNav` | The candidate, employer and staff areas. Scrolls sideways on phones |
| Quiet removal | `buttonDanger` in `styles.ts` | Withdraw, remove, cancel |
| Select beside a button | `inputInline` in `styles.ts` | `input` at its natural width |
| Good-news line | `Notice` | After a redirect, at the top of the page |
| Reading page | `Article`, `Part` in `article.tsx` | Help, about, privacy, terms |
| Job card | `JobCard`, `JobList` | The one way a job appears in a list |
| Form with errors | `ActionForm` | Shows the server's message, keeps what was typed |
| Icons | `Icon` in `icons.tsx` | One 24px line set. Decoration only: text carries the meaning |
| Header, footer | `site-header.tsx`, `mobile-menu.tsx`, `site-footer.tsx` | On phones the links sit in a panel and the bell stays visible. Footer is the `deep` surface |

Every control has a visible focus state and a 44px touch target.

## Imagery

No stock photos and no illustrations yet. The home page hero uses three real job cards as its visual.
Icons are the single line set above; emoji are never used as icons.

## The embed widget

[public/embed/v1/widget.js](public/embed/v1/widget.js) runs on other companies' websites, so it carries
its own copy of the light and dark colours and uses the visitor's system font. Keep its values in step
with the table above.

The site icon and social image ([app/icon.svg](app/icon.svg), [app/apple-icon.tsx](app/apple-icon.tsx),
[app/opengraph-image.tsx](app/opengraph-image.tsx)) are images, not pages, so they cannot read the tokens
either. They carry their own copies of `deep`, `lime` and `paper`. These and the widget are the only
places where colour values are written out.

## Decisions still open

1. **Logo.** The header uses a "w" tile and a wordmark as a placeholder. Replace it with the real mark.
2. **Brand font.** If WEFIK's PP Neue Montreal licence covers this product, swap it in for Host Grotesk in
   [app/layout.tsx](app/layout.tsx) with `next/font/local`. Nothing else needs to change.
3. **Favicon and social image.** `app/icon.svg`, `app/apple-icon.tsx` and `app/opengraph-image.tsx` now
   draw the placeholder "w" tile and wordmark in the brand colours. Replace all three when the real logo
   exists.
