"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Icon } from "./icons";

/**
 * The header links: a plain row from tablet up, and a panel behind a button on phones.
 * The links are the same elements in both, so they are written once and work without JavaScript on wide screens.
 */
export function MobileMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="main-menu"
        onClick={() => setOpen((current) => !current)}
        className="order-last grid size-11 place-items-center rounded-full hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand md:hidden"
      >
        <Icon name={open ? "close" : "menu"} />
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>
      <nav
        id="main-menu"
        aria-label="Main"
        // Choosing a link closes the panel. The new page loads in place, so nothing else would.
        onClick={(event) => (event.target as HTMLElement).closest("a") && setOpen(false)}
        className={`text-sm font-medium max-md:absolute max-md:inset-x-0 max-md:top-full max-md:flex-col max-md:gap-1 max-md:border-b max-md:border-border max-md:bg-background max-md:p-4 max-md:text-base max-md:shadow-lift md:ml-auto md:flex md:items-center ${open ? "max-md:flex" : "max-md:hidden"}`}
      >
        {children}
      </nav>
    </>
  );
}
