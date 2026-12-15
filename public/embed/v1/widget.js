/*! wefikHire jobs widget v1. Shows a company's open jobs on any website.
 *
 *   <div data-hiring-board data-company="your-company"></div>
 *   <script src="https://YOUR-WEFIKHIRE-SITE/embed/v1/widget.js" defer></script>
 *
 * Optional attributes on the div:
 *   data-layout="list" | "grid"            (default "list")
 *   data-theme="light" | "dark" | "auto"   (default "light". The widget cannot see your page's
 *                                           background: use "dark" on a dark site, and "auto" only
 *                                           if your site itself switches with the visitor's device)
 *   data-accent="#3f5c10"                  (any CSS colour, for buttons and links)
 */
(() => {
  // The script's own address tells the widget which wefikHire site to ask for jobs.
  const site = new URL(document.currentScript.src).origin;

  const DARK = "color-scheme:dark;--bg:#151a10;--fg:#f1f4ec;--muted:#a7b09e;--border:#2a3222;--accent:#a3e635;--accent-fg:#0f1a05;";
  // Everything lives in a shadow root, so the host page's CSS and this CSS cannot affect each other.
  const STYLES = `
    :host { all: initial; display: block; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: var(--fg); color-scheme: light;
      --bg:#ffffff;--fg:#1c1c1c;--muted:#586054;--border:#dde3d3;--accent:#3f5c10;--accent-fg:#ffffff; }
    :host([data-theme="dark"]) { ${DARK} }
    @media (prefers-color-scheme: dark) { :host([data-theme="auto"]) { ${DARK} } }
    * { box-sizing: border-box; }
    form { display: flex; gap: 8px; margin: 0 0 12px; }
    input, button { font: inherit; min-height: 44px; border-radius: 12px; }
    input { flex: 1; min-width: 0; padding: 0 12px; color: var(--fg); background: var(--bg); border: 1px solid var(--border); }
    button, .apply { padding: 0 20px; border-radius: 999px; font-weight: 600; color: var(--accent-fg); background: var(--accent); border: 0; cursor: pointer; }
    .more { display: block; margin: 12px auto 0; }
    .status { margin: 0 0 12px; color: var(--muted); font-size: 14px; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    ul.grid { grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }
    li { display: flex; flex-direction: column; gap: 4px; padding: 16px; background: var(--bg); border: 1px solid var(--border); border-radius: 16px; }
    h3 { margin: 0; font-size: 18px; line-height: 1.3; }
    h3 a { color: inherit; text-decoration: none; }
    h3 a:hover { text-decoration: underline; }
    p { margin: 0; }
    .meta { color: var(--muted); font-size: 14px; }
    .pay { font-weight: 600; }
    .apply { display: inline-flex; align-items: center; align-self: flex-start; min-height: 44px; margin-top: 8px; border-radius: 999px; text-decoration: none; }
    .credit { margin-top: 12px; color: var(--muted); font-size: 13px; }
    .credit a { color: var(--accent); }
    :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  `;

  /** Build an element. Text always goes in as text, never as HTML. */
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  /** Only http(s) links are ever put on the page. */
  const link = (value) => {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
    } catch {
      return "#";
    }
  };

  const isColor = (value) => window.CSS?.supports?.("color", value) ?? false;

  /** Black or white, whichever is readable on the given colour. Painting it handles every CSS colour syntax. */
  function readableOn(color) {
    const paint = el("canvas", { width: 1, height: 1 }).getContext("2d");
    paint.fillStyle = color;
    paint.fillRect(0, 0, 1, 1);
    const [r, g, b] = paint.getImageData(0, 0, 1, 1).data;
    return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#000000" : "#ffffff";
  }

  const jobCard = (job) =>
    el(
      "li",
      {},
      el("h3", {}, el("a", { href: link(job.url), target: "_blank", rel: "noopener", textContent: job.title })),
      el("p", {
        className: "meta",
        textContent: [job.area ? `${job.area}, ${job.city}` : job.city, job.workArrangementLabel, job.employmentTypeLabel]
          .filter(Boolean)
          .join(" · "),
      }),
      job.salary ? el("p", { className: "pay", textContent: job.salary }) : "",
      el("a", {
        className: "apply",
        href: link(job.url),
        target: "_blank",
        rel: "noopener",
        textContent: "Apply",
        ariaLabel: `Apply for ${job.title}`,
      }),
    );

  function mount(host) {
    const company = host.dataset.company;
    if (!company) {
      console.warn('wefikHire widget: add data-company="your-company" to the element.');
      return;
    }
    host.dataset.ready = "";

    const accent = host.dataset.accent;
    if (accent && isColor(accent)) {
      host.style.setProperty("--accent", accent);
      host.style.setProperty("--accent-fg", readableOn(accent));
    }

    const search = el("input", { type: "search", name: "q", placeholder: "Search jobs", ariaLabel: "Search jobs" });
    const form = el("form", { role: "search" }, search, el("button", { type: "submit", textContent: "Search" }));
    const status = el("p", { className: "status", role: "status" });
    const list = el("ul", { className: host.dataset.layout === "grid" ? "grid" : "" });
    const more = el("button", { type: "button", className: "more", textContent: "Show more jobs", hidden: true });
    const credit = el("p", { className: "credit" });
    host.attachShadow({ mode: "open" }).append(el("style", { textContent: STYLES }), form, status, list, more, credit);

    let page = 1;
    let request;

    async function load(append) {
      request?.abort(); // a newer search replaces one still in flight
      request = new AbortController();
      const url = new URL(`/api/v1/companies/${encodeURIComponent(company)}/jobs`, site);
      url.searchParams.set("page", page);
      if (search.value.trim()) url.searchParams.set("q", search.value.trim());

      status.textContent = "Loading jobs…";
      try {
        const response = await fetch(url, { signal: request.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();

        if (!append) list.replaceChildren();
        list.append(...data.jobs.map(jobCard));
        more.hidden = !data.hasNext;
        const shown = list.children.length;
        status.textContent =
          shown === 0 ? "No open jobs match right now." : `${shown} open ${shown === 1 ? "job" : "jobs"}${data.hasNext ? " shown" : ""}`;
        credit.replaceChildren(
          el("a", { href: link(data.company.url), target: "_blank", rel: "noopener", textContent: `All jobs at ${data.company.name}` }),
          " · Powered by wefikHire",
        );
      } catch (error) {
        if (error.name === "AbortError") return;
        more.hidden = true;
        status.textContent = "Jobs could not be loaded. Please try again later.";
      }
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      page = 1;
      load(false);
    });
    more.addEventListener("click", () => {
      page += 1;
      load(true);
    });
    load(false);
  }

  const boot = () => document.querySelectorAll("[data-hiring-board]:not([data-ready])").forEach(mount);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
