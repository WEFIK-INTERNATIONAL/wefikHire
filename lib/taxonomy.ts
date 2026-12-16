// Single source for enum values (stored in the database) and their labels (shown in the UI).
// Employment type, work arrangement, work category and industry are deliberately separate axes.

export const EMPLOYMENT_TYPE = {
  full_time: "Full-time",
  part_time: "Part-time",
  internship: "Internship",
  contract: "Contract",
  temporary: "Temporary",
  freelance: "Freelance / Gig",
  seasonal: "Seasonal",
  apprenticeship: "Apprenticeship",
  daily_wage: "Daily wage",
  volunteer: "Volunteer",
} as const;

export const WORK_ARRANGEMENT = {
  onsite: "On-site",
  remote: "Remote",
  hybrid: "Hybrid",
  field: "Field work",
} as const;

export const WORK_CATEGORY = {
  blue_collar: "Blue-collar",
  white_collar: "White-collar",
  specialist: "Specialist",
} as const;

export const SALARY_PERIOD = {
  hour: "hour",
  day: "day",
  week: "week",
  month: "month",
  year: "year",
} as const;

export const JOB_STATUS = {
  draft: "Draft",
  published: "Published",
  paused: "Paused",
  closed: "Closed",
} as const;

export const COMPANY_TYPE = {
  individual: "Individual employer / shop owner",
  small_business: "Startup or small business",
  company: "Medium or large company",
  agency: "Recruitment agency",
  staffing: "Staffing company",
  institution: "College / educational institution",
  ngo: "NGO / organisation",
  franchise: "Franchise / multi-location business",
} as const;

export const VERIFICATION = {
  unverified: "Unverified",
  verified: "Verified",
  trusted: "Trusted",
} as const;

export const MEMBER_ROLE = {
  owner: "Owner",
  hr_manager: "HR Manager",
  recruiter: "Recruiter",
  hiring_manager: "Hiring Manager",
  interviewer: "Interviewer",
  viewer: "Viewer",
} as const;

// Roles that may create and change jobs and move applicants.
export const WRITE_ROLES: readonly (keyof typeof MEMBER_ROLE)[] = [
  "owner",
  "hr_manager",
  "recruiter",
  "hiring_manager",
];

export const STAGE = {
  new: "New",
  review: "Under review",
  shortlisted: "Shortlisted",
  interview_scheduled: "Interview scheduled",
  interview_done: "Interview completed",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
} as const;

/** Stages where the application is over: nothing more is expected from either side. */
export const CLOSED_STAGES = ["hired", "rejected", "withdrawn"] as const satisfies readonly (keyof typeof STAGE)[];

export const EDUCATION = {
  none: "No requirement",
  tenth: "10th pass",
  twelfth: "12th pass",
  diploma: "Diploma / ITI",
  graduate: "Graduate",
  postgraduate: "Postgraduate",
} as const;

export const SHIFT = {
  day: "Day shift",
  night: "Night shift",
  rotational: "Rotational shift",
  flexible: "Flexible hours",
} as const;

export const REPORT_REASON = {
  asks_for_money: "Asks for money or a fee",
  fake_job: "Fake job or fake company",
  misleading: "Misleading pay or description",
  offensive: "Offensive or discriminatory",
  other: "Something else",
} as const;

export const REPORT_STATUS = {
  open: "Open",
  dismissed: "Dismissed",
  actioned: "Job removed",
} as const;

export const REVIEW_STATUS = {
  pending: "Waiting for review",
  approved: "Approved",
  rejected: "Not approved",
} as const;

export const INTERVIEW_MODE = {
  phone: "Phone call",
  video: "Video call",
  in_person: "In person",
} as const;

export const INTERVIEW_STATUS = {
  proposed: "Waiting for reply",
  accepted: "Confirmed",
  declined: "Cannot attend",
  cancelled: "Cancelled",
} as const;

// Roles that may add, change and remove team members.
export const TEAM_ADMIN_ROLES: readonly (keyof typeof MEMBER_ROLE)[] = ["owner"];

// Stored as text, not a database enum: the occupation taxonomy is expected to grow.
export const INDUSTRIES = [
  "Retail",
  "Sales & Marketing",
  "Delivery & Logistics",
  "Warehouse",
  "Hospitality",
  "Manufacturing",
  "Construction",
  "Security",
  "Housekeeping",
  "IT & Software",
  "Finance & Accounting",
  "Healthcare",
  "Education",
  "Agriculture",
  "Other",
] as const;

type Labels = Record<string, string>;

/** Enum values as the non-empty tuple that pgEnum and z.enum expect. */
export const keys = <T extends Labels>(labels: T) =>
  Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]];

/** A value from a URL or form, if it is one of the listed keys. Anything else is dropped. */
export const known = <T extends Labels>(labels: T, value?: string) =>
  value && Object.hasOwn(labels, value) ? (value as keyof T & string) : undefined;
