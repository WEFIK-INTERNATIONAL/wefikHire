// Shared class strings. Plain strings so both server and client components can use them.
// Controls are at least 44px tall and use 16px text so phones do not zoom on focus.
// Shapes follow DESIGN.md: pills for buttons and chips, 12px for inputs, 16px for cards.

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const motion = "transition duration-200 ease-soft";

export const input = `block w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-base text-foreground placeholder:text-muted/70 hover:border-foreground/25 focus-visible:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/15 ${motion}`;

/** The same control at its natural width, for a select or short field that sits beside a button. */
export const inputInline = input.replace("w-full", "w-auto max-w-full");

export const button = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-6 text-base font-semibold text-brand-fg shadow-sm hover:bg-brand-hover active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 ${motion} ${focus}`;

export const buttonQuiet = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-5 text-base font-medium text-foreground hover:border-foreground/30 hover:bg-subtle active:scale-[0.98] ${motion} ${focus}`;

export const link = `rounded-sm font-medium text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand ${motion} ${focus}`;

export const card = "rounded-2xl border border-border bg-card shadow-card";

/** Add to a card that is itself a link target: it lifts slightly on hover and focus. */
export const cardHover = `hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lift focus-within:border-brand/60 ${motion}`;

/** A quiet action that undoes or removes something. */
export const buttonDanger = `inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-danger hover:bg-danger/10 ${motion} ${focus}`;

/** Small uppercase label above a heading. */
export const eyebrow = "text-xs font-semibold uppercase tracking-[0.14em] text-brand";
