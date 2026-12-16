import type { ReactNode } from "react";
import type { job } from "@/db/schema";
import { saveJob } from "@/lib/employer-actions";
import {
  EDUCATION,
  EMPLOYMENT_TYPE,
  INDUSTRIES,
  JOB_STATUS,
  SALARY_PERIOD,
  SHIFT,
  WORK_ARRANGEMENT,
  WORK_CATEGORY,
} from "@/lib/taxonomy";
import { MAX_DEADLINE_DAYS, MAX_QUESTIONS } from "@/lib/validation";
import { ActionForm } from "./action-form";
import { QuestionBuilder } from "./question-builder";
import { card, input } from "./styles";
import { Field, Options } from "./ui";

const DAY = 86_400_000;
const DEFAULT_DEADLINE_DAYS = 30;

/** YYYY-MM-DD for a date input, in Indian time. */
const dateInput = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `section-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div role="group" aria-labelledby={id} className={`${card} space-y-5 p-5 sm:p-7`}>
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      {children}
    </div>
  );
}

function Checkbox({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-5 accent-brand" />
      {label}
    </label>
  );
}

/**
 * The one job-posting form for every kind of work. `existing` switches it to edit mode.
 * `now` is passed in by the page so the form itself never reads the clock while rendering.
 */
export function JobForm({ existing, now }: { existing?: typeof job.$inferSelect; now: Date }) {
  const deadline = existing?.expiresAt && existing.expiresAt > now
    ? existing.expiresAt
    : new Date(now.getTime() + DEFAULT_DEADLINE_DAYS * DAY);

  return (
    <ActionForm
      action={saveJob.bind(null, existing?.id ?? null)}
      submitLabel={existing ? "Save changes" : "Save job"}
      className="space-y-6"
    >
      <Section title="The job">
        <Field label="Job title">
          <input name="title" required maxLength={120} defaultValue={existing?.title} placeholder="e.g. Retail Sales Associate" className={input} />
        </Field>
        <Field label="Description" hint="What the person will do, who you are looking for, and anything they should know.">
          <textarea name="description" required minLength={30} maxLength={10000} rows={8} defaultValue={existing?.description} className={input} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Employment type">
            <select name="employmentType" defaultValue={existing?.employmentType ?? "full_time"} className={input}>
              <Options labels={EMPLOYMENT_TYPE} />
            </select>
          </Field>
          <Field label="Work arrangement">
            <select name="workArrangement" defaultValue={existing?.workArrangement ?? "onsite"} className={input}>
              <Options labels={WORK_ARRANGEMENT} />
            </select>
          </Field>
          <Field label="Work category">
            <select name="workCategory" defaultValue={existing?.workCategory ?? "blue_collar"} className={input}>
              <Options labels={WORK_CATEGORY} />
            </select>
          </Field>
          <Field label="Industry">
            <select name="industry" defaultValue={existing?.industry ?? INDUSTRIES[0]} className={input}>
              {INDUSTRIES.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>
        </div>
      </Section>

      <Section title="Location">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="City">
            <input name="city" required maxLength={80} defaultValue={existing?.city} placeholder="e.g. Kolkata" className={input} />
          </Field>
          <Field label="Area (optional)">
            <input name="area" maxLength={120} defaultValue={existing?.area ?? ""} placeholder="e.g. Salt Lake" className={input} />
          </Field>
          <Field label="PIN code (optional)">
            <input name="pincode" inputMode="numeric" pattern="\d{6}" maxLength={6} defaultValue={existing?.pincode ?? ""} className={input} />
          </Field>
        </div>
      </Section>

      <Section title="Pay">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Minimum (₹)">
            <input name="salaryMin" type="number" min={0} step={1} defaultValue={existing?.salaryMin ?? ""} className={input} />
          </Field>
          <Field label="Maximum (₹)">
            <input name="salaryMax" type="number" min={0} step={1} defaultValue={existing?.salaryMax ?? ""} className={input} />
          </Field>
          <Field label="Paid per">
            <select name="salaryPeriod" defaultValue={existing?.salaryPeriod ?? "month"} className={input}>
              <Options labels={SALARY_PERIOD} />
            </select>
          </Field>
        </div>
        <Checkbox name="salaryPublic" label="Show the pay on the job page (recommended)" defaultChecked={existing?.salaryPublic ?? true} />
      </Section>

      <Section title="Requirements">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Minimum experience (years)" hint="Use 0 if freshers can apply.">
            <input name="experienceMin" type="number" min={0} max={50} step={1} required defaultValue={existing?.experienceMin ?? 0} className={input} />
          </Field>
          <Field label="Education">
            <select name="education" defaultValue={existing?.education ?? "none"} className={input}>
              <Options labels={EDUCATION} />
            </select>
          </Field>
          <Field label="Shift (optional)">
            <select name="shift" defaultValue={existing?.shift ?? ""} className={input}>
              <option value="">Not specified</option>
              <Options labels={SHIFT} />
            </select>
          </Field>
          <Field label="Number of vacancies">
            <input name="vacancies" type="number" min={1} max={10000} step={1} required defaultValue={existing?.vacancies ?? 1} className={input} />
          </Field>
        </div>
        <Field label="Skills (optional)" hint="Separate with commas.">
          <input name="skills" defaultValue={existing?.skills.join(", ")} placeholder="e.g. Customer handling, Billing, Hindi" className={input} />
        </Field>
        <Field label="Benefits (optional)" hint="Separate with commas.">
          <input name="benefits" defaultValue={existing?.benefits.join(", ")} placeholder="e.g. Food, Transport, Weekly off" className={input} />
        </Field>
      </Section>

      <Section title="Applications">
        <Checkbox name="resumeRequired" label="Candidates must attach a resume" defaultChecked={existing?.resumeRequired ?? false} />
        <QuestionBuilder initial={existing?.questions ?? []} max={MAX_QUESTIONS} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Apply by" hint="The job closes automatically after this date.">
            <input
              name="deadline"
              type="date"
              required
              min={dateInput(now)}
              max={dateInput(new Date(now.getTime() + MAX_DEADLINE_DAYS * DAY))}
              defaultValue={dateInput(deadline)}
              className={input}
            />
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={existing?.status ?? "published"} className={input}>
              {existing ? (
                <Options labels={JOB_STATUS} />
              ) : (
                <>
                  <option value="published">Publish now</option>
                  <option value="draft">Save as draft</option>
                </>
              )}
            </select>
          </Field>
        </div>
      </Section>
    </ActionForm>
  );
}
