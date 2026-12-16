"use client";

/** The last resort, when even the page frame fails. It has no styles to rely on, so it brings its own. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, padding: 24, textAlign: "center" }}>
        <div>
          <h1>Something went wrong</h1>
          <p>Try again in a moment. Nothing you saved is lost.</p>
          <button type="button" onClick={reset} style={{ font: "inherit", padding: "12px 24px", cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
