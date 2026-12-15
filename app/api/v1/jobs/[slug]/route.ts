import { SITE_URL, formatSalary } from "@/lib/format";
import { getJobBySlug } from "@/lib/jobs";
import { EDUCATION, EMPLOYMENT_TYPE, SHIFT, WORK_ARRANGEMENT } from "@/lib/taxonomy";

// Public, read-only detail of one job. Like the company feed, it exposes only what the job page shows.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=60",
};

const label = (labels: Record<string, string>, value: string | null) => (value ? (labels[value] ?? value) : null);

export async function GET(_request: Request, { params }: RouteContext<"/api/v1/jobs/[slug]">) {
  const found = await getJobBySlug((await params).slug);
  if (!found) return Response.json({ error: "Job not found" }, { status: 404, headers });
  const { job, company, isLive } = found;

  return Response.json(
    {
      id: job.id,
      title: job.title,
      description: job.description,
      open: isLive,
      url: `${SITE_URL}/jobs/${job.slug}`,
      company: {
        name: company.name,
        slug: company.slug,
        verification: company.verification,
        url: `${SITE_URL}/companies/${company.slug}`,
      },
      city: job.city,
      area: job.area,
      industry: job.industry,
      employmentType: job.employmentType,
      employmentTypeLabel: EMPLOYMENT_TYPE[job.employmentType],
      workArrangement: job.workArrangement,
      workArrangementLabel: WORK_ARRANGEMENT[job.workArrangement],
      salary: formatSalary(job), // null when the employer keeps pay private
      experienceMinYears: job.experienceMin,
      education: label(EDUCATION, job.education),
      shift: label(SHIFT, job.shift),
      skills: job.skills,
      benefits: job.benefits,
      vacancies: job.vacancies,
      publishedAt: job.publishedAt,
      applyBy: job.expiresAt,
    },
    { headers },
  );
}
