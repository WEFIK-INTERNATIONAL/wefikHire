import type { ReactNode } from "react";

/** A reading page: help, about, privacy, terms. Keeps lines short and spacing even. */
export function Article({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-semibold sm:text-5xl">{title}</h1>
      {intro && <p className="mt-4 text-lg leading-relaxed text-muted">{intro}</p>}
      <div className="mt-10 space-y-10 leading-relaxed">{children}</div>
    </article>
  );
}

export function Part({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export const bullets = "list-disc space-y-2 pl-5 marker:text-brand";

/** Shown until a lawyer has checked the privacy notice and the terms. Remove it from both pages then. */
export function LegalDraft() {
  return (
    <p role="note" className="mb-8 rounded-xl bg-warn-soft px-4 py-3 text-sm font-medium text-warn">
      This page describes how the site works today. It has not been reviewed by a lawyer yet and may change before launch.
    </p>
  );
}
