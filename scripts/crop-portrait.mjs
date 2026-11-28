#!/usr/bin/env node
/**
 * Crops the owner's original photo to the square portrait the site is built from.
 *
 *   node scripts/crop-portrait.mjs <original.jpg> <left> <top> <size>
 *
 * Writes src/assets/portrait.jpg: the square of <size> pixels whose top-left
 * corner is at (<left>, <top>) in the original, at full quality and with all
 * metadata (EXIF, GPS, XMP, ICC, comments) removed. Astro turns that file into
 * the AVIF, WebP and JPEG versions the page serves (src/pages/index.astro).
 *
 * Keep the original out of git, e.g. in source/ (ignored). The current portrait
 * was made with: node scripts/crop-portrait.mjs source/portrait-original.jpg 170 20 480
 */
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const [input, ...numbers] = process.argv.slice(2);
const [left, top, size] = numbers.map(Number);
if (!input || ![left, top, size].every(Number.isInteger)) {
  console.error("Usage: node scripts/crop-portrait.mjs <original.jpg> <left> <top> <size>");
  process.exit(2);
}

const output = fileURLToPath(new URL("../src/assets/portrait.jpg", import.meta.url));
// rotate() applies the EXIF orientation before cropping; sharp writes no
// metadata unless asked to (no withMetadata/keepMetadata here).
const info = await sharp(input)
  .rotate()
  .extract({ left, top, width: size, height: size })
  .jpeg({ quality: 92, mozjpeg: true })
  .toFile(output);
console.log(`Wrote ${output}: ${info.width}x${info.height}, ${info.size} bytes`);
