import { SITE_URL, formatSalary } from "@/lib/format";
import { getCompanyBySlug, searchJobs } from "@/lib/jobs";

// Public, read-only feed of one company's open jobs. This is the contract website widgets,
// the WordPress plugin and SDKs will build on, so it exposes only what the job page already shows.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=60",
};

export async function GET(request: Request, { params }: RouteContext<"/api/v1/companies/[slug]/jobs">) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  if (!company) return Response.json({ error: "Company not found" }, { status: 404, headers });

  const page = Number(new URL(request.url).searchParams.get("page")) || 1;
  const result = await searchJobs({ company: slug, page });

  return Response.json(
    {
      company: { name: company.name, slug: company.slug, url: `${SITE_URL}/companies/${company.slug}` },
      jobs: result.jobs.map((job) => ({
        id: job.id,
        title: job.title,
        city: job.city,
        area: job.area,
        employmentType: job.employmentType,
        workArrangement: job.workArrangement,
        salary: formatSalary(job), // null when the employer keeps pay private
        publishedAt: job.publishedAt,
        url: `${SITE_URL}/jobs/${job.slug}`,
      })),
      page: result.page,
      hasNext: result.hasNext,
    },
    { headers },
  );
}
