import { Suspense } from "react";
import { SectionNav } from "@/components/section-nav";
import { isAdmin } from "@/lib/session";

const items = [
  { href: "/admin", label: "To do" },
  { href: "/admin/companies", label: "Companies" },
  { href: "/admin/people", label: "People" },
  { href: "/admin/activity", label: "Staff activity" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <Suspense fallback={null}>
        <Tabs />
      </Suspense>
      {children}
    </>
  );
}

/** Each page checks for itself. Hiding the tabs only keeps "not found" looking like "not found" to everyone else. */
async function Tabs() {
  return (await isAdmin()) ? <SectionNav label="Admin" items={items} /> : null;
}
