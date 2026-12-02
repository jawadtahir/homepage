/**
 * The Journey's flight map: the dotted land (src/data/flight-map.json, made by
 * scripts/make-flight-map.mjs) and the projection the cities and legs are placed with.
 */
import map from "../data/flight-map.json";

export const mapSize = { width: map.width, height: map.height };
export const land = map.land;

/** A place's position on the map, in SVG units (equirectangular, the same frame as the dots). */
export function project(lat: number, lon: number): [number, number] {
  return [(lon - map.frame.west) * map.scale, (map.frame.north - lat) * map.scale];
}

/** A flight leg: a curve from a to b that rises with its length, like a route on an airline map. */
export function arc([x1, y1]: [number, number], [x2, y2]: [number, number]): string {
  const lift = Math.hypot(x2 - x1, y2 - y1) * 0.28 + 18;
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M${r(x1)} ${r(y1)} Q${r((x1 + x2) / 2)} ${r(Math.min(y1, y2) - lift)} ${r(x2)} ${r(y2)}`;
}
