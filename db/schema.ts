import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
// Relative import: drizzle-kit loads this file outside the Next.js path aliases.
import {
  COMPANY_TYPE,
  EMPLOYMENT_TYPE,
  JOB_STATUS,
  MEMBER_ROLE,
  SALARY_PERIOD,
  STAGE,
  VERIFICATION,
  WORK_ARRANGEMENT,
  WORK_CATEGORY,
  keys,
} from "../lib/taxonomy";

export * from "./auth-schema";

export const employmentType = pgEnum("employment_type", keys(EMPLOYMENT_TYPE));
export const workArrangement = pgEnum("work_arrangement", keys(WORK_ARRANGEMENT));
export const workCategory = pgEnum("work_category", keys(WORK_CATEGORY));
export const salaryPeriod = pgEnum("salary_period", keys(SALARY_PERIOD));
export const jobStatus = pgEnum("job_status", keys(JOB_STATUS));
export const companyType = pgEnum("company_type", keys(COMPANY_TYPE));
export const verificationLevel = pgEnum("verification_level", keys(VERIFICATION));
export const memberRole = pgEnum("member_role", keys(MEMBER_ROLE));
export const applicationStage = pgEnum("application_stage", keys(STAGE));

const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();
const updatedAt = () =>
  at("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const textList = (name: string) =>
  text(name)
    .array()
    .notNull()
    .default(sql`'{}'::text[]`);

/** The tenant. Every job and application belongs to exactly one company. */
export const company = pgTable("company", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  type: companyType("type").notNull(),
  about: text("about"),
  website: text("website"),
  city: text("city").notNull(),
  verification: verificationLevel("verification").notNull().default("unverified"),
  createdAt: createdAt(),
});

export const companyMember = pgTable(
  "company_member",
  {
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.companyId, t.userId] }),
    index("company_member_user_idx").on(t.userId),
  ],
);

export type ScreeningQuestion = {
  id: string;
  label: string;
  type: "text" | "yes_no";
  required: boolean;
};

export const job = pgTable(
  "job",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    employmentType: employmentType("employment_type").notNull(),
    workArrangement: workArrangement("work_arrangement").notNull(),
    workCategory: workCategory("work_category").notNull(),
    industry: text("industry").notNull(),
    city: text("city").notNull(),
    area: text("area"),
    pincode: text("pincode"),
    // Always captured for matching; shown publicly only when salaryPublic is true.
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    salaryPeriod: salaryPeriod("salary_period").notNull().default("month"),
    salaryPublic: boolean("salary_public").notNull().default(true),
    experienceMin: integer("experience_min").notNull().default(0),
    education: text("education").notNull().default("none"),
    skills: textList("skills"),
    shift: text("shift"),
    benefits: textList("benefits"),
    vacancies: integer("vacancies").notNull().default(1),
    resumeRequired: boolean("resume_required").notNull().default(false),
    questions: jsonb("questions").$type<ScreeningQuestion[]>().notNull().default([]),
    status: jobStatus("status").notNull().default("draft"),
    publishedAt: at("published_at"),
    // Application deadline. A published job past this moment is treated as expired everywhere.
    expiresAt: at("expires_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("job_company_idx").on(t.companyId),
    index("job_listing_idx").on(t.status, t.publishedAt),
    index("job_search_idx").using(
      "gin",
      sql`to_tsvector('english', ${t.title} || ' ' || ${t.description})`,
    ),
  ],
);

/** One account can hold several professional identities, each with its own resume. */
export const candidateProfile = pgTable(
  "candidate_profile",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary"),
    phone: text("phone").notNull(),
    city: text("city").notNull(),
    experienceYears: integer("experience_years").notNull().default(0),
    education: text("education").notNull().default("none"),
    skills: textList("skills"),
    languages: textList("languages"),
    resumeUrl: text("resume_url"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("candidate_profile_user_idx").on(t.userId)],
);

/** What the employer sees: the profile as it was when the candidate applied. */
export type ProfileSnapshot = {
  name: string;
  email: string;
  title: string;
  summary: string | null;
  phone: string;
  city: string;
  experienceYears: number;
  education: string;
  skills: string[];
  languages: string[];
  resumeUrl: string | null;
};

export const application = pgTable(
  "application",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    // Denormalised so every employer query can be scoped by tenant without a join.
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id").references(() => candidateProfile.id, {
      onDelete: "set null",
    }),
    snapshot: jsonb("snapshot").$type<ProfileSnapshot>().notNull(),
    answers: jsonb("answers").$type<Record<string, string>>().notNull().default({}),
    stage: applicationStage("stage").notNull().default("new"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("application_job_user_idx").on(t.jobId, t.userId),
    index("application_company_idx").on(t.companyId),
    index("application_user_idx").on(t.userId),
  ],
);
