import { z } from "zod";
import { MAX_WORK_ENTRIES, isHttpUrl, splitList } from "./format";
import {
  COMPANY_TYPE,
  EDUCATION,
  EMPLOYMENT_TYPE,
  INDUSTRIES,
  INTERVIEW_MODE,
  JOB_STATUS,
  MEMBER_ROLE,
  REPORT_REASON,
  SALARY_PERIOD,
  SHIFT,
  WORK_ARRANGEMENT,
  WORK_CATEGORY,
  keys,
} from "./taxonomy";

/** What a form action returns to its form: null on success, a message on failure. */
export type FormState = { error: string } | null;

const DAY = 86_400_000;
export const MAX_DEADLINE_DAYS = 90;
export const MAX_QUESTIONS = 10;
export const MAX_OPTIONS = 10;

const required = (label: string, max: number) =>
  z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "That text is too long")
    .optional()
    .transform((value) => value || null);

const int = (label: string, min: number, max: number) =>
  z.coerce
    .number(`${label} must be a number`)
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} is too large`);

const optionalAmount = z.preprocess(
  (value) => (value === "" || value == null ? null : value),
  z.coerce.number("Salary must be a number").int().min(0).max(100_000_000).nullable(),
);

const checkbox = z.preprocess((value) => value === "on", z.boolean());

const list = z
  .string()
  .optional()
  .transform((value) => splitList(value ?? ""));

const optionalLink = z
  .string()
  .trim()
  .max(300)
  .optional()
  .transform((value) => value || null)
  .refine((value) => value === null || isHttpUrl(value), "Links must start with https://");

const oneOf = <T extends Record<string, string>>(labels: T, label: string) =>
  z.enum(keys(labels), `Choose a valid ${label}`);

/** A list edited in the browser and submitted as one JSON field. An absent field is an empty list. */
const parseJsonList = (value: unknown) => {
  try {
    return JSON.parse(typeof value === "string" && value ? value : "[]");
  } catch {
    return undefined;
  }
};

const questions = z.preprocess(
  parseJsonList,
  z
    .array(
      z
        .object({
          id: z.string().regex(/^[a-z0-9-]{1,40}$/),
          label: required("Question", 200),
          type: z.enum(["text", "yes_no", "choice"]),
          required: z.boolean(),
          options: z
            .array(z.string().trim().max(100, "That answer is too long"))
            .transform((options) => [...new Set(options.filter(Boolean))])
            .optional(),
        })
        .transform(({ options, ...question }) => (question.type === "choice" ? { ...question, options: options ?? [] } : question))
        .refine(
          (question) => !("options" in question) || (question.options.length >= 2 && question.options.length <= MAX_OPTIONS),
          `A question with answers to choose from needs at least two answers, and at most ${MAX_OPTIONS}`,
        ),
      "Screening questions are invalid",
    )
    .max(MAX_QUESTIONS, `You can ask up to ${MAX_QUESTIONS} questions`),
);

// The deadline is a calendar date; applications stay open until the end of that day in India.
const deadline = z.iso
  .date("Choose an application deadline")
  .transform((date) => new Date(`${date}T23:59:59+05:30`))
  .refine((date) => date.getTime() > Date.now(), "The deadline must be today or later")
  .refine(
    (date) => date.getTime() < Date.now() + (MAX_DEADLINE_DAYS + 1) * DAY,
    `The deadline can be at most ${MAX_DEADLINE_DAYS} days away`,
  );

export const jobInput = z
  .object({
    title: required("Job title", 120),
    description: required("Description", 10_000).min(30, "Describe the job in at least 30 characters"),
    employmentType: oneOf(EMPLOYMENT_TYPE, "employment type"),
    workArrangement: oneOf(WORK_ARRANGEMENT, "work arrangement"),
    workCategory: oneOf(WORK_CATEGORY, "work category"),
    industry: z.enum(INDUSTRIES, "Choose a valid industry"),
    city: required("City", 80),
    area: optional(120),
    pincode: z
      .string()
      .trim()
      .regex(/^(\d{6})?$/, "PIN code must be 6 digits")
      .optional()
      .transform((value) => value || null),
    salaryMin: optionalAmount,
    salaryMax: optionalAmount,
    salaryPeriod: oneOf(SALARY_PERIOD, "salary period"),
    salaryPublic: checkbox,
    experienceMin: int("Experience", 0, 50),
    education: oneOf(EDUCATION, "education level"),
    skills: list,
    shift: z
      .enum(keys(SHIFT))
      .or(z.literal(""))
      .optional()
      .transform((value) => value || null),
    benefits: list,
    vacancies: int("Vacancies", 1, 10_000),
    resumeRequired: checkbox,
    questions,
    status: oneOf(JOB_STATUS, "status"),
    deadline,
  })
  .refine(
    (job) => job.salaryMin == null || job.salaryMax == null || job.salaryMin <= job.salaryMax,
    "Minimum salary cannot be more than maximum salary",
  );

export const companyInput = z.object({
  name: required("Company name", 120),
  type: oneOf(COMPANY_TYPE, "employer type"),
  city: required("City", 80),
  about: optional(2000),
  website: optionalLink,
});

/** An Indian mobile number without spaces or dashes, or null when the text is not one. */
export const cleanMobile = (value: string) => {
  const digits = value.replace(/[\s-]/g, "");
  return /^(\+91)?[6-9]\d{9}$/.test(digits) ? digits : null;
};

const indianMobile = z.string("Phone number is required").transform((value, context) => {
  const phone = cleanMobile(value);
  if (!phone) context.addIssue({ code: "custom", message: "Enter a valid 10-digit mobile number" });
  return phone ?? "";
});

const workHistory = z.preprocess(
  parseJsonList,
  z
    .array(
      z.object({
        role: required("Job title in your work history", 100),
        company: z.string().trim().max(100),
        start: z.string().trim().max(20),
        end: z.string().trim().max(20),
        details: z.string().trim().max(500),
      }),
      "Your work history could not be read",
    )
    .max(MAX_WORK_ENTRIES, `You can list up to ${MAX_WORK_ENTRIES} jobs`),
);

export const profileInput = z.object({
  title: required("Profile title", 80),
  summary: optional(1000),
  phone: indianMobile,
  city: required("City", 80),
  experienceYears: int("Experience", 0, 60),
  education: oneOf(EDUCATION, "education level"),
  qualification: optional(160),
  skills: list,
  languages: list,
  workHistory,
  resumeUrl: optionalLink,
});

/** What an employer sends when asking to be verified. Only the phone number is compulsory. */
export const verificationInput = z.object({
  contactPhone: indianMobile,
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])?$/, "GSTIN must be 15 characters, like 19ABCDE1234F1Z5")
    .optional()
    .transform((value) => value || null),
  registrationNumber: optional(60),
  proofUrl: optionalLink,
  note: optional(1000),
});

export const reportInput = z.object({
  reason: oneOf(REPORT_REASON, "reason"),
  details: optional(1000),
});

export const memberInput = z.object({
  email: z.email("Enter a valid email address").transform((value) => value.toLowerCase()),
  // Ownership is not handed out from the team page.
  role: z.enum(keys(MEMBER_ROLE), "Choose a valid role").exclude(["owner"]),
});

export const noteInput = z.object({
  body: required("Note", 2000),
  rating: z.enum(["", "1", "2", "3", "4", "5"]).optional().transform((value) => (value ? Number(value) : null)),
});

export const MAX_INTERVIEW_DAYS = 180;

/** An interview to propose. The browser sends a local date and time, which is read as Indian time. */
export const interviewInput = z
  .object({
    startsAt: z
      .string("Choose a date and time")
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time")
      .transform((value) => new Date(`${value}:00+05:30`))
      .refine((date) => !Number.isNaN(date.getTime()), "Choose a date and time")
      .refine((date) => date.getTime() > Date.now(), "The interview must be in the future")
      .refine((date) => date.getTime() < Date.now() + MAX_INTERVIEW_DAYS * DAY, "That date is too far away"),
    minutes: int("Length", 10, 480),
    mode: oneOf(INTERVIEW_MODE, "interview type"),
    place: required("Place, link or phone details", 300),
    note: optional(1000),
  })
  .refine((value) => value.mode !== "video" || isHttpUrl(value.place), "Paste the meeting link, starting with https://");

export const supportInput = z.object({
  subject: required("Subject", 120),
  message: required("Message", 3000).min(10, "Tell us a little more"),
});

export const isUuid = (value: unknown): value is string => z.uuid().safeParse(value).success;

/** Validate a submitted form. Reports the first problem in words a person can act on. */
export function parseForm<T>(
  schema: z.ZodType<T>,
  formData: FormData,
): { ok: true; data: T } | { ok: false; error: string } {
  const result = schema.safeParse(Object.fromEntries(formData));
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, error: result.error.issues[0]?.message ?? "Please check the form and try again." };
}
