// The Suspense boundary for every page: per-request work (session, URL filters, fresh data)
// streams in behind this while the cached shell is already on screen.
export default function Loading() {
  return (
    <div role="status" className="animate-pulse motion-reduce:animate-none">
      <span className="sr-only">Loading…</span>
      <div className="h-10 w-64 max-w-full rounded-xl bg-subtle" />
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="flex gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="size-11 shrink-0 rounded-xl bg-subtle" />
            <div className="flex-1 space-y-3">
              <div className="h-5 w-3/4 rounded bg-subtle" />
              <div className="h-4 w-1/2 rounded bg-subtle" />
              <div className="h-4 w-2/3 rounded bg-subtle" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
