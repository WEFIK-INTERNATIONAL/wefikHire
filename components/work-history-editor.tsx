"use client";

import { useState } from "react";
import type { WorkEntry } from "@/db/schema";
import { buttonQuiet, input } from "./styles";
import { Field } from "./ui";

const blank: WorkEntry = { role: "", company: "", start: "", end: "", details: "" };

/** Edits a list of past jobs and submits them as one JSON field named "workHistory". */
export function WorkHistoryEditor({ initial, max }: { initial: WorkEntry[]; max: number }) {
  const [entries, setEntries] = useState(() => initial.map((entry) => ({ ...entry, key: crypto.randomUUID() })));

  const update = (key: string, patch: Partial<WorkEntry>) =>
    setEntries((current) => current.map((entry) => (entry.key === key ? { ...entry, ...patch } : entry)));

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium">
        Work history <span className="font-normal text-muted">(optional)</span>
      </legend>
      {/* Only the entry's own fields are sent; the key is for React. */}
      <input type="hidden" name="workHistory" value={JSON.stringify(entries, Object.keys(blank))} />

      {entries.map((entry, index) => (
        <div key={entry.key} className="space-y-3 rounded-xl border border-border p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Job title">
              <input value={entry.role} onChange={(event) => update(entry.key, { role: event.target.value })} required maxLength={100} className={input} />
            </Field>
            <Field label="Company">
              <input value={entry.company} onChange={(event) => update(entry.key, { company: event.target.value })} maxLength={100} className={input} />
            </Field>
            <Field label="From">
              <input value={entry.start} onChange={(event) => update(entry.key, { start: event.target.value })} maxLength={20} placeholder="e.g. Jan 2022" className={input} />
            </Field>
            <Field label="To">
              <input value={entry.end} onChange={(event) => update(entry.key, { end: event.target.value })} maxLength={20} placeholder="e.g. Present" className={input} />
            </Field>
          </div>
          <Field label="What you did">
            <textarea value={entry.details} onChange={(event) => update(entry.key, { details: event.target.value })} maxLength={500} rows={2} className={input} />
          </Field>
          <button
            type="button"
            onClick={() => setEntries((current) => current.filter((item) => item.key !== entry.key))}
            className="min-h-11 rounded-sm text-sm font-medium text-danger hover:underline focus-visible:outline-2 focus-visible:outline-brand"
          >
            Remove<span className="sr-only"> job {index + 1}</span>
          </button>
        </div>
      ))}

      {entries.length < max && (
        <button
          type="button"
          onClick={() => setEntries((current) => [...current, { ...blank, key: crypto.randomUUID() }])}
          className={buttonQuiet}
        >
          Add a job
        </button>
      )}
    </fieldset>
  );
}
