#!/usr/bin/env node
/**
 * Makes the Journey's dotted map: land as a grid of dots, from Natural Earth's 1:110m land
 * polygons (public domain, https://www.naturalearthdata.com/).
 *
 *   curl -LO https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson
 *   node scripts/make-flight-map.mjs ne_110m_land.geojson
 *
 * Writes src/data/flight-map.json: the map's frame (longitudes and latitudes it shows, and its
 * size in SVG units, equirectangular) and the land as one path of zero-length strokes ("M x y h0"),
 * which round line caps draw as dots. src/lib/flight-map.ts projects the cities with the same frame.
 * Keep the GeoJSON out of git.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** From the Great Lakes to Lahore, with room west of Toronto for its name. */
const FRAME = { west: -106, east: 88, south: 16, north: 64 };
/** SVG units per degree, and degrees between dots. */
const SCALE = 5.4;
const STEP = 2;

const [input] = process.argv.slice(2);
if (!input) {
  console.error("Usage: node scripts/make-flight-map.mjs <ne_110m_land.geojson>");
  process.exit(2);
}

const land = JSON.parse(readFileSync(input, "utf8"));
/** Every polygon as its rings ([outer, ...holes]), each ring a list of [lon, lat]. */
const polygons = land.features.flatMap((f) =>
  f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates,
);

/** Ray casting: is the point inside the ring? */
function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const onLand = (point) => polygons.some(([outer, ...holes]) => inRing(point, outer) && !holes.some((h) => inRing(point, h)));

const width = Math.round((FRAME.east - FRAME.west) * SCALE);
const height = Math.round((FRAME.north - FRAME.south) * SCALE);
const dots = [];
for (let lat = FRAME.north - STEP / 2; lat > FRAME.south; lat -= STEP) {
  for (let lon = FRAME.west + STEP / 2; lon < FRAME.east; lon += STEP) {
    if (onLand([lon, lat])) dots.push(`M${Math.round((lon - FRAME.west) * SCALE)} ${Math.round((FRAME.north - lat) * SCALE)}h0`);
  }
}

const output = fileURLToPath(new URL("../src/data/flight-map.json", import.meta.url));
writeFileSync(output, `${JSON.stringify({ frame: FRAME, scale: SCALE, width, height, land: dots.join("") }, null, 2)}\n`);
console.log(`${output}: ${dots.length} dots, ${width}×${height}`);
