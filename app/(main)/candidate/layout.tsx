import { SectionNav } from "@/components/section-nav";

const items = [
  { href: "/candidate", label: "Applications" },
  { href: "/candidate/for-you", label: "Jobs for you" },
  { href: "/candidate/profiles", label: "Profiles" },
  { href: "/candidate/saved", label: "Saved jobs" },
  { href: "/candidate/alerts", label: "Job alerts" },
];

export default function CandidateLayout({ children }: LayoutProps<"/candidate">) {
  return (
    <>
      <SectionNav label="My job search" items={items} />
      {children}
    </>
  );
}
