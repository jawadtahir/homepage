#!/usr/bin/env node
/**
 * Renders the PNG icons from public/favicon.svg, for clients that cannot use SVG:
 *
 *   public/favicon.ico           32x32, for browsers and feed readers that ask for it
 *   public/apple-touch-icon.png  180x180, square (iOS rounds the corners itself)
 *
 * Run after changing favicon.svg: node scripts/make-icons.mjs
 * The SVG's text is rendered with this machine's fonts, so check the result.
 */
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const publicDir = new URL("../public/", import.meta.url);
const svg = await readFile(new URL("favicon.svg", publicDir), "utf8");

const png = (source, size) => sharp(Buffer.from(source), { density: 72 * (size / 64) * 4 }).resize(size, size).png().toBuffer();

// An .ico file may hold a PNG: a 6-byte header, one 16-byte directory entry, then the PNG.
const icon = await png(svg, 32);
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // one image
header.writeUInt8(32, 6); // width
header.writeUInt8(32, 7); // height
header.writeUInt16LE(1, 10); // colour planes
header.writeUInt16LE(32, 12); // bits per pixel
header.writeUInt32LE(icon.length, 14); // image size
header.writeUInt32LE(22, 18); // image offset
await writeFile(new URL("favicon.ico", publicDir), Buffer.concat([header, icon]));

// Full-bleed square for iOS: no rounded corners, which would show as black.
await writeFile(new URL("apple-touch-icon.png", publicDir), await png(svg.replace(/ rx="\d+"/, ""), 180));
console.log("Wrote public/favicon.ico and public/apple-touch-icon.png");
