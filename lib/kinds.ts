import { slugify } from "./format";
import { EMPLOYMENT_TYPE, INDUSTRIES } from "./taxonomy";

type KindFilters = { type?: string; arrangement?: string; industry?: string; experience?: number };

/** The kinds of work with a page of their own, /jobs/kind/{slug}: each type, each industry, remote and freshers. */
export const JOB_KINDS = new Map<string, { title: string; filters: KindFilters }>([
  ["freshers", { title: "Jobs for freshers", filters: { experience: 0 } }],
  ["work-from-home", { title: "Work from home jobs", filters: { arrangement: "remote" } }],
  ...Object.entries(EMPLOYMENT_TYPE).map(([type, label]): [string, { title: string; filters: KindFilters }] => [
    slugify(label),
    { title: `${label} jobs`, filters: { type } },
  ]),
  ...INDUSTRIES.filter((name) => name !== "Other").map((name): [string, { title: string; filters: KindFilters }] => [
    slugify(name),
    { title: `${name} jobs`, filters: { industry: name } },
  ]),
]);

/** How many open jobs stand behind each kind, from one grouped query. */
export function countKinds(groups: { type: string; arrangement: string; industry: string; fresher: boolean; jobs: number }[]) {
  const counts = new Map<string, number>();
  for (const [slug, { filters }] of JOB_KINDS) {
    const total = groups
      .filter(
        (group) =>
          (!filters.type || group.type === filters.type) &&
          (!filters.arrangement || group.arrangement === filters.arrangement) &&
          (!filters.industry || group.industry === filters.industry) &&
          (filters.experience == null || group.fresher),
      )
      .reduce((sum, group) => sum + group.jobs, 0);
    if (total > 0) counts.set(slug, total);
  }
  return counts;
}
