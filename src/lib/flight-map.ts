/**
 * The site's dotted maps (made by scripts/make-flight-map.mjs) and the projections places are put
 * on them with: the Journey's flight map (src/data/flight-map.json) and the whole world
 * (src/data/world-map.json, the talk's 5.1).
 */
import map from "../data/flight-map.json";
import worldMap from "../data/world-map.json";

/** A place's position on a map, in SVG units (equirectangular, the same frame as the dots). */
const projection =
  ({ frame, scale }: Pick<typeof map, "frame" | "scale">) =>
  (lat: number, lon: number): [number, number] => [(lon - frame.west) * scale, (frame.north - lat) * scale];

export const mapSize = { width: map.width, height: map.height };
export const land = map.land;
export const project = projection(map);

export const world = { ...worldMap, project: projection(worldMap) };

/** A flight leg: a curve from a to b that rises with its length, like a route on an airline map. */
export function arc([x1, y1]: [number, number], [x2, y2]: [number, number]): string {
  const lift = Math.hypot(x2 - x1, y2 - y1) * 0.28 + 18;
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M${r(x1)} ${r(y1)} Q${r((x1 + x2) / 2)} ${r(Math.min(y1, y2) - lift)} ${r(x2)} ${r(y2)}`;
}
