import { Suspense } from "react";
import { SectionNav } from "@/components/section-nav";
import { getWorkspace } from "@/lib/session";

const items = [
  { href: "/employer", label: "Jobs" },
  { href: "/employer/interviews", label: "Interviews" },
  { href: "/employer/insights", label: "Insights" },
  { href: "/employer/team", label: "Team" },
  { href: "/employer/company", label: "Company" },
];

export default function EmployerLayout({ children }: LayoutProps<"/employer">) {
  return (
    <>
      {/* The space is held while the session is read, so the page below does not jump. */}
      <Suspense fallback={<div className="-mt-4 mb-8 h-[45px] border-b border-border sm:-mt-6" />}>
        <Tabs />
      </Suspense>
      {children}
    </>
  );
}

/** Someone who has not set up a company yet sees only the set-up form, without tabs that lead nowhere. */
async function Tabs() {
  return (await getWorkspace()) ? <SectionNav label="Hiring" items={items} /> : null;
}
