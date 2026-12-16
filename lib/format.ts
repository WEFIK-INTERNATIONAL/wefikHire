import type { SALARY_PERIOD } from "./taxonomy";

export const SITE_NAME = "wefikHire";

/**
 * Browser storage key for the chosen theme. It lives here, not in the toggle component, because the
 * server layout needs the real text: a value exported from a "use client" file arrives on the server
 * as a placeholder function.
 */
export const THEME_KEY = "theme";

/** Limits shown in the browser and enforced on the server, so they live where both can read them. */
export const MAX_RESUME_BYTES = 2 * 1024 * 1024;
export const MAX_LOGO_BYTES = 1024 * 1024;
export const MAX_WORK_ENTRIES = 10;

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** URL-safe ASCII slug. Returns "" for titles with no Latin characters; callers supply a fallback. */
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const inr = new Intl.NumberFormat("en-IN");

export function formatSalary(job: {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: keyof typeof SALARY_PERIOD;
  salaryPublic: boolean;
}) {
  const { salaryMin: min, salaryMax: max } = job;
  if (!job.salaryPublic || (min == null && max == null)) return null;
  const range =
    min != null && max != null && min !== max
      ? `₹${inr.format(min)} – ₹${inr.format(max)}`
      : `₹${inr.format((min ?? max)!)}`;
  return `${range} / ${job.salaryPeriod}`;
}

export const formatDate = (date: Date) =>
  date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

/** "Sun, 20 Dec 2026, 3:00 pm", always in Indian time. */
export const formatDateTime = (date: Date) =>
  date.toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

/**
 * Rows to CSV text for spreadsheets. A cell that begins like a formula (= + - @) gets a leading
 * apostrophe, so a spreadsheet shows it as text and never runs it.
 */
export const toCsv = (rows: (string | number | null | undefined)[][]) =>
  rows
    .map((row) =>
      row
        .map((cell) => {
          let text = cell == null ? "" : String(cell);
          if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
          return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(","),
    )
    .join("\r\n");

export const formatExperience = (years: number) =>
  years === 0 ? "Fresher" : `${years} ${years === 1 ? "year" : "years"} experience`;

/** "a, b , a" ->["a", "b"], capped so one field cannot store an unbounded list. */
export const splitList = (value: string) =>
  [...new Set(value.split(",").map((item) => item.trim().slice(0, 40)).filter(Boolean))].slice(0, 20);

/** Only same-site paths are valid redirect targets; anything else falls back. */
export const safeNext = (next: unknown, fallback = "/") =>
  typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : fallback;

/** A query parameter can repeat; take the first non-empty value. */
export const firstParam = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) || undefined;

export const isHttpUrl =(value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};
