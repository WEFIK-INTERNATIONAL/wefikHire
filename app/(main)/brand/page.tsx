import type { Metadata } from "next";
import { buttonQuiet, card, eyebrow } from "@/components/styles";

export const metadata: Metadata = {
  title: "Brand Assets – wefikHire",
  description: "Download the wefikHire W mark in SVG and PNG formats for all backgrounds.",
};

/** Public brand asset library — no auth required. */
export default function BrandPage() {
  return (
    <div className="space-y-14">
      <div>
        <p className={eyebrow}>Brand</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">wefikHire Brand Assets</h1>
        <p className="mt-3 max-w-xl text-base text-muted">
          The W mark — four bold pillars with two deep scoops between them, standing for the two
          parties who find each other here. One letterform, three colour variants. Free to use in
          editorial, integration badges and partner placements. See usage notes below.
        </p>
      </div>

      {/* Preview row */}
      <section className="space-y-4">
        <h2 className={eyebrow}>Mark preview</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <PreviewTile bg="bg-[#f6f8f1] border border-border" label="On light">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mark.svg" alt="wefikHire mark – light" className="h-20 w-20" />
          </PreviewTile>
          <PreviewTile bg="bg-[#121f04]" label="On deep green">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mark-dark.svg" alt="wefikHire mark – dark" className="h-20 w-20" />
          </PreviewTile>
          <PreviewTile bg="bg-white border border-border" label="Monochrome">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mark-mono.svg" alt="wefikHire mark – mono" className="h-20 w-20" />
          </PreviewTile>
        </div>
      </section>

      {/* SVG downloads */}
      <section className="space-y-4">
        <h2 className={eyebrow}>SVG — vector, any size</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <DownloadCard
            label="W mark · light"
            description="Deep green — use on light or white backgrounds"
            href="/brand/mark.svg"
            filename="wefikhire-mark.svg"
            preview="/brand/mark.svg"
            previewBg="bg-[#f6f8f1]"
          />
          <DownloadCard
            label="W mark · dark"
            description="Lime — use on dark or deep green backgrounds"
            href="/brand/mark-dark.svg"
            filename="wefikhire-mark-dark.svg"
            preview="/brand/mark-dark.svg"
            previewBg="bg-[#121f04]"
          />
          <DownloadCard
            label="W mark · mono"
            description="Black — for single-colour print or embossing"
            href="/brand/mark-mono.svg"
            filename="wefikhire-mark-mono.svg"
            preview="/brand/mark-mono.svg"
            previewBg="bg-white"
          />
        </div>
      </section>

      {/* PNG downloads */}
      <section className="space-y-4">
        <h2 className={eyebrow}>PNG — raster, fixed sizes</h2>
        <div className={`${card} overflow-hidden`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-subtle text-left text-xs font-semibold uppercase tracking-wide text-muted">
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Light</th>
                <th className="px-4 py-3">Dark</th>
                <th className="px-4 py-3">Mono</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {([32, 64, 128, 256, 512] as const).map((s) => (
                <tr key={s} className="hover:bg-subtle">
                  <td className="px-4 py-3 font-mono text-muted">{s} × {s} px</td>
                  <PngCell href={`/brand/mark-${s}.png`} filename={`wefikhire-mark-${s}.png`} />
                  <PngCell href={`/brand/mark-dark-${s}.png`} filename={`wefikhire-mark-dark-${s}.png`} />
                  <PngCell href={`/brand/mark-mono-${s}.png`} filename={`wefikhire-mark-mono-${s}.png`} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Usage */}
      <section className="space-y-3">
        <h2 className={eyebrow}>Usage</h2>
        <ul className="max-w-2xl space-y-2 text-sm text-muted">
          <li>✓ Editorial coverage, blog posts, integration badges, partner placements.</li>
          <li>✓ Resize freely — SVG scales without loss. Use PNG for email or Word documents.</li>
          <li>✗ Do not alter the colours, proportions or add effects.</li>
          <li>✗ Do not place the mark on a background that reduces contrast below 3:1.</li>
          <li>✗ Do not use the mark to imply official partnership without written agreement.</li>
        </ul>
        <p className="text-sm text-muted">
          Questions?{" "}
          <a href="/contact" className="text-brand underline underline-offset-2 hover:text-brand-hover">
            Contact us
          </a>
          .
        </p>
      </section>
    </div>
  );
}

function PreviewTile({ bg, label, children }: { bg: string; label: string; children: React.ReactNode }) {
  return (
    <div className={`${bg} flex flex-col items-center justify-center gap-3 rounded-2xl p-10`}>
      {children}
      <span className="text-xs font-medium text-muted">{label}</span>
    </div>
  );
}

function DownloadCard({
  label, description, href, filename, preview, previewBg,
}: {
  label: string;
  description: string;
  href: string;
  filename: string;
  preview: string;
  previewBg: string;
}) {
  return (
    <div className={`${card} flex flex-col gap-4 p-5`}>
      <div className={`${previewBg} flex h-28 items-center justify-center rounded-xl`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={preview} alt={label} className="h-16 w-16" />
      </div>
      <div className="flex-1">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      <a href={href} download={filename} className={buttonQuiet}>
        Download SVG
      </a>
    </div>
  );
}

function PngCell({ href, filename }: { href: string; filename: string }) {
  return (
    <td className="px-4 py-3">
      <a href={href} download={filename} className="font-medium text-brand hover:text-brand-hover hover:underline">
        Download
      </a>
    </td>
  );
}
