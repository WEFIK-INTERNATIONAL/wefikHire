import type { Metadata } from "next";
import Image from "next/image";
import { bullets } from "@/components/article";
import { Icon } from "@/components/icons";
import { button, buttonQuiet, card } from "@/components/styles";
import { BACKDROP, COLORS, LOGOS, ZIP_FILE, drawLogo, logoFiles } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Asset library: logos and colours",
  description: "Download the wefikHire logo as SVG, PNG, JPG, WebP, PDF or EPS, with the brand colours and how to use them.",
  alternates: { canonical: "/asset-library" },
};

const files = logoFiles();

const formats = [
  ["SVG", "Websites and design tools. Sharp at any size."],
  ["PNG", "Documents, slides and social posts. See-through background."],
  ["JPG", "Where a see-through background is not accepted."],
  ["WebP", "Small files for websites."],
  ["PDF", "Printers."],
  ["EPS", "Sign makers and older print software."],
];

const palette = [
  { name: "Deep green", hex: COLORS.deep, use: "The symbol, dark backgrounds" },
  { name: "Olive", hex: COLORS.olive, use: "“Hire” in the name, buttons" },
  { name: "Leaf", hex: COLORS.leaf, use: "The dot, on light backgrounds" },
  { name: "Lime", hex: COLORS.lime, use: "The dot and “Hire”, on dark" },
  { name: "Pale", hex: COLORS.pale, use: "The symbol, on dark" },
];

// Every file is made ahead of time by `pnpm brand:build`, so this page is static and nothing runs on a download.
export default function AssetLibraryPage() {
  return (
    <>
      <header className="max-w-3xl">
        <h1 className="text-3xl font-semibold sm:text-5xl">Asset library</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted">
          The wefikHire logo in every version and format. Free to download and use when you write about us, link to us
          or show that you hire here.
        </p>
        <p className="mt-6">
          <a href={`/brand/${ZIP_FILE}`} download className={button}>
            <Icon name="download" className="size-5" />
            Download everything (ZIP)
          </a>
        </p>
      </header>

      <section className={`${card} mt-10 grid gap-8 p-6 sm:p-8 md:grid-cols-[14rem_1fr] md:items-center`}>
        <Image src="/brand/wefikhire-app-icon-reversed.svg" alt="The wefikHire symbol" width={224} height={224} unoptimized className="mx-auto w-40 md:w-full" />
        <div>
          <h2 className="text-2xl font-semibold">It says “Hi”</h2>
          <p className="mt-3 max-w-[60ch] leading-relaxed">
            The symbol is an H whose second half is an i. Together they read “Hi”, the start of “Hire” and of every good
            job. The i is also a person, and the arm rising towards them is a welcome.
          </p>
        </div>
      </section>

      {LOGOS.map((logo) => (
        <section key={logo.kind} aria-labelledby={logo.kind} className="mt-14">
          <h2 id={logo.kind} className="text-2xl font-semibold">
            {logo.title}
          </h2>
          <p className="mt-1 text-muted">{logo.use}</p>
          <ul className="mt-5 grid gap-5 md:grid-cols-2">
            {logo.variants.map((variant) => {
              const { width, height } = drawLogo(logo.kind, variant.key);
              // A tile is shown on the opposite shade, so its own edge can be seen.
              const behind = logo.kind === "app-icon" ? (variant.key === "color" ? COLORS.pale : COLORS.white) : BACKDROP[variant.key];
              return (
                <li key={variant.key} className={`${card} overflow-hidden`}>
                  <div className="grid h-52 place-items-center border-b border-border p-6" style={{ background: behind }}>
                    <Image
                      src={`/brand/wefikhire-${logo.kind}-${variant.key}.svg`}
                      alt={`${logo.title}, ${variant.label.toLowerCase()}`}
                      width={Math.round(width * 4)}
                      height={height * 4}
                      unoptimized
                      className="max-h-40 w-auto max-w-full object-contain"
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="font-sans text-base font-semibold tracking-normal">{variant.label}</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {files
                        .filter((file) => file.kind === logo.kind && file.variant === variant.key)
                        .map((file) => (
                          <li key={file.name}>
                            <a
                              href={`/brand/${file.name}`}
                              download
                              aria-label={`Download ${logo.title}, ${variant.label.toLowerCase()}, as ${file.label}`}
                              className={`${buttonQuiet} px-4 text-sm`}
                            >
                              {file.label}
                            </a>
                          </li>
                        ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section className="mt-14">
        <h2 className="text-2xl font-semibold">Colours</h2>
        <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {palette.map((colour) => (
            <li key={colour.name} className={`${card} overflow-hidden`}>
              <div className="h-20 border-b border-border" style={{ background: colour.hex }} />
              <div className="p-4">
                <p className="font-semibold">{colour.name}</p>
                {/* One tap selects the whole code, ready to copy. */}
                <p className="select-all font-mono text-sm">{colour.hex}</p>
                <p className="mt-1 text-sm text-muted">{colour.use}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-14 grid gap-10 md:grid-cols-2">
        <section>
          <h2 className="text-2xl font-semibold">Which format?</h2>
          <dl className="mt-4 space-y-3">
            {formats.map(([name, use]) => (
              <div key={name} className="flex gap-4">
                <dt className="w-14 shrink-0 font-semibold">{name}</dt>
                <dd className="text-muted">{use}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Using the logo well</h2>
          <ul className={`${bullets} mt-4`}>
            <li>Leave some empty space around it. The files already include enough.</li>
            <li>Use the version made for your background, light or dark.</li>
            <li>Keep the main logo at least 100 pixels wide, or 25 mm in print. Below that, use the symbol.</li>
            <li>Do not stretch, tilt, recolour or redraw it.</li>
            <li>Do not use it to suggest that wefikHire made or approved something it did not.</li>
          </ul>
        </section>
      </div>

      <p className="mt-12 max-w-3xl border-t border-border pt-6 text-sm text-muted">
        Drawn for wefikHire, with no artwork from anyone else. No permission or payment is needed for the uses above. The
        letters are outlines of the Host Grotesk typeface, used under the SIL Open Font License.
      </p>
    </>
  );
}
