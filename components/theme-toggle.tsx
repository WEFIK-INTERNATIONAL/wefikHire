"use client";

import { THEME_KEY } from "@/lib/format";
import { Icon } from "./icons";

/**
 * Switches between the light (default) and dark themes and remembers the choice.
 * The inline script in app/layout.tsx reads the same key to apply it before first paint.
 * Both icons are always rendered and CSS shows the right one, so the server and the
 * browser produce the same HTML whatever theme was saved.
 */
export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private browsing can block storage; the theme still changes for this visit.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between light and dark theme"
      className="inline-flex size-11 items-center justify-center rounded-full text-muted transition duration-200 ease-soft hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand"
    >
      <Icon name="moon" className="size-5 [[data-theme=dark]_&]:hidden" />
      <Icon name="sun" className="hidden size-5 [[data-theme=dark]_&]:block" />
    </button>
  );
}
