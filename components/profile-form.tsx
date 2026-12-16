import type { candidateProfile } from "@/db/schema";
import { saveProfile } from "@/lib/candidate-actions";
import { EDUCATION } from "@/lib/taxonomy";
import { ActionForm } from "./action-form";
import { input, link } from "./styles";
import { Field, Options } from "./ui";

/** Create or edit one professional profile. `next` returns the person to the job they were applying to. */
export function ProfileForm({
  existing,
  next,
}: {
  existing?: typeof candidateProfile.$inferSelect;
  next?: string;
}) {
  return (
    <ActionForm action={saveProfile.bind(null, existing?.id ?? null)} submitLabel={existing ? "Save changes" : "Save profile"}>
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Profile title" hint="The kind of work this profile is for. You can make a different profile for other work.">
        <input name="title" required maxLength={80} defaultValue={existing?.title} placeholder="e.g. Delivery Partner" className={input} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mobile number" hint="Shared only with employers you apply to.">
          <input name="phone" type="tel" required autoComplete="tel" inputMode="tel" defaultValue={existing?.phone} placeholder="98765 43210" className={input} />
        </Field>
        <Field label="City">
          <input name="city" required maxLength={80} autoComplete="address-level2" defaultValue={existing?.city} placeholder="e.g. Kolkata" className={input} />
        </Field>
        <Field label="Experience (years)" hint="Use 0 if you are a fresher.">
          <input name="experienceYears" type="number" min={0} max={60} step={1} required defaultValue={existing?.experienceYears ?? 0} className={input} />
        </Field>
        <Field label="Education">
          <select name="education" defaultValue={existing?.education ?? "none"} className={input}>
            <option value="none">Prefer not to say</option>
            <Options labels={Object.fromEntries(Object.entries(EDUCATION).filter(([value]) => value !== "none"))} />
          </select>
        </Field>
      </div>
      <Field label="About you (optional)" hint="A few lines on your work and what you are good at.">
        <textarea name="summary" maxLength={1000} rows={4} defaultValue={existing?.summary ?? ""} className={input} />
      </Field>
      <Field label="Skills (optional)" hint="Separate with commas.">
        <input name="skills" defaultValue={existing?.skills.join(", ")} placeholder="e.g. Driving, Local routes, Customer handling" className={input} />
      </Field>
      <Field label="Languages (optional)" hint="Separate with commas.">
        <input name="languages" defaultValue={existing?.languages.join(", ")} placeholder="e.g. Bengali, Hindi, English" className={input} />
      </Field>
      <fieldset className="space-y-4 rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-medium">Resume (optional)</legend>
        <p className="text-sm text-muted">Many jobs do not need one. Upload a PDF, or paste a link to it.</p>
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
        <Field label={existing?.resumeFileId ? "Replace it with another PDF" : "Upload a PDF"} hint="Up to 2 MB.">
          <input
            name="resume"
            type="file"
            accept="application/pdf"
            className={`${input} file:mr-3 file:rounded-full file:border-0 file:bg-subtle file:px-3 file:py-1.5 file:text-sm file:font-medium`}
          />
        </Field>
        <Field label="Or a link to your resume" hint="For example a Google Drive link.">
          <input name="resumeUrl" type="url" maxLength={300} defaultValue={existing?.resumeUrl ?? ""} placeholder="https://" className={input} />
        </Field>
      </fieldset>
    </ActionForm>
  );
}
