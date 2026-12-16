// Draws every logo file from lib/brand.ts. Run with `pnpm brand:build` after changing the logo.
import { mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { BACKDROP, type Kind, type Variant, ZIP_FILE, drawLogo, logoFiles, logoSvg } from "../../lib/brand";
import { makeEps, makeIco, makePdf, makeZip } from "./formats";

// Next.js already brings this image library, so the project does not list it a second time.
const sharp = createRequire(realpathSync("node_modules/next/package.json"))("sharp");

const OUT = "public/brand";
const README = `wefikHire logos

Use these when you write about wefikHire, link to it, or show that you hire through it. No permission or payment
is needed. Please do not redraw, recolour or stretch them, or use them in a way that suggests wefikHire made or
approved something it did not.

SVG   websites and design tools, sharp at any size
PNG   documents and slides, see-through background
JPG   where a see-through background is not accepted
WebP  small files for websites
PDF   printers
EPS   sign makers and older print software

The logo was drawn for wefikHire and contains no artwork from anyone else. The letters are outlines of the Host
Grotesk typeface, used under the SIL Open Font License 1.1.
`;

/** A picture of the logo, drawn at the final size so edges stay crisp. */
function picture(kind: Kind, variant: Variant, width: number) {
  const art = drawLogo(kind, variant);
  return sharp(Buffer.from(logoSvg(kind, variant)), { density: (72 * width) / (art.width * 4) }).resize({ width });
}

/** A square icon that fills to the edge, for places that round the corners themselves. `size` is the symbol's share. */
async function squareIcon(pixels: number, share: number) {
  const inner = Math.round(pixels * share);
  const symbol = await picture("symbol", "reversed", inner).png().toBuffer();
  return sharp({ create: { width: pixels, height: pixels, channels: 3, background: BACKDROP.reversed } })
    .composite([{ input: symbol, gravity: "centre" }])
    .png()
    .toBuffer() as Promise<Buffer>;
}

async function main() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  const made: { name: string; bytes: Buffer }[] = [];
  for (const { name, kind, variant, format, width } of logoFiles()) {
    const art = drawLogo(kind, variant);
    const bytes: Buffer =
      format === "svg"
        ? Buffer.from(logoSvg(kind, variant))
        : format === "pdf"
          ? makePdf(art.shapes, art.width, art.height)
          : format === "eps"
            ? makeEps(art.shapes, art.width, art.height)
            : format === "jpg"
              ? await picture(kind, variant, width!).flatten({ background: kind === "app-icon" ? "#ffffff" : BACKDROP[variant] }).jpeg({ quality: 92 }).toBuffer()
              : format === "webp"
                ? await picture(kind, variant, width!).webp({ lossless: true }).toBuffer()
                : await picture(kind, variant, width!).png({ compressionLevel: 9 }).toBuffer();
    writeFileSync(`${OUT}/${name}`, bytes);
    made.push({ name: `${format}/${name}`, bytes });
  }
  writeFileSync(`${OUT}/${ZIP_FILE}`, makeZip([{ name: "README.txt", bytes: Buffer.from(README) }, ...made]));

  // The site's own icons. Next.js links the ones in app/ by itself; the manifest lists the ones in public/icons.
  mkdirSync("public/icons", { recursive: true });
  writeFileSync("app/icon.svg", logoSvg("app-icon", "reversed"));
  writeFileSync("app/apple-icon.png", await squareIcon(180, 0.66));
  writeFileSync("public/icons/icon-192.png", await picture("app-icon", "reversed", 192).png().toBuffer());
  writeFileSync("public/icons/icon-512.png", await picture("app-icon", "reversed", 512).png().toBuffer());
  writeFileSync("public/icons/maskable-512.png", await squareIcon(512, 0.52));
  const small = await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await picture("app-icon", "reversed", size).png().toBuffer() })));
  writeFileSync("app/favicon.ico", makeIco(small));

  console.log(`${made.length} logo files, ${ZIP_FILE} and the site icons are ready.`);
}

void main();
