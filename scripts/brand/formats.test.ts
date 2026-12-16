import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { logoSvg } from "../../lib/brand";
import { makeEps, makeIco, makePdf, makeZip, pathOps } from "./formats";

const square = { d: "M 0 0 L 10 0 L 10 10 C 8 10 2 10 0 10 Z", fill: "#3f5c10" };

test("pathOps draws the same shape with the page's origin at the bottom left", () => {
  assert.deepEqual(pathOps(square.d, 10), ["0 10 m", "10 10 l", "10 0 l", "8 0 2 0 0 0 c", "h"]);
  // Numbers may repeat after one letter, as they do in hand-written paths.
  assert.deepEqual(pathOps("M0 0L1 2 3 4Z", 4), ["0 4 m", "1 2 l", "3 0 l", "h"]);
  assert.throws(() => pathOps("M 0 0 A 1 1 0 0 0 2 2", 4), /only M, L, C and Z/);
});

test("makePdf writes a file whose index points at every object", () => {
  const pdf = makePdf([square], 10, 10).toString("latin1");
  assert.ok(pdf.startsWith("%PDF-1.4"));
  assert.ok(pdf.includes("/MediaBox [0 0 10 10]"));
  assert.ok(pdf.includes("0.2471 0.3608 0.0627 rg")); // #3f5c10
  const start = Number(/startxref\n(\d+)/.exec(pdf)![1]);
  assert.ok(pdf.slice(start).startsWith("xref\n0 5\n"));
  const offsets = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]));
  assert.equal(offsets.length, 4);
  offsets.forEach((offset, index) => assert.ok(pdf.slice(offset).startsWith(`${index + 1} 0 obj`)));
  const stream = /\/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/.exec(pdf)!;
  assert.equal(Number(stream[1]), stream[2].length);
});

test("strokes that overlap stay solid, as in a typeface", () => {
  // Even-odd filling would cut a hole wherever two parts of one letter cross.
  assert.match(makePdf([square], 10, 10).toString("latin1"), /\nf\n/);
  assert.match(makeEps([square], 10, 10).toString("latin1"), /\nfill\n/);
  assert.doesNotMatch(logoSvg("wordmark", "color"), /evenodd/);
});

test("makeEps states its size and fills each shape", () => {
  const eps = makeEps([square], 10, 10).toString("latin1");
  assert.ok(eps.startsWith("%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 10 10\n"));
  assert.ok(eps.includes("0.2471 0.3608 0.0627 setrgbcolor"));
  assert.ok(eps.includes("8 0 2 0 0 0 curveto"));
});

test("makeIco lists each picture with its size and place", () => {
  const ico = makeIco([
    { size: 16, png: Buffer.from("first") },
    { size: 256, png: Buffer.from("second!") },
  ]);
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)], [0, 1, 2]);
  assert.equal(ico[6], 16);
  assert.equal(ico[22], 0); // 256 is written as 0
  const second = ico.subarray(22, 38);
  const offset = second.readUInt32LE(12);
  assert.equal(ico.subarray(offset, offset + second.readUInt32LE(8)).toString(), "second!");
});

test("makeZip stores files that can be found again, byte for byte", () => {
  const files = [
    { name: "README.txt", bytes: Buffer.from("hello") },
    { name: "svg/mark.svg", bytes: Buffer.from("<svg/>") },
  ];
  const zip = makeZip(files);
  const end = zip.subarray(zip.length - 22);
  assert.equal(end.readUInt32LE(0), 0x06054b50);
  assert.equal(end.readUInt16LE(10), 2);
  let at = end.readUInt32LE(16);
  for (const { name, bytes } of files) {
    assert.equal(zip.readUInt32LE(at), 0x02014b50);
    assert.equal(zip.readUInt32LE(at + 16), crc32(bytes));
    const nameLength = zip.readUInt16LE(at + 28);
    assert.equal(zip.subarray(at + 46, at + 46 + nameLength).toString(), name);
    const local = zip.readUInt32LE(at + 42);
    const data = local + 30 + zip.readUInt16LE(local + 26);
    assert.deepEqual(zip.subarray(data, data + bytes.length), bytes);
    at += 46 + nameLength;
  }
});
