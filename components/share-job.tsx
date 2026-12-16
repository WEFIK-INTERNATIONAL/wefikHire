"use client";

import { useState } from "react";
import { Icon } from "./icons";
import { buttonQuiet } from "./styles";

/** Pass a job on: WhatsApp, which most people here use, or a copied link for everything else. */
export function ShareJob({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${buttonQuiet} px-3 text-sm`}
      >
        <Icon name="share" className="size-4" />
        WhatsApp
      </a>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(url).then(
            () => setCopied(true),
            () => window.prompt("Copy this link", url), // the browser refused the clipboard
          );
        }}
        className={`${buttonQuiet} px-3 text-sm`}
      >
        <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
      </button>
    </div>
  );
}
