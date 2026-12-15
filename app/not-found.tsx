import Link from "next/link";
import { button, buttonQuiet } from "@/components/styles";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center sm:py-28">
      <p className="font-display text-6xl font-semibold tracking-tight text-brand">404</p>
      <h1 className="mt-4 text-3xl font-semibold">We could not find that page</h1>
      <p className="mt-3 text-muted">The job may have been removed, or the address may be wrong.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/jobs" className={button}>
          Find jobs
        </Link>
        <Link href="/" className={buttonQuiet}>
          Go to the home page
        </Link>
      </div>
    </div>
  );
}
