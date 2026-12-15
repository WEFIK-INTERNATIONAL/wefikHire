// The Suspense boundary for every page: per-request work (session, URL filters, fresh data)
// streams in behind this while the cached shell is already on screen.
export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-4 motion-reduce:animate-none">
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-2/3 rounded-lg bg-foreground/8" />
      <div className="h-4 w-1/2 rounded bg-foreground/8" />
      <div className="h-40 rounded-xl bg-foreground/8" />
    </div>
  );
}
