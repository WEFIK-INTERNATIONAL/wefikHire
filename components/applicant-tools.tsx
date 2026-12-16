"use client";

/** Ticks or clears every applicant tied to the given form. The boxes are ordinary inputs, so they also work one by one. */
export function SelectAll({ form, count }: { form: string; count: number }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
      <input
        type="checkbox"
        className="size-5 accent-brand"
        onChange={(event) => {
          for (const box of document.querySelectorAll<HTMLInputElement>(`input[name="ids"][form="${form}"]`)) {
            box.checked = event.target.checked;
          }
        }}
      />
      Select all {count}
    </label>
  );
}
