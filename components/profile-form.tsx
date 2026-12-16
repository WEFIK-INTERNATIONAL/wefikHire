"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { WorkEntry, candidateProfile } from "@/db/schema";
import { readResume, saveProfile } from "@/lib/candidate-actions";
import { MAX_RESUME_BYTES, MAX_WORK_ENTRIES } from "@/lib/format";
import { EDUCATION } from "@/lib/taxonomy";
import { ActionForm } from "./action-form";
import { Icon } from "./icons";
import { button, buttonQuiet, card, input, link } from "./styles";
import { Field, Options } from "./ui";
import { WorkHistoryEditor } from "./work-history-editor";

/** What the fields show. Everything is text, as in the form itself, except the list of jobs. */
type Values = {
  title: string;
  phone: string;
  city: string;
  experienceYears: string;
  education: string;
  qualification: string;
  summary: string;
  skills: string;
  languages: string;
  workHistory: WorkEntry[];
};

const textFields = ["title", "phone", "city", "experienceYears", "education", "qualification", "summary", "skills", "languages"] as const;

/** The form as it stands now, including anything typed since it was last filled. */
function currentValues(form: HTMLFormElement): Values {
  const data = new FormData(form);
  const values = Object.fromEntries(textFields.map((name) => [name, String(data.get(name) ?? "")]));
  return { ...values, workHistory: JSON.parse(String(data.get("workHistory") ?? "[]")) } as Values;
}

type Reading = { state: "idle" | "reading" | "undone" } | { state: "done"; filled: number; before: Values } | { state: "failed"; message: string };

/**
 * Create or edit one professional profile. `next` returns the person to the job they were applying to.
 * With `canReadResume`, choosing a PDF fills the fields for them; they check and change anything, then save.
 */
export function ProfileForm({
  existing,
  next,
  canReadResume = false,
}: {
  existing?: typeof candidateProfile.$inferSelect;
  next?: string;
  canReadResume?: boolean;
}) {
  const [values, setValues] = useState<Values>({
    title: existing?.title ?? "",
    phone: existing?.phone ?? "",
    city: existing?.city ?? "",
    experienceYears: String(existing?.experienceYears ?? 0),
    education: existing?.education ?? "none",
    qualification: existing?.qualification ?? "",
    summary: existing?.summary ?? "",
    skills: existing?.skills.join(", ") ?? "",
    languages: existing?.languages.join(", ") ?? "",
    workHistory: existing?.workHistory ?? [],
  });
  // The fields keep their own state as people type. A new version makes them start again from `values`.
  const [version, setVersion] = useState(0);
  const [reading, setReading] = useState<Reading>({ state: "idle" });
  const [chosen, setChosen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const latest = useRef(0);

  function show(nextValues: Values) {
    setValues(nextValues);
    setVersion((current) => current + 1);
  }

  async function fillFromResume() {
    const file = fileInput.current?.files?.[0];
    const form = fileInput.current?.form;
    if (!file || !form) return;
    // Checked here as well as on the server, so a large file is not sent for nothing.
    if (file.size > MAX_RESUME_BYTES) return setReading({ state: "failed", message: "The resume must be 2 MB or smaller." });

    const attempt = ++latest.current;
    setReading({ state: "reading" });
    const data = new FormData();
    data.set("resume", file);
    const result = await readResume(data).catch(() => ({
      error: "We could not read that resume just now. You can try again, or fill in the form yourself.",
    }));
    if (attempt !== latest.current) return; // another file was chosen while this one was being read
    if ("error" in result) return setReading({ state: "failed", message: result.error });

    const before = currentValues(form);
    const { workHistory, ...draft } = result.draft;
    const found = Object.entries(draft).filter(([, value]) => value !== undefined);
    show({
      ...before,
      ...Object.fromEntries(found.map(([name, value]) => [name, String(value)])),
      workHistory: workHistory.length > 0 ? workHistory : before.workHistory,
    });
    setReading({ state: "done", filled: found.length + (workHistory.length > 0 ? 1 : 0), before });
  }

  const reads = reading.state === "reading";

  return (
    <ActionForm action={saveProfile.bind(null, existing?.id ?? null)} submitLabel={existing ? "Save changes" : "Save profile"} busy={reads}>
      {next && <input type="hidden" name="next" value={next} />}

      <fieldset className={`${card} space-y-4 p-5`}>
        <legend className="sr-only">Resume</legend>
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
            <Icon name={canReadResume ? "sparkle" : "file"} />
          </span>
          <div>
            <h2 className="text-lg font-semibold">{canReadResume ? "Upload your resume and we fill this in" : "Your resume (optional)"}</h2>
            <p className="mt-0.5 text-sm text-muted">
              {canReadResume
                ? "Choose a PDF. Every detail we find goes into the form below, and you can change any of it before you save. No resume? Just fill in the form."
                : "Many jobs do not need one. Upload a PDF, or paste a link to it."}
            </p>
          </div>
        </div>

        {existing?.resumeFileId && (
          <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <a href={`/files/${existing.resumeFileId}`} target="_blank" rel="noopener" className={link}>
              View your uploaded resume
            </a>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" name="removeResume" className="size-4 accent-brand" />
              Remove it
            </label>
          </p>
        )}

        <Field label={existing?.resumeFileId ? "Replace it with another PDF" : "Resume (PDF, up to 2 MB)"}>
          <input
            ref={fileInput}
            name="resume"
            type="file"
            accept="application/pdf"
            onChange={(event) => {
              setChosen(Boolean(event.target.files?.length));
              latest.current++; // whatever was being read is no longer the chosen file
              setReading({ state: "idle" });
              // A new profile is empty, so it fills at once. An existing one waits to be asked.
              if (canReadResume && !existing) void fillFromResume();
            }}
            className={`${input} file:mr-3 file:rounded-full file:border-0 file:bg-brand file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-fg`}
          />
        </Field>

        {canReadResume && (existing || reading.state === "failed") && chosen && !reads && reading.state !== "done" && (
          <button type="button" onClick={fillFromResume} className={existing ? button : buttonQuiet}>
            <Icon name="sparkle" className="size-4" />
            {reading.state === "failed" ? "Try again" : "Fill the form from this resume"}
          </button>
        )}

        <div role="status" className="empty:hidden">
          {reads && (
            <p className="flex items-center gap-3 rounded-xl bg-subtle px-4 py-3 font-medium">
              <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
              Reading your resume. This usually takes under half a minute.
            </p>
          )}
          {reading.state === "done" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3 text-brand">
              <p className="font-medium">
                {reading.filled === 0
                  ? "We could not find any details to fill in."
                  : `We filled in ${reading.filled} ${reading.filled === 1 ? "field" : "fields"}. Check each one before you save.`}
              </p>
              {reading.filled > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    show(reading.before);
                    setReading({ state: "undone" });
                  }}
                  className="min-h-9 rounded-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand"
                >
                  Undo
                </button>
              )}
            </div>
          )}
          {reading.state === "undone" && <p className="text-sm text-muted">The form is back as it was. Your resume is still attached.</p>}
          {reading.state === "failed" && (
            <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger">{reading.message}</p>
          )}
        </div>

        {canReadResume && (
          <p className="text-sm text-muted">
            Your PDF is sent to an AI service (Claude, by Anthropic) to be read.{" "}
            <Link href="/privacy" className={link}>
              How we use your data
            </Link>
          </p>
        )}
      </fieldset>

      <div key={version} className="space-y-5">
        <Field label="Profile title" hint="The kind of work this profile is for. You can make a different profile for other work.">
          <input name="title" required maxLength={80} defaultValue={values.title} placeholder="e.g. Delivery Partner" className={input} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mobile number" hint="Shared only with employers you apply to.">
            <input name="phone" type="tel" required autoComplete="tel" inputMode="tel" defaultValue={values.phone} placeholder="98765 43210" className={input} />
          </Field>
          <Field label="City">
            <input name="city" required maxLength={80} autoComplete="address-level2" defaultValue={values.city} placeholder="e.g. Kolkata" className={input} />
          </Field>
          <Field label="Experience (years)" hint="Use 0 if you are a fresher.">
            <input name="experienceYears" type="number" min={0} max={60} step={1} required defaultValue={values.experienceYears} className={input} />
          </Field>
          <Field label="Education">
            <select name="education" defaultValue={values.education} className={input}>
              <option value="none">Prefer not to say</option>
              <Options labels={Object.fromEntries(Object.entries(EDUCATION).filter(([value]) => value !== "none"))} />
            </select>
          </Field>
        </div>
        <Field label="Qualification (optional)" hint="Your highest course, where, and the year.">
          <input name="qualification" maxLength={160} defaultValue={values.qualification} placeholder="e.g. B.Com, University of Calcutta, 2021" className={input} />
        </Field>
        <Field label="About you (optional)" hint="A few lines on your work and what you are good at.">
          <textarea name="summary" maxLength={1000} rows={4} defaultValue={values.summary} className={input} />
        </Field>
        <Field label="Skills (optional)" hint="Separate with commas.">
          <input name="skills" defaultValue={values.skills} placeholder="e.g. Driving, Local routes, Customer handling" className={input} />
        </Field>
        <Field label="Languages (optional)" hint="Separate with commas.">
          <input name="languages" defaultValue={values.languages} placeholder="e.g. Bengali, Hindi, English" className={input} />
        </Field>
        <WorkHistoryEditor initial={values.workHistory} max={MAX_WORK_ENTRIES} />
      </div>

      <Field label="Link to your resume or portfolio (optional)" hint="For example a Google Drive link.">
        <input name="resumeUrl" type="url" maxLength={300} defaultValue={existing?.resumeUrl ?? ""} placeholder="https://" className={input} />
      </Field>
    </ActionForm>
  );
}
