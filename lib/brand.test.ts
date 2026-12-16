import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { LOGOS, ZIP_FILE, drawLogo, logoFiles, logoSvg } from "./brand";

const folder = "public/brand";

test("every logo stays inside its own canvas and uses plain shapes", () => {
  for (const logo of LOGOS) {
    for (const { key } of logo.variants) {
      const { width, height, shapes } = drawLogo(logo.kind, key);
      assert.ok(shapes.length > 0);
      for (const { d, fill } of shapes) {
        assert.match(fill, /^#[0-9a-f]{6}$/);
        assert.match(d, /^[MLCZ\d\s.-]+$/); // the PDF and EPS writers understand only these
        const numbers = d.match(/-?[\d.]+/g)!.map(Number);
        numbers.forEach((value, index) => assert.ok(value >= 0 && value <= (index % 2 ? height : width), `${logo.kind}: ${value}`));
      }
    }
  }
});

test("SVG files need no font, picture or style from anywhere else", () => {
  const svg = logoSvg("horizontal", "color");
  assert.match(svg, /<title>wefikHire<\/title>/);
  assert.doesNotMatch(svg, /<text|<image|<style|href|url\(/);
});

test("every file offered for download exists, and nothing else is in the folder", () => {
  const offered = logoFiles().map((file) => file.name);
  assert.equal(new Set(offered).size, offered.length);
  for (const name of [...offered, ZIP_FILE]) assert.ok(existsSync(`${folder}/${name}`), `${name} is missing: run pnpm brand:build`);
  assert.deepEqual(readdirSync(folder).sort(), [...offered, ZIP_FILE].sort());
});

test("the files match the drawing, so a changed logo cannot ship with old files", () => {
  for (const file of logoFiles()) {
    const bytes = readFileSync(`${folder}/${file.name}`);
    if (file.format === "svg") assert.equal(bytes.toString(), logoSvg(file.kind, file.variant));
    if (file.format === "png") assert.equal(bytes.readUInt32BE(16), file.width); // the width a PNG states about itself
  }
});
