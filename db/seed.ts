// Demo data for local development: a verified employer with open jobs, a candidate and a platform admin.
// Run with `pnpm db:seed`. Safe to re-run: each account and the demo company are created only if missing.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq, inArray } from "drizzle-orm";
import { db } from "../lib/db";
import { slugify } from "../lib/format";
import * as schema from "./schema";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo accounts in production.");

// Local-only demo credentials. These accounts exist only in a development database.
const DEMO_PASSWORD = "demo-password-123";
const EMPLOYER = { name: "Demo Employer", email: "employer@wefikhire.test", password: DEMO_PASSWORD };
const CANDIDATE = { name: "Demo Candidate", email: "candidate@wefikhire.test", password: DEMO_PASSWORD };
const ADMIN = { name: "Demo Admin", email: "admin@wefikhire.test", password: DEMO_PASSWORD };

// Same auth setup as the app, without the Next.js cookie plugin a script cannot use.
const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true },
});

const DAY = 86_400_000;

type NewJob = Omit<typeof schema.job.$inferInsert, "companyId" | "slug" | "status" | "publishedAt" | "expiresAt">;

const jobs: NewJob[] = [
  {
    title: "Retail Sales Associate",
    description:
      "Help customers choose footwear on the shop floor, keep the display tidy and handle billing at the counter.\n\nFreshers are welcome. We train you in the first week.",
    employmentType: "full_time",
    workArrangement: "onsite",
    workCategory: "blue_collar",
    industry: "Retail",
    city: "Kolkata",
    area: "Gariahat",
    salaryMin: 12000,
    salaryMax: 15000,
    skills: ["Customer handling", "Billing", "Bengali", "Hindi"],
    shift: "day",
    benefits: ["Weekly off", "Sales incentive"],
    vacancies: 5,
    questions: [{ id: "join-now", label: "Can you join within a week?", type: "yes_no", required: true }],
  },
  {
    title: "Delivery Partner",
    description:
      "Deliver parcels across south Kolkata on your own two-wheeler. Fuel allowance is paid on top of the daily rate.",
    employmentType: "daily_wage",
    workArrangement: "field",
    workCategory: "blue_collar",
    industry: "Delivery & Logistics",
    city: "Kolkata",
    salaryMin: 700,
    salaryMax: 900,
    salaryPeriod: "day",
    skills: ["Driving", "Local routes"],
    shift: "flexible",
    benefits: ["Fuel allowance"],
    vacancies: 20,
    questions: [{ id: "licence", label: "Do you have a two-wheeler licence?", type: "yes_no", required: true }],
  },
  {
    title: "Warehouse Supervisor",
    description:
      "Run the inbound shift at our Pune warehouse: plan the team, check stock against invoices and keep the floor safe.",
    employmentType: "full_time",
    workArrangement: "onsite",
    workCategory: "blue_collar",
    industry: "Warehouse",
    city: "Pune",
    area: "Chakan",
    salaryMin: 22000,
    salaryMax: 28000,
    experienceMin: 2,
    education: "twelfth",
    skills: ["Inventory", "Team handling", "Excel"],
    shift: "rotational",
    benefits: ["Transport", "Food"],
  },
  {
    title: "Frontend Developer",
    description:
      "Build the storefront for our online shop with React and Next.js. You will own features from design handoff to release.",
    employmentType: "full_time",
    workArrangement: "remote",
    workCategory: "white_collar",
    industry: "IT & Software",
    city: "Bengaluru",
    salaryMin: 900000,
    salaryMax: 1400000,
    salaryPeriod: "year",
    experienceMin: 2,
    education: "graduate",
    skills: ["React", "Next.js", "TypeScript"],
    resumeRequired: true,
    questions: [{ id: "portfolio", label: "Share a link to something you built.", type: "text", required: false }],
  },
  {
    title: "Digital Marketing Intern",
    description:
      "Help run our social media pages and product listings. A three-month internship with a stipend and a certificate.",
    employmentType: "internship",
    workArrangement: "hybrid",
    workCategory: "white_collar",
    industry: "Sales & Marketing",
    city: "Kolkata",
    area: "Salt Lake",
    salaryMin: 8000,
    salaryMax: 8000,
    education: "twelfth",
    skills: ["Social media", "Canva", "English"],
  },
  {
    title: "Part-time Cashier",
    description: "Handle the billing counter for the evening rush, four hours a day. Suits students.",
    employmentType: "part_time",
    workArrangement: "onsite",
    workCategory: "blue_collar",
    industry: "Retail",
    city: "Mumbai",
    area: "Andheri West",
    salaryMin: 120,
    salaryMax: 150,
    salaryPeriod: "hour",
    salaryPublic: false,
    skills: ["Billing", "Cash handling"],
    shift: "flexible",
  },
];

/** The id of the account with this email, creating the account if it does not exist yet. */
async function ensureUser(body: typeof EMPLOYER) {
  const [existing] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, body.email));
  return existing?.id ?? (await auth.api.signUpEmail({ body })).user.id;
}

async function main() {
  const employerId = await ensureUser(EMPLOYER);
  const candidateId = await ensureUser(CANDIDATE);
  const adminId = await ensureUser(ADMIN);
  await db.insert(schema.platformAdmin).values({ userId: adminId }).onConflictDoNothing();
  // Demo addresses cannot receive mail, so they are marked as confirmed.
  await db
    .update(schema.user)
    .set({ emailVerified: true })
    .where(inArray(schema.user.id, [employerId, candidateId, adminId]));

  const [seeded] = await db
    .select({ id: schema.company.id })
    .from(schema.company)
    .where(eq(schema.company.slug, "wefik-demo-stores"));
  if (seeded) return console.log("Demo accounts checked. Demo company and jobs are already in place.");

  const [company] = await db
    .insert(schema.company)
    .values({
      slug: "wefik-demo-stores",
      name: "Wefik Demo Stores",
      type: "company",
      city: "Kolkata",
      about: "A demo retailer with shops, a warehouse and an online store. Used to show how hiring works on wefikHire.",
      verification: "verified",
    })
    .returning();
  await db.insert(schema.companyMember).values({ companyId: company.id, userId: employerId, role: "owner" });

  await db.insert(schema.job).values(
    jobs.map((job, index) => ({
      ...job,
      companyId: company.id,
      slug: `${slugify(`${job.title} ${job.city}`)}-demo${index + 1}`,
      status: "published" as const,
      publishedAt: new Date(Date.now() - index * 3_600_000),
      expiresAt: new Date(Date.now() + 30 * DAY),
    })),
  );

  await db.insert(schema.candidateProfile).values([
    {
      userId: candidateId,
      title: "Retail Sales Associate",
      phone: "9876543210",
      city: "Kolkata",
      experienceYears: 1,
      education: "twelfth",
      skills: ["Customer handling", "Billing"],
      languages: ["Bengali", "Hindi", "English"],
    },
    {
      userId: candidateId,
      title: "Delivery Partner",
      phone: "9876543210",
      city: "Kolkata",
      education: "tenth",
      skills: ["Driving", "Local routes"],
      languages: ["Bengali", "Hindi"],
    },
  ]);

  console.log(`Seeded ${jobs.length} jobs, 1 company and 3 demo accounts (see db/seed.ts).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
