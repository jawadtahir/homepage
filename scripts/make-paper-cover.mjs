#!/usr/bin/env node
/**
 * Makes a featured paper's cover: the top of its first page, for its card under Publications.
 *
 *   node scripts/make-paper-cover.mjs <paper.pdf> <name>
 *
 * Renders page 1 with pdftoppm (poppler-utils), keeps the top 48%, cuts 6% off each side (the
 * margins, where publishers stamp "Check for updates"), trims the white space around the text,
 * leaves an even white margin and scales it to 900 px across. Writes src/assets/papers/<name>.png
 * with no metadata; Astro turns it into the AVIF and WebP versions the page serves.
 * `cover: <name>` in publications.yaml uses it.
 *
 * Keep the PDFs out of git. The current covers were made from the published versions:
 *   node scripts/make-paper-cover.mjs p585-tahir.pdf pgval
 *   node scripts/make-paper-cover.mjs "Tahir et al. - 2024 - Challenger 2.0 ….pdf" challenger
 *   node scripts/make-paper-cover.mjs "Tahir et al. - 2023 - pTA ….pdf" pta
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const [input, name] = process.argv.slice(2);
if (!input || !/^[a-z0-9-]+$/.test(name ?? "")) {
  console.error("Usage: node scripts/make-paper-cover.mjs <paper.pdf> <name: a-z, 0-9, ->");
  process.exit(2);
}

const dir = mkdtempSync(join(tmpdir(), "paper-cover-"));
try {
  // 200 dpi: about 1700 px across, plenty for a card a few hundred pixels wide at 2x.
  execFileSync("pdftoppm", ["-f", "1", "-l", "1", "-r", "200", "-singlefile", "-png", input, join(dir, "page")]);
  const page = sharp(join(dir, "page.png"));
  const { width, height } = await page.metadata();
  const side = Math.round(width * 0.06);
  const top = await sharp(join(dir, "page.png"))
    .extract({ left: side, top: 0, width: width - 2 * side, height: Math.round(height * 0.48) })
    .toBuffer();
  const trimmed = await sharp(top).trim({ background: "#ffffff", threshold: 20 }).toBuffer({ resolveWithObject: true });
  const margin = Math.round(trimmed.info.width * 0.05);
  const output = fileURLToPath(new URL(`../src/assets/papers/${name}.png`, import.meta.url));
  const framed = await sharp(trimmed.data)
    .extend({ top: margin, bottom: 0, left: margin, right: margin, background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .toBuffer();
  // A separate step: within one pipeline sharp resizes before it extends. 900 px across covers a
  // card at 2x pixel density; a palette keeps the file small (it is mostly black text on white).
  const info = await sharp(framed).resize({ width: 900 }).png({ palette: true, compressionLevel: 9 }).toFile(output);
  console.log(`${output}: ${info.width}×${info.height}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
