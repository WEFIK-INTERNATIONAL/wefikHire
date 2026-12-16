import type { company } from "@/db/schema";
import { COMPANY_TYPE } from "@/lib/taxonomy";
import { input } from "./styles";
import { Field, Options } from "./ui";

/** The details of a company, shared by the set-up form and the company page. */
export function CompanyFields({ existing }: { existing?: typeof company.$inferSelect }) {
  return (
    <>
      <Field label="Company or shop name">
        <input name="name" required maxLength={120} autoComplete="organization" defaultValue={existing?.name} className={input} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What kind of employer are you?">
          <select name="type" defaultValue={existing?.type ?? "small_business"} className={input}>
            <Options labels={COMPANY_TYPE} />
          </select>
        </Field>
        <Field label="City">
          <input name="city" required maxLength={80} defaultValue={existing?.city} placeholder="e.g. Kolkata" className={input} />
        </Field>
      </div>
      <Field label="About (optional)" hint="A few lines candidates will see on your careers page and under each job.">
        <textarea name="about" maxLength={2000} rows={5} defaultValue={existing?.about ?? ""} className={input} />
      </Field>
      <Field label="Website (optional)">
        <input name="website" type="url" maxLength={300} defaultValue={existing?.website ?? ""} placeholder="https://" className={input} />
      </Field>
    </>
  );
}
