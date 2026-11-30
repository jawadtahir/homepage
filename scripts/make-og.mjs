#!/usr/bin/env node
/**
 * Renders the link-preview card public/og.png (1200×630) in the Field report style:
 * paper background, the hero's greeting and hook, and the portrait as a taped polaroid.
 *
 * Run after changing the hook or the portrait: node scripts/make-og.mjs
 * The SVG's text is rendered with this machine's fonts (Charter or Georgia, DejaVu Sans
 * Mono), not the site's web fonts, so check the result by eye.
 */
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { parse } from "yaml";

const root = new URL("../", import.meta.url);
const site = parse(await readFile(new URL("src/data/site.yaml", root), "utf8"));
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const paper = "#f4f1ea";
const ink = "#16181d";
const pencil = "#b93a24";
const serif = "Charter, 'Bitstream Charter', Georgia, serif";
const mono = "'DejaVu Sans Mono', monospace";

// The hook, broken by hand into lines that fit beside the portrait (the guard below checks);
// each line is a list of [text, isMark, dx?] runs, the mark being the red-pencil phrase.
const lines = [
  [["An engineer and", false]],
  [["researcher building", false]],
  [["performant,", false], ["fault-tolerant", true, 13]], // librsvg drops spaces between runs: dx instead
  [["AI and data systems, in", false]],
  [["the cloud and on-prem.", false]],
];

// The lines are broken by hand, so check they still say what the headline in site.yaml says.
const cardHeadline = lines.map((runs) => runs.map(([text]) => text).join(" ")).join(" ").replace(/[“”]/g, '"');
if (cardHeadline !== site.intro.headline) {
  throw new Error(`the card's lines say\n  ${cardHeadline}\nbut intro.headline in site.yaml says\n  ${site.intro.headline}\nupdate the lines in scripts/make-og.mjs`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="${paper}"/>
  <text x="80" y="62" font-family="${serif}" font-size="26" font-weight="700" fill="${ink}">${escape(site.short_name)}</text>
  <text x="1120" y="62" text-anchor="end" font-family="${mono}" font-size="18" letter-spacing="2" fill="${ink}">MUNICH · REMOTE</text>
  <rect x="80" y="80" width="1040" height="3" fill="${ink}"/>
  <text x="80" y="150" font-family="${mono}" font-size="26" font-weight="700" fill="${pencil}">${escape(site.intro.greeting)}</text>
  ${lines
    .map(
      (runs, i) =>
        `<text x="80" y="${212 + i * 56}" font-family="${serif}" font-size="48" font-weight="700">${runs
          .map(([text, mark, dx]) => `<tspan${dx ? ` dx="${dx}"` : ""} fill="${mark ? pencil : ink}">${escape(text)}</tspan>`)
          .join("")}</text>`,
    )
    .join("\n  ")}
  <text x="80" y="510" font-family="${mono}" font-size="22" fill="${ink}">Distributed systems · AI · Data processing</text>
  <rect x="80" y="550" width="1040" height="2" fill="${ink}"/>
  <text x="80" y="590" font-family="${mono}" font-size="20" fill="${ink}">jawadtahir.de</text>
</svg>`;

// The text must stay clear of the polaroid: render the text layer alone and find its
// rightmost inked pixel. Fail rather than publish a card whose hook runs under the photo.
const polaroidLeft = 770;
{
  const { data, info } = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
  let rightmost = 0;
  for (let y = 100; y < 540; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      if (data[i] < 200 || data[i + 2] < 200) rightmost = Math.max(rightmost, x); // ink or pencil, not paper
    }
  }
  if (rightmost >= polaroidLeft - 10) {
    throw new Error(`the hook text reaches x=${rightmost}, under the polaroid at x=${polaroidLeft}; break the lines differently`);
  }
}

// The polaroid: the portrait on a white card with a caption strip, tilted 2°.
const photo = await sharp(new URL("src/assets/portrait.jpg", root).pathname).resize(300, 300).toBuffer();
const card = await sharp({ create: { width: 330, height: 370, channels: 4, background: "#ffffff" } })
  .composite([{ input: photo, left: 15, top: 15 }])
  .png()
  .toBuffer();
const tilted = await sharp(card).rotate(2, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
const tape = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="90" height="30"><rect width="90" height="30" fill="#d8432b" fill-opacity="0.3" transform="rotate(-4 45 15)"/></svg>`);

await sharp(Buffer.from(svg))
  .composite([
    { input: tilted, left: polaroidLeft, top: 130 },
    { input: tape, left: 885, top: 116 },
  ])
  .png({ compressionLevel: 9 })
  .toFile(new URL("public/og.png", root).pathname);
console.log("wrote public/og.png");
