/**
 * The talk page's beat model: pure functions shared by the build (src/lib/talk.ts) and the
 * presenter script in the browser (src/scripts/talk/presenter.ts), so nothing here may touch
 * the file system or the DOM.
 *
 * A beat id is "<scene>.<n>", optionally with a letter for a live button's step ("3.5b").
 */

/** The four threads of the talk: distributed systems, performance benchmarking, cloud-native systems, GenAI / ML. */
export type ThreadId = "ds" | "bench" | "cloud" | "ai";

export interface TalkBeat {
  id: string;
  /** The threads lit on this beat; the scene's threads when absent. */
  threads?: ThreadId[];
}

export interface TalkScene<C = unknown> {
  id: string;
  title: string;
  threads: ThreadId[];
  /** The slide's context, shown under the thread strip for the whole scene. */
  header?: string;
  /** Instead of `header`: the context by beat, each shown from its beat until the next one's. */
  headers?: { beat: string; text: string }[];
  beats: TalkBeat[];
  /** The scene's own text and numbers; its shape belongs to the scene's component. */
  content: C;
}

/** Every beat id, in talk order. */
export function beatIds(scenes: TalkScene[]): string[] {
  return scenes.flatMap((scene) => scene.beats.map((beat) => beat.id));
}

/** The index of the beat a URL hash names ("#3.5b"); the first beat for anything else. */
export function beatFromHash(hash: string, ids: string[]): number {
  const found = ids.indexOf(hash.replace(/^#/, ""));
  return found < 0 ? 0 : found;
}

/** One beat forward or back, never past either end. */
export function step(index: number, delta: 1 | -1, total: number): number {
  return Math.min(total - 1, Math.max(0, index + delta));
}

/** Whether an element that enters at beat `on` (and leaves at `off`, if given) shows at beat `current`. */
export function isShown(on: string, off: string | undefined, current: number, ids: string[]): boolean {
  const start = ids.indexOf(on);
  const end = off === undefined ? Infinity : ids.indexOf(off);
  return start >= 0 && start <= current && current < (end < 0 ? Infinity : end);
}

/** The threads lit on a beat. */
export function litThreads(scenes: TalkScene[], beatId: string): ThreadId[] {
  for (const scene of scenes) {
    const beat = scene.beats.find((b) => b.id === beatId);
    if (beat) return beat.threads ?? scene.threads;
  }
  return [];
}
