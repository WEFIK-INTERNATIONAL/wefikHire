import type { AlertFilters } from "@/db/schema";
import { EMPLOYMENT_TYPE, INDUSTRIES, WORK_ARRANGEMENT, WORK_CATEGORY, known } from "./taxonomy";

/** The part of a job search worth saving. Unknown names and values are dropped, as they are in a search. */
export function cleanAlert(raw: Record<string, unknown>): AlertFilters {
  const text = (name: string, max: number) => (typeof raw[name] === "string" ? raw[name].trim().slice(0, max) : "") || undefined;
  const number = (name: string, max: number) => {
    const value = raw[name];
    if (value === "" || value == null) return undefined;
    const parsed = Math.trunc(Number(value));
    return parsed >= 0 && parsed <= max ? parsed : undefined;
  };
  const filters: AlertFilters = {
    q: text("q", 100),
    city: text("city", 80),
    type: known(EMPLOYMENT_TYPE, text("type", 40)),
    arrangement: known(WORK_ARRANGEMENT, text("arrangement", 40)),
    category: known(WORK_CATEGORY, text("category", 40)),
    industry: INDUSTRIES.find((name) => name === raw.industry),
    minPay: number("minPay", 10_000_000) || undefined,
    experience: number("experience", 50),
  };
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));
}

/** A saved search in words, such as "driver jobs in Kolkata · Full-time". */
export function alertLabel(filters: AlertFilters) {
  const name = (labels: Record<string, string>, value?: string) => value && labels[value];
  const { q, city, minPay, experience } = filters;
  return [
    [q ? `${q} jobs` : "Jobs", city && `in ${city}`].filter(Boolean).join(" "),
    name(EMPLOYMENT_TYPE, filters.type),
    name(WORK_ARRANGEMENT, filters.arrangement),
    name(WORK_CATEGORY, filters.category),
    filters.industry,
    minPay && `₹${minPay.toLocaleString("en-IN")}+ a month`,
    experience === 0 ? "Freshers can apply" : experience && `Up to ${experience} years experience`,
  ]
    .filter(Boolean)
    .join(" · ");
}
