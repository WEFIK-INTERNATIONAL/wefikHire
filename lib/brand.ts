// The logo, once. The header, the site icons, the downloads and the asset library are all drawn from here.
// After changing anything in this file run `pnpm brand:build`; a test fails until you do.

type Role = "body" | "dot" | "name" | "hire" | "tile";
type Part = { d: string; role: Role };

/** How far a curve's handles reach to draw a quarter circle. */
const K = 0.5523;
const n = (value: number) => String(Number(value.toFixed(2)));

/** A rectangle with round corners. With r at half the width it is a pill; at half of both, a circle. */
function rounded(x: number, y: number, w: number, h: number, r: number) {
  const [k, right, bottom] = [r * (1 - K), x + w, y + h];
  const c = (...values: number[]) => `C ${values.map(n).join(" ")}`;
  return [
    `M ${n(x + r)} ${n(y)} L ${n(right - r)} ${n(y)}`,
    c(right - k, y, right, y + k, right, y + r),
    `L ${n(right)} ${n(bottom - r)}`,
    c(right, bottom - k, right - k, bottom, right - r, bottom),
    `L ${n(x + r)} ${n(bottom)}`,
    c(x + k, bottom, x, bottom - k, x, bottom - r),
    `L ${n(x)} ${n(y + r)}`,
    c(x, y + k, x + k, y, x + r, y),
    "Z",
  ].join(" ");
}

/**
 * The symbol, on a 64 by 64 grid: an H whose second half is an "i". It says "Hi", the start of "Hire", and the
 * "i" is a person being greeted. The arm rises towards them and runs into their shoulder without a corner.
 */
export const SYMBOL: Part[] = [
  { role: "body", d: rounded(6, 9, 13, 50, 6.5) },
  { role: "body", d: "M 12.5 32.55 L 49.92 23.19 L 51.5 35.17 L 12.5 44.92 Z" },
  { role: "body", d: rounded(45, 23, 13, 36, 6.5) },
  { role: "dot", d: rounded(44.5, 5, 14, 14, 7) },
];

/**
 * The name, as outlines of Host Grotesk Bold (SIL Open Font License), so no font is needed to show it.
 * The baseline and capital height line up with the symbol's left stem (59 and 9).
 */
const LETTERS = [
  "M 10.42 59 L 0 23.57 L 9.17 23.57 L 16.39 53.48 L 14.12 53.42 L 22.42 23.57 L 32.73 23.57 L 41.08 53.42 L 38.75 53.48 L 45.97 23.57 L 55.21 23.57 L 44.78 59 L 35.18 59 L 26.29 28.19 L 28.86 28.19 L 20.02 59 Z",
  "M 74.09 59.86 C 70.47 59.86 67.27 59.08 64.5 57.54 C 61.72 55.99 59.55 53.84 58 51.1 C 56.44 48.35 55.66 45.18 55.66 41.58 C 55.66 37.9 56.43 34.64 57.96 31.8 C 59.5 28.95 61.65 26.73 64.44 25.12 C 67.22 23.52 70.45 22.72 74.11 22.72 C 77.62 22.72 80.71 23.48 83.38 25.01 C 86.06 26.53 88.14 28.61 89.63 31.23 C 91.12 33.84 91.86 36.81 91.86 40.11 C 91.86 40.59 91.86 41.12 91.86 41.7 C 91.86 42.29 91.82 42.9 91.74 43.52 L 62.33 43.52 L 62.33 37.77 L 82.48 37.77 C 82.33 35.47 81.48 33.65 79.93 32.29 C 78.37 30.93 76.44 30.25 74.14 30.25 C 72.45 30.25 70.88 30.62 69.46 31.37 C 68.03 32.12 66.9 33.24 66.06 34.75 C 65.23 36.26 64.81 38.17 64.81 40.47 L 64.81 42.52 C 64.81 44.52 65.21 46.26 66.01 47.73 C 66.81 49.2 67.91 50.32 69.3 51.1 C 70.69 51.87 72.26 52.27 74.03 52.27 C 75.84 52.27 77.36 51.86 78.6 51.05 C 79.83 50.24 80.78 49.17 81.42 47.84 L 90.86 47.84 C 90.21 50.1 89.1 52.14 87.54 53.96 C 85.98 55.78 84.05 57.21 81.77 58.28 C 79.5 59.33 76.93 59.86 74.09 59.86 Z",
  "M 98.72 59 L 98.72 19.02 C 98.72 15.71 99.1 13.25 99.86 11.61 C 100.62 9.97 101.87 8.89 103.6 8.36 C 105.33 7.84 107.62 7.58 110.48 7.58 L 114.84 7.58 L 114.84 15.47 L 112.3 15.47 C 110.57 15.47 109.42 15.74 108.86 16.28 C 108.29 16.81 108 17.91 108 19.57 L 108 59 Z M 93.85 31.35 L 93.85 23.57 L 114.84 23.57 L 114.84 31.35 Z",
  "M 120.47 59 L 120.47 23.57 L 129.76 23.57 L 129.76 59 Z M 120.68 17.7 L 120.68 8.69 L 129.66 8.69 L 129.66 17.7 Z",
  "M 144.76 48.9 L 140.49 43.25 L 158.12 23.57 L 169.01 23.57 Z M 136.03 59 L 136.03 7.58 L 145.31 7.58 L 145.31 59 Z M 160.08 59 L 146.46 41.34 L 152.07 35.76 L 171.47 59 Z",
  "M 206.75 59 L 206.75 9 L 216.03 9 L 216.03 59 Z M 175.16 59 L 175.16 9 L 184.45 9 L 184.45 59 Z M 183.18 37.24 L 183.18 29.72 L 208.35 29.72 L 208.35 37.24 Z",
  "M 223.12 59 L 223.12 23.57 L 232.4 23.57 L 232.4 59 Z M 223.32 17.7 L 223.32 8.69 L 232.31 8.69 L 232.31 17.7 Z",
  "M 238.71 59 L 238.71 23.57 L 248 23.57 L 248 28.97 C 248.93 27.19 250.1 25.8 251.52 24.77 C 252.94 23.75 254.57 23.23 256.41 23.23 L 260.97 23.23 L 260.97 31.51 L 255.49 31.51 C 253.77 31.51 252.36 31.96 251.25 32.85 C 250.14 33.75 249.32 35.1 248.79 36.9 C 248.26 38.71 248 40.95 248 43.62 L 248 59 Z",
  "M 280.01 59.86 C 276.39 59.86 273.19 59.08 270.41 57.54 C 267.64 55.99 265.47 53.84 263.92 51.1 C 262.36 48.35 261.58 45.18 261.58 41.58 C 261.58 37.9 262.35 34.64 263.88 31.8 C 265.41 28.95 267.57 26.73 270.35 25.12 C 273.13 23.52 276.36 22.72 280.03 22.72 C 283.53 22.72 286.63 23.48 289.3 25.01 C 291.98 26.53 294.06 28.61 295.54 31.23 C 297.04 33.84 297.78 36.81 297.78 40.11 C 297.78 40.59 297.78 41.12 297.78 41.7 C 297.78 42.29 297.74 42.9 297.65 43.52 L 268.25 43.52 L 268.25 37.77 L 288.39 37.77 C 288.25 35.47 287.4 33.65 285.84 32.29 C 284.28 30.93 282.36 30.25 280.06 30.25 C 278.37 30.25 276.8 30.62 275.37 31.37 C 273.95 32.12 272.81 33.24 271.97 34.75 C 271.14 36.26 270.72 38.17 270.72 40.47 L 270.72 42.52 C 270.72 44.52 271.12 46.26 271.93 47.73 C 272.73 49.2 273.82 50.32 275.21 51.1 C 276.61 51.87 278.18 52.27 279.94 52.27 C 281.75 52.27 283.28 51.86 284.51 51.05 C 285.75 50.24 286.69 49.17 287.33 47.84 L 296.78 47.84 C 296.13 50.1 295.02 52.14 293.45 53.96 C 291.89 55.78 289.97 57.21 287.69 58.28 C 285.41 59.33 282.85 59.86 280.01 59.86 Z",
];
export const NAME: Part[] = LETTERS.map((d, index) => ({ d, role: index < 5 ? "name" : "hire" }));
export const NAME_WIDTH = 297.78;

export const COLORS = {
  deep: "#121f04",
  olive: "#3f5c10",
  leaf: "#65a30d",
  lime: "#a3e635",
  pale: "#eef4de",
  ink: "#1c1c1c",
  black: "#000000",
  white: "#ffffff",
} as const;

const PAINT = {
  color: { body: COLORS.deep, dot: COLORS.leaf, name: COLORS.ink, hire: COLORS.olive, tile: COLORS.white },
  reversed: { body: COLORS.pale, dot: COLORS.lime, name: COLORS.pale, hire: COLORS.lime, tile: COLORS.deep },
  black: { body: COLORS.black, dot: COLORS.black, name: COLORS.black, hire: COLORS.black, tile: COLORS.white },
  white: { body: COLORS.white, dot: COLORS.white, name: COLORS.white, hire: COLORS.white, tile: COLORS.black },
} satisfies Record<string, Record<Role, string>>;

export type Variant = keyof typeof PAINT;
export type Kind = "horizontal" | "stacked" | "symbol" | "wordmark" | "app-icon";

/** What sits behind each version, in previews and in JPG files, which cannot be see-through. */
export const BACKDROP: Record<Variant, string> = {
  color: COLORS.white,
  reversed: COLORS.deep,
  black: COLORS.white,
  white: COLORS.black,
};

const everyVariant: { key: Variant; label: string }[] = [
  { key: "color", label: "Full colour" },
  { key: "reversed", label: "For dark backgrounds" },
  { key: "black", label: "Black" },
  { key: "white", label: "White" },
];

export const LOGOS: { kind: Kind; title: string; use: string; variants: typeof everyVariant }[] = [
  { kind: "horizontal", title: "Main logo", use: "The first choice: websites, documents, email and signs.", variants: everyVariant },
  { kind: "stacked", title: "Stacked logo", use: "For narrow or square spaces, such as posters and social posts.", variants: everyVariant },
  { kind: "symbol", title: "Symbol", use: "Where the name is already nearby, or space is very small.", variants: everyVariant },
  { kind: "wordmark", title: "Name only", use: "Where the symbol is already nearby.", variants: everyVariant },
  {
    kind: "app-icon",
    title: "App icon",
    use: "Profile pictures and app stores.",
    variants: [
      { key: "reversed", label: "Dark tile" },
      { key: "color", label: "White tile" },
    ],
  },
];

/** Empty space kept around every logo, so it is never crowded even when placed edge to edge. */
const MARGIN = 8;

const move = (parts: Part[], dx: number, dy: number, scale = 1): Part[] =>
  parts.map(({ d, role }) => {
    let index = 0;
    return { role, d: d.replace(/-?[\d.]+/g, (value) => n(Number(value) * scale + (index++ % 2 ? dy : dx))) };
  });

/** One logo without its colours: width, height and parts, back to front. The header paints these with the theme. */
export function logoParts(kind: Kind): [number, number, Part[]] {
  switch (kind) {
    case "horizontal":
      return [64 + 12 + NAME_WIDTH + MARGIN, 72, [...move(SYMBOL, 2, 4), ...move(NAME, 76, 4)]];
    case "stacked": {
      const total = NAME_WIDTH + 2 * MARGIN;
      return [total, 190, [...move(SYMBOL, total / 2 - 54.4, 4, 1.7), ...move(NAME, MARGIN, 118)]];
    }
    case "symbol":
      return [64, 64, SYMBOL];
    case "wordmark":
      return [NAME_WIDTH + 2 * MARGIN, 72, move(NAME, MARGIN, 4)];
    case "app-icon":
      return [64, 64, [{ role: "tile", d: rounded(0, 0, 64, 64, 14) }, ...move(SYMBOL, 10.24, 10.24, 0.68)]];
  }
}

/** One logo in one version: its size and its filled shapes. */
export function drawLogo(kind: Kind, variant: Variant) {
  const [width, height, parts] = logoParts(kind);
  return { width: Number(n(width)), height, shapes: parts.map(({ d, role }) => ({ d, fill: PAINT[variant][role] as string })) };
}

export function logoSvg(kind: Kind, variant: Variant) {
  const { width, height, shapes } = drawLogo(kind, variant);
  const paths = shapes.map(({ d, fill }) => `  <path fill="${fill}" d="${d}"/>`).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * 4}" height="${height * 4}" role="img">\n  <title>wefikHire</title>\n${paths}\n</svg>\n`;
}

export type LogoFile = { name: string; kind: Kind; variant: Variant; format: "svg" | "png" | "webp" | "jpg" | "pdf" | "eps"; width?: number; label: string };

export const ZIP_FILE = "wefikhire-logos.zip";

/** Every single file on offer. The build writes exactly these, and the asset library lists exactly these. */
export const logoFiles = (): LogoFile[] =>
  LOGOS.flatMap(({ kind, variants }) =>
    variants.flatMap(({ key: variant }) => {
      const base = { kind, variant };
      const name = `wefikhire-${kind}-${variant}`;
      const files: LogoFile[] = [
        { ...base, name: `${name}.svg`, format: "svg", label: "SVG" },
        { ...base, name: `${name}-512.png`, format: "png", width: 512, label: "PNG small" },
        { ...base, name: `${name}-2048.png`, format: "png", width: 2048, label: "PNG large" },
        { ...base, name: `${name}.webp`, format: "webp", width: 1024, label: "WebP" },
        { ...base, name: `${name}.pdf`, format: "pdf", label: "PDF" },
        { ...base, name: `${name}.eps`, format: "eps", label: "EPS" },
      ];
      // A JPG always has a background, so it is offered only where that background is part of the design.
      if (variant === "color" || variant === "reversed") files.push({ ...base, name: `${name}.jpg`, format: "jpg", width: 2048, label: "JPG" });
      return files;
    }),
  );
