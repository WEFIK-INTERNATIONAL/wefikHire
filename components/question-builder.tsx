"use client";

import { useState } from "react";
import type { ScreeningQuestion } from "@/db/schema";
import { buttonQuiet, input, inputInline } from "./styles";

/** Edits a job's screening questions and submits them as one JSON field named "questions". */
export function QuestionBuilder({ initial, max }: { initial: ScreeningQuestion[]; max: number }) {
  const [questions, setQuestions] = useState(initial);

  const update = (id: string, patch: Partial<ScreeningQuestion>) =>
    setQuestions((current) => current.map((q) => (q.id === id ? { ...q, ...patch } : q)));

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium">
        Screening questions <span className="font-normal text-muted">(optional)</span>
      </legend>
      <input type="hidden" name="questions" value={JSON.stringify(questions)} />

      {questions.map((question, index) => (
        <div key={question.id} className="space-y-2 rounded-lg border border-border p-3">
          <input
            aria-label={`Question ${index + 1}`}
            value={question.label}
            onChange={(event) => update(question.id, { label: event.target.value })}
            required
            maxLength={200}
            placeholder="e.g. Do you have a two-wheeler licence?"
            className={input}
          />
          {question.type === "choice" && (
            <textarea
              aria-label={`Answers to choose from for question ${index + 1}`}
              value={(question.options ?? []).join("\n")}
              // Kept exactly as typed while editing; blank and repeated lines are dropped when the job is saved.
              onChange={(event) => update(question.id, { options: event.target.value.split("\n") })}
              required
              rows={3}
              placeholder={"One answer on each line\nDay shift\nNight shift"}
              className={input}
            />
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <select
              aria-label={`Answer type for question ${index + 1}`}
              value={question.type}
              onChange={(event) => update(question.id, { type: event.target.value as ScreeningQuestion["type"] })}
              className={inputInline}
            >
              <option value="text">Written answer</option>
              <option value="yes_no">Yes / No</option>
              <option value="choice">Choose from a list</option>
            </select>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={question.required}
                onChange={(event) => update(question.id, { required: event.target.checked })}
                className="size-4 accent-brand"
              />
              Required
            </label>
            <button
              type="button"
              onClick={() => setQuestions((current) => current.filter((q) => q.id !== question.id))}
              className="ml-auto min-h-11 rounded-sm px-2 text-sm font-medium text-danger hover:underline focus-visible:outline-2 focus-visible:outline-brand"
            >
              Remove<span className="sr-only"> question {index + 1}</span>
            </button>
          </div>
        </div>
      ))}

      {questions.length < max && (
        <button
          type="button"
          onClick={() =>
            setQuestions((current) => [
              ...current,
              { id: crypto.randomUUID().slice(0, 8), label: "", type: "text", required: true },
            ])
          }
          className={buttonQuiet}
        >
          Add a question
        </button>
      )}
    </fieldset>
  );
}
