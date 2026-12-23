/**
 * Scene 4's tuning landscape (/jku): the geometry of an illustrated configuration space. Pure and
 * deterministic, so the build (which draws it) and the browser (which repaints it) agree. Nothing
 * here is measured data: real tuning has nine parameters, drawn here as two axes from 0 to 1.
 */
export interface Point {
  x: number;
  y: number;
}

interface Hill extends Point {
  height: number;
  /** Spread along x and y. */
  sx: number;
  sy: number;
}

/** The hills of each workload: the first is the peak, the best configuration. */
const HILLS: Record<"a" | "b", Hill[]> = {
  a: [
    { x: 0.27, y: 0.34, height: 1, sx: 0.15, sy: 0.18 },
    { x: 0.74, y: 0.72, height: 0.5, sx: 0.16, sy: 0.14 },
  ],
  b: [
    { x: 0.66, y: 0.4, height: 1, sx: 0.17, sy: 0.18 },
    { x: 0.22, y: 0.7, height: 0.55, sx: 0.13, sy: 0.16 },
  ],
};
/** Where failures cost most: it overlaps one flank of the peak and leaves the other clear. */
const COSTLY: Hill[] = [
  { x: 0.92, y: 0.24, height: 1, sx: 0.17, sy: 0.24 },
  { x: 0.2, y: 0.72, height: 0.8, sx: 0.15, sy: 0.15 },
];

const sum = (hills: Hill[], p: Point) =>
  Math.min(1, hills.reduce((v, h) => v + h.height * Math.exp(-(((p.x - h.x) / h.sx) ** 2 + ((p.y - h.y) / h.sy) ** 2) / 2), 0));

/** Throughput (0–1) at a configuration; `workload` runs from 0 (workload A) to 1 (workload B). */
export const throughput = (p: Point, workload = 1) => (1 - workload) * sum(HILLS.a, p) + workload * sum(HILLS.b, p);
/** What a failure costs (0–1) at a configuration. */
export const failureCost = (p: Point) => sum(COSTLY, p);

export const PEAK: Point = { x: HILLS.b[0].x, y: HILLS.b[0].y };
export const CRASH: Point = { x: 0.92, y: 0.24 };
/** The slider-driven probe's way through the space on 4.2; it ends where workload A was best. */
export const PROBE: Point[] = [
  { x: 0.55, y: 0.85 },
  { x: 0.42, y: 0.55 },
  { x: 0.12, y: 0.5 },
  { x: 0.27, y: 0.34 },
];
/** The RL agent's steps on 4.5: it ends where throughput is high and failures are cheap. */
export const AGENT: Point[] = [
  { x: 0.38, y: 0.86 },
  { x: 0.5, y: 0.68 },
  { x: 0.7, y: 0.62 },
  { x: 0.56, y: 0.44 },
];

/** A small seeded generator (mulberry32), so every build draws the same picture. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export interface Sample extends Point {
  /** Stopped early, as an underperforming run. */
  stopped: boolean;
}

/**
 * A maximin Latin Hypercube sample: every row and column is used once, and of many random draws
 * the one whose closest pair is furthest apart wins, among those that leave the peak itself
 * unsampled (so the search still has a way to climb). Sorted best first; the last `stopped` ones
 * were stopped early.
 */
export function samples(count = 30, stopped = 18): Sample[] {
  const next = random(4);
  let best: Point[] = [];
  let widest = -1;
  for (let draw = 0; draw < 4000; draw++) {
    const rows = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [rows[i], rows[j]] = [rows[j], rows[i]];
    }
    const points = rows.map((row, i) => ({ x: (i + 0.5) / count, y: (row + 0.5) / count }));
    if (points.some((p) => distance(p, PEAK) <= 0.2)) continue;
    const closest = Math.min(...points.flatMap((p, i) => points.slice(i + 1).map((q) => distance(p, q))));
    if (closest > widest) [widest, best] = [closest, points];
  }
  return best
    .sort((p, q) => throughput(q) - throughput(p))
    .map((p, i) => ({ ...p, stopped: i >= count - stopped }));
}

/**
 * Simulated annealing from the best `starts` samples: each walk hops around, sometimes downhill,
 * towards the nearest hill. Only the first, from the best sample, reaches the peak.
 */
export function annealing(from: Point[], starts = 6, hops = 7): Point[][] {
  const next = random(11);
  return from.slice(0, starts).map((start, k) => {
    const hill = [...HILLS.b].sort((a, b) => distance(a, start) - distance(b, start))[0];
    const reach = k === 0 ? 1 : 0.45;
    return Array.from({ length: hops + 1 }, (_, i) => {
      const t = (i / hops) * reach;
      const wander = i === 0 || (k === 0 && i === hops) ? 0 : (k === 0 ? 0.07 : 0.09) * (1 - (0.6 * i) / hops);
      return {
        x: start.x + (hill.x - start.x) * t + (next() - 0.5) * 2 * wander,
        y: start.y + (hill.y - start.y) * t + (next() - 0.5) * 2 * wander,
      };
    });
  });
}

/** The drawing: a grid of dots in an SVG of this size. */
export const WIDTH = 780;
export const HEIGHT = 550;
const STEP = 24;
export const place = (p: Point) => ({ x: 18 + p.x * (WIDTH - 36), y: 11 + p.y * (HEIGHT - 22) });
export const grid: Point[] = Array.from({ length: 23 }, (_, row) =>
  Array.from({ length: 32 }, (_, column) => ({ x: (column * STEP) / (WIDTH - 36), y: (row * STEP) / (HEIGHT - 22) })),
).flat();
