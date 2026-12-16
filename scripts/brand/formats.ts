import { crc32 } from "node:zlib";

// The few file formats a logo needs that the image library does not write. Each is small because a logo is
// only a handful of filled shapes, and each gives the same bytes for the same shapes.

export type Shape = { d: string; fill: string };

const round = (value: number) => String(Number(value.toFixed(4)));
const OPERATOR = { M: "m", L: "l", C: "c" } as const;
const TAKES = { M: 2, L: 2, C: 6 } as const;

/** An SVG path as PDF drawing steps. SVG counts down from the top of the page, PDF counts up from the bottom. */
export function pathOps(d: string, height: number) {
  const ops: string[] = [];
  for (const [, letter, rest] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    if (letter === "Z") {
      ops.push("h");
      continue;
    }
    if (!(letter in OPERATOR)) throw new Error(`Logo paths use only M, L, C and Z, not ${letter}`);
    const command = letter as keyof typeof OPERATOR;
    const numbers = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    for (let at = 0; at < numbers.length; at += TAKES[command]) {
      const points = numbers.slice(at, at + TAKES[command]).map((value, index) => round(index % 2 ? height - value : value));
      // After the first pair, extra pairs after M are lines.
      ops.push(`${points.join(" ")} ${command === "M" && at > 0 ? "l" : OPERATOR[command]}`);
    }
  }
  return ops;
}

const rgb = (hex: string) => [1, 3, 5].map((at) => round(parseInt(hex.slice(at, at + 2), 16) / 255)).join(" ");

/** A one-page PDF exactly the size of the logo, with real shapes, so printers can scale it to any size. */
export function makePdf(shapes: Shape[], width: number, height: number) {
  // "f" fills wherever the outline goes round, the usual rule for type, so overlapping strokes stay solid.
  const drawing = shapes.map(({ d, fill }) => `${rgb(fill)} rg\n${pathOps(d, height).join("\n")}\nf`).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${round(width)} ${round(height)}] /Resources << >> /Contents 4 0 R >>`,
    `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`,
  ];
  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(file, "latin1");
}

const POSTSCRIPT = { m: "moveto", l: "lineto", c: "curveto", h: "closepath" } as Record<string, string>;

/** The same shapes as EPS, which sign makers and older print software ask for. */
export function makeEps(shapes: Shape[], width: number, height: number) {
  const drawing = shapes.map(({ d, fill }) => {
    const steps = pathOps(d, height).map((op) => op.replace(/[mlch]$/, (letter) => POSTSCRIPT[letter]));
    return `${rgb(fill)} setrgbcolor\nnewpath\n${steps.join("\n")}\nfill`;
  });
  return Buffer.from(
    `%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 ${Math.ceil(width)} ${Math.ceil(height)}\n%%HiResBoundingBox: 0 0 ${round(width)} ${round(height)}\n%%EndComments\n${drawing.join("\n")}\n%%EOF\n`,
    "latin1",
  );
}

/** A Windows icon holding several sizes of the same picture. */
export function makeIco(pictures: { size: number; png: Buffer }[]) {
  const header = Buffer.alloc(6 + 16 * pictures.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pictures.length, 4);
  let offset = header.length;
  pictures.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index;
    header[at] = header[at + 1] = size % 256; // one byte each, so 256 is written as 0
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...pictures.map(({ png }) => png)]);
}

// 1 January 1980, the first day a ZIP file can name. A fixed date keeps the file the same from build to build.
const ZIP_DATE = 0x21;

/** A ZIP of the given files. They are stored as they are: pictures and PDFs barely shrink any further. */
export function makeZip(files: { name: string; bytes: Buffer }[]) {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const { name, bytes } of files) {
    const title = Buffer.from(name);
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0); // needs version 2.0
    shared.writeUInt16LE(0x0800, 2); // names are UTF-8
    shared.writeUInt16LE(ZIP_DATE, 8);
    shared.writeUInt32LE(crc32(bytes), 10);
    shared.writeUInt32LE(bytes.length, 14);
    shared.writeUInt32LE(bytes.length, 18);
    shared.writeUInt16LE(title.length, 22);
    const local = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), shared, title]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    index.push(Buffer.concat([Buffer.from("PK\x01\x02\x14\x00", "latin1"), shared, tail, title]));
    parts.push(local, bytes);
    offset += local.length + bytes.length;
  }
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(index.reduce((sum, entry) => sum + entry.length, 0), 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...index, end]);
}
