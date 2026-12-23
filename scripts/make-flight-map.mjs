#!/usr/bin/env node
/**
 * Makes the site's dotted maps, the Journey's and the talk's whole world: land as a grid of dots, from Natural Earth's 1:110m land
 * polygons (public domain, https://www.naturalearthdata.com/).
 *
 *   curl -LO https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson
 *   node scripts/make-flight-map.mjs ne_110m_land.geojson
 *
 * Writes src/data/flight-map.json and src/data/world-map.json: each map's frame (longitudes and latitudes it shows, and its
 * size in SVG units, equirectangular) and the land as one path of zero-length strokes ("M x y h0"),
 * which round line caps draw as dots. src/lib/flight-map.ts projects the cities with the same frame.
 * Keep the GeoJSON out of git.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Each map: the frame it shows, SVG units per degree, and degrees between dots. */
const MAPS = [
  // From the Great Lakes to Lahore, with room west of Toronto for its name.
  { file: "flight-map.json", frame: { west: -106, east: 88, south: 16, north: 64 }, scale: 5.4, step: 2 },
  // The whole world without Antarctica (the talk's 5.1).
  { file: "world-map.json", frame: { west: -170, east: 180, south: -56, north: 74 }, scale: 5, step: 2.5 },
];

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

for (const { file, frame, scale, step } of MAPS) {
  const width = Math.round((frame.east - frame.west) * scale);
  const height = Math.round((frame.north - frame.south) * scale);
  const dots = [];
  for (let lat = frame.north - step / 2; lat > frame.south; lat -= step) {
    for (let lon = frame.west + step / 2; lon < frame.east; lon += step) {
      if (onLand([lon, lat])) dots.push(`M${Math.round((lon - frame.west) * scale)} ${Math.round((frame.north - lat) * scale)}h0`);
    }
  }
  const output = fileURLToPath(new URL(`../src/data/${file}`, import.meta.url));
  writeFileSync(output, `${JSON.stringify({ frame, scale, width, height, land: dots.join("") }, null, 2)}\n`);
  console.log(`${output}: ${dots.length} dots, ${width}×${height}`);
}
