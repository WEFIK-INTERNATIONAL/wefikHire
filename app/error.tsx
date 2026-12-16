"use client";

import Link from "next/link";
import { button, buttonQuiet } from "@/components/styles";

/** Shown in place of a page that failed. The header and footer stay, so nobody is stuck. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center sm:py-28">
      <h1 className="text-3xl font-semibold sm:text-4xl">Something went wrong</h1>
      <p className="mt-3 text-muted">It is not your fault, and nothing you saved is lost. Try again in a moment.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className={button}>
          Try again
        </button>
        <Link href="/" className={buttonQuiet}>
          Go to the home page
        </Link>
      </div>
      {error.digest && <p className="mt-8 text-sm text-muted">If you contact us, mention code {error.digest}.</p>}
    </div>
  );
}
