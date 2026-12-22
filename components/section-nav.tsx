"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

type Item = { href: string; label: string };

function Links({ items, pathname }: { items: Item[]; pathname?: string }) {
  // The longest matching address wins, so "/employer/team" does not also light up "/employer".
  const current = items
    .filter(({ href }) => pathname === href || pathname?.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <ul className="-ml-3 flex gap-1">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={item === current ? "page" : undefined}
            className="inline-flex min-h-11 items-center whitespace-nowrap border-b-2 border-transparent px-3 font-medium text-muted transition duration-200 ease-soft hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand aria-[current=page]:border-brand aria-[current=page]:text-brand"
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Current({ items }: { items: Item[] }) {
  const pathname = usePathname();
  const row = useRef<HTMLDivElement>(null);
  // On phones the row is wider than the screen: bring the current tab into view.
  useEffect(() => {
    const tab = row.current?.querySelector<HTMLElement>("[aria-current=page]");
    const scroller = row.current?.parentElement;
    if (tab && scroller) {
      scroller.scrollLeft += tab.getBoundingClientRect().left - (scroller.clientWidth - tab.offsetWidth) / 2;
    }
  }, [pathname]);
  return (
    <div ref={row}>
      <Links items={items} pathname={pathname} />
    </div>
  );
}

/** The row of tabs at the top of the employer, candidate and admin areas. Scrolls sideways on phones. */
export function SectionNav({ label, items }: { label: string; items: Item[] }) {
  return (
    <nav aria-label={label} className="-mx-4 -mt-4 mb-8 overflow-x-auto border-b border-border px-4 [scrollbar-width:none] sm:mx-0 sm:-mt-6 sm:px-0">
      {/* The address is not known while a page shell is prerendered, so the plain links stand in. */}
      <Suspense fallback={<Links items={items} />}>
        <Current items={items} />
      </Suspense>
    </nav>
  );
}
