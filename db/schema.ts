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
  INTERVIEW_MODE,
  INTERVIEW_STATUS,
  JOB_STATUS,
  MEMBER_ROLE,
  REPORT_REASON,
  REPORT_STATUS,
  REVIEW_STATUS,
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
export const reportReason = pgEnum("report_reason", keys(REPORT_REASON));
export const reportStatus = pgEnum("report_status", keys(REPORT_STATUS));
export const reviewStatus = pgEnum("review_status", keys(REVIEW_STATUS));
export const interviewMode = pgEnum("interview_mode", keys(INTERVIEW_MODE));
export const interviewStatus = pgEnum("interview_status", keys(INTERVIEW_STATUS));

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
  // A public image. The bytes live in storage under logoKey and are served by /logos/[key].
  logoKey: text("logo_key"),
  logoType: text("logo_type"),
  verification: verificationLevel("verification").notNull().default("unverified"),
  // Set by a platform admin. A suspended company cannot publish, and its jobs are taken down.
  suspendedAt: at("suspended_at"),
  suspendedReason: text("suspended_reason"),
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

/**
 * Someone asked to join a hiring team before they had a confirmed account. They see it on /employer
 * once they sign in with this email, and accept or decline there.
 */
export const companyInvitation = pgTable(
  "company_invitation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: memberRole("role").notNull(),
    invitedBy: text("invited_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("company_invitation_company_email_idx").on(t.companyId, t.email), index("company_invitation_email_idx").on(t.email)],
);

export type ScreeningQuestion = {
  id: string;
  label: string;
  type: "text" | "yes_no" | "choice";
  required: boolean;
  /** The answers to choose from. Only for type "choice". */
  options?: string[];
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
    // Set by a platform admin to take a job down. Overrides the employer's own status.
    suspendedAt: at("suspended_at"),
    suspendedReason: text("suspended_reason"),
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

/**
 * An uploaded file. The bytes live in storage (lib/storage.ts) under `storageKey`; this row records
 * who owns it. Downloads go through /files/[id], which decides who may read it.
 */
export const file = pgTable(
  "file",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    size: integer("size").notNull(),
    contentType: text("content_type").notNull(),
    storageKey: text("storage_key").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("file_owner_idx").on(t.ownerId)],
);

/** One job in a person's work history. Dates are free text: many people remember only a year. */
export type WorkEntry = {
  role: string;
  company: string;
  start: string;
  end: string;
  details: string;
};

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
    // The highest qualification in the person's own words, e.g. "B.Com, University of Calcutta, 2021".
    qualification: text("qualification"),
    skills: textList("skills"),
    languages: textList("languages"),
    workHistory: jsonb("work_history").$type<WorkEntry[]>().notNull().default([]),
    resumeUrl: text("resume_url"),
    // An uploaded PDF. A profile may have this, a link in resumeUrl, both or neither.
    resumeFileId: uuid("resume_file_id").references(() => file.id, { onDelete: "set null" }),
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
  /** The rest are missing on applications sent before these fields existed. */
  resumeFileId?: string | null;
  qualification?: string | null;
  workHistory?: WorkEntry[];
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

/** Staff of the platform itself. Granted from the command line: `pnpm admin:grant <email>`. */
export const platformAdmin = pgTable("platform_admin", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
});

/** An employer's request to be verified, reviewed by a platform admin. */
export const verificationRequest = pgTable(
  "verification_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    submittedBy: text("submitted_by").references(() => user.id, { onDelete: "set null" }),
    contactPhone: text("contact_phone").notNull(),
    gstin: text("gstin"),
    registrationNumber: text("registration_number"),
    proofUrl: text("proof_url"),
    note: text("note"),
    status: reviewStatus("status").notNull().default("pending"),
    reviewNote: text("review_note"),
    reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: at("reviewed_at"),
    createdAt: createdAt(),
  },
  (t) => [index("verification_request_company_idx").on(t.companyId), index("verification_request_status_idx").on(t.status)],
);

/** A signed-in person flagging a job as suspicious. One report per person per job. */
export const jobReport = pgTable(
  "job_report",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reason: reportReason("reason").notNull(),
    details: text("details"),
    status: reportStatus("status").notNull().default("open"),
    resolvedBy: text("resolved_by").references(() => user.id, { onDelete: "set null" }),
    resolvedAt: at("resolved_at"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("job_report_job_reporter_idx").on(t.jobId, t.reporterId), index("job_report_status_idx").on(t.status)],
);

/**
 * A message for one user, shown in the in-app inbox.
 * This table is also the outbox that email, SMS and Telegram delivery will read from later.
 */
export const notification = pgTable(
  "notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href").notNull(),
    readAt: at("read_at"),
    // When the email copy was sent. Null means not sent (yet, or email is off, or the person opted out).
    emailedAt: at("emailed_at"),
    createdAt: createdAt(),
  },
  (t) => [index("notification_user_idx").on(t.userId, t.createdAt)],
);

/** A recruiter's private note on an applicant. Never shown to the candidate. */
export const applicationNote = pgTable(
  "application_note",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => application.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    // 1 to 5, or null for a note without a score.
    rating: integer("rating"),
    createdAt: createdAt(),
  },
  (t) => [index("application_note_application_idx").on(t.applicationId)],
);

/** One interview with an applicant. The employer proposes it; the candidate accepts or declines. */
export const interview = pgTable(
  "interview",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => application.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    startsAt: at("starts_at").notNull(),
    minutes: integer("minutes").notNull(),
    mode: interviewMode("mode").notNull(),
    // An address, a meeting link or who will call, depending on the mode.
    place: text("place").notNull(),
    note: text("note"),
    status: interviewStatus("status").notNull().default("proposed"),
    createdAt: createdAt(),
  },
  (t) => [index("interview_application_idx").on(t.applicationId), index("interview_company_idx").on(t.companyId, t.startsAt)],
);

export const savedJob = pgTable(
  "saved_job",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    jobId: uuid("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.jobId] })],
);

/** A saved search. When a job that matches is first published, the person is notified. */
export const jobAlert = pgTable(
  "job_alert",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    filters: jsonb("filters").$type<AlertFilters>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("job_alert_user_label_idx").on(t.userId, t.label)],
);

/** The part of a job search that can be saved. Same names and meaning as JobFilters in lib/jobs.ts. */
export type AlertFilters = {
  q?: string;
  city?: string;
  type?: string;
  arrangement?: string;
  category?: string;
  industry?: string;
  minPay?: number;
  experience?: number;
};

/** One row per use of something with a daily limit: a resume read by AI, an invitation sent. See lib/usage.ts. */
export const usageEvent = pgTable(
  "usage_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("usage_event_kind_idx").on(t.kind, t.createdAt)],
);

/** A person platform staff have blocked. While the row exists they cannot sign in. */
export const userSuspension = pgTable("user_suspension", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  createdAt: createdAt(),
});

/** A message to platform staff from the Contact page. */
export const supportRequest = pgTable(
  "support_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    resolvedAt: at("resolved_at"),
    createdAt: createdAt(),
  },
  (t) => [index("support_request_open_idx").on(t.resolvedAt, t.createdAt)],
);

/** Per-user preferences. A missing row means the defaults. */
export const userSettings = pgTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  emailNotifications: boolean("email_notifications").notNull().default(true),
  updatedAt: updatedAt(),
});

/** What platform staff did, for accountability. Written by lib/admin-actions.ts, never edited. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    action: text("action").notNull(),
    target: text("target").notNull(),
    detail: text("detail"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_log_created_idx").on(t.createdAt)],
);
