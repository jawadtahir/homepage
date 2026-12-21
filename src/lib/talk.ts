/**
 * The talk at /jku: its text and numbers (src/data/jku.yaml), parsed once at build time, and the
 * beat functions (src/lib/beats.ts). Build-time only: the browser script imports beats.ts.
 *
 * The YAML is read from the project root rather than imported with `?raw`, so the same module
 * loads in the Astro build and in the Playwright tests (tests/talk.spec.ts).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import type { TalkScene, ThreadId } from "./beats";

export * from "./beats";

export interface Talk {
  threads: { id: ThreadId; label: string }[];
  scenes: TalkScene[];
}

export const talk = parse(readFileSync(join(process.cwd(), "src/data/jku.yaml"), "utf8")) as Talk;

/** A scene's content block, typed by the scene component that reads it. */
export function sceneContent<C>(id: string): C {
  const scene = talk.scenes.find((s) => s.id === id);
  if (!scene) throw new Error(`jku.yaml has no scene ${id}`);
  return scene.content as C;
}

/** Scene 1: the journey, latest first. A side trip (`back`) flies out and returns. */
export interface JourneyContent {
  stops: { beat: string; city: string; heading: string; at: [number, number]; lines: string[] }[];
  legs: { beat: string; from: string; to: string; back?: boolean }[];
  summary: string;
}
