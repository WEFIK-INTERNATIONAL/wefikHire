// Shared class strings. Plain strings so both server and client components can use them.
// Controls are at least 44px tall and use 16px text so phones do not zoom on focus.

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export const input = `block w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base text-foreground placeholder:text-muted/70 ${focus}`;

export const button = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-base font-semibold text-brand-fg transition-opacity hover:opacity-90 disabled:opacity-60 ${focus}`;

export const buttonQuiet = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-base font-medium transition-colors hover:border-foreground/40 ${focus}`;

export const link = `rounded-sm font-medium text-brand underline-offset-4 hover:underline ${focus}`;

export const card = "rounded-xl border border-border bg-card";
