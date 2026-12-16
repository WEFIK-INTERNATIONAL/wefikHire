import { EDUCATION, keys } from "./taxonomy";

type JobSide = {
  title: string;
  city: string;
  workArrangement: string;
  experienceMin: number;
  education: string;
  skills: readonly string[];
};
type PersonSide = { title: string; city: string; experienceYears: number; education: string; skills: readonly string[]; languages?: readonly string[] };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const years = (count: number) => `${count} ${count === 1 ? "year" : "years"}`;
const words = (value: string): string[] => value.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

/**
 * Compare a job with a person's profile, in words both sides can check for themselves.
 * It orders lists and explains the order. It never hides or rejects anyone: see docs/PRODUCT.md.
 */
export function matchProfile(job: JobSide, person: PersonSide) {
  const fits: string[] = [];
  const gaps: string[] = [];

  const remote = job.workArrangement === "remote";
  const near = remote || same(job.city, person.city);
  if (remote) fits.push("Remote");
  else if (near) fits.push("Same city");
  else gaps.push(`Lives in ${person.city}`);

  const experienced = person.experienceYears >= job.experienceMin;
  if (person.experienceYears > 0 && experienced) fits.push(`${years(person.experienceYears)} experience`);
  else if (experienced) fits.push("Freshers can apply");
  else gaps.push(`Asks for ${years(job.experienceMin)}, has ${person.experienceYears || "none"}`);

  const levels: string[] = keys(EDUCATION); // lowest first
  const label = (level: string) => EDUCATION[level as keyof typeof EDUCATION] ?? level;
  const educated = levels.indexOf(person.education) >= levels.indexOf(job.education);
  if (job.education !== "none") {
    if (educated) fits.push(label(person.education));
    else if (person.education === "none") gaps.push("Education not stated");
    else gaps.push(`Asks for ${label(job.education)}, has ${label(person.education)}`);
  }

  // Employers often list languages among the skills, so both of the person's lists count.
  const own = [...person.skills, ...(person.languages ?? [])];
  const has = (skill: string) => own.some((item) => same(item, skill));
  const shared = job.skills.filter(has);
  const missing = job.skills.filter((skill) => !has(skill));
  if (shared.length > 0) fits.push(`${shared.length} of ${job.skills.length} skills: ${shared.join(", ")}`);
  if (missing.length > 0) gaps.push(`Not listed: ${missing.join(", ")}`);

  const titleWords = words(person.title);
  const inTitle = titleWords.filter((word) => words(job.title).includes(word)).length / (titleWords.length || 1);
  const score =
    0.3 * inTitle +
    0.3 * (job.skills.length > 0 ? shared.length / job.skills.length : 0.5) +
    0.2 * Number(near) +
    0.1 * (experienced ? 1 : person.experienceYears / job.experienceMin) +
    0.1 * Number(educated);

  return { fits, gaps, score };
}
