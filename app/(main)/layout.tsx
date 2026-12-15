// Every page except the home page sits in this centred column.
// The home page lives outside the group so its sections can span the full width.
export default function MainLayout({ children }: LayoutProps<"/">) {
  return <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">{children}</div>;
}
