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

/** A bullet of a journey stop, with its sub-bullets if it has any. */
export type JourneyLine = string | { text: string; sub: string[] };

/**
 * Scene 1: the journey, latest first. A side trip (`back`) flies out and returns. The map names
 * the city, so a card's heading is the organisation and its role line the designation.
 */
export interface JourneyContent {
  stops: { beat: string; city: string; heading: string; role: string; at: [number, number]; lines: JourneyLine[] }[];
  legs: { beat: string; from: string; to: string; back?: boolean }[];
  /** 1.7's bullets, all alike: the years, then the publications. */
  summary: string[];
}

/** Scene 2: Daisytuner. The noise chart is an illustration: no numbers anywhere but the code. */
export interface DaisytunerContent {
  /** One heading per phase; each shows from its beat until the next heading's. */
  headings: { beat: string; text: string }[];
  /** The loop nest before and after the compiler's transformation (illustrative source). */
  code: { before: string; after: string };
  pipeline: string[];
  toggles: { beat: string; label: string }[];
  cantTell: string;
  note: string;
  verdict: string;
}

/** Scene 3: PGVal (VLDB '25). Numbers from the paper; curves are stylised after its Figures 8–9. */
export interface PgvalContent {
  headings: { beat: string; text: string }[];
  promises: string[];
  promiseNote: string;
  architecture: { flow: string[]; ghosts: string[]; checks: string[]; injector: string; idsNote: string };
  rigor: string[];
  /** The experiment's timeline: T0–T4 and the three phases between them (no phase lengths). */
  timeline: { marks: { t: string; label: string }[]; phases: string[] };
  faults: { beat: string; label: string; effect: string; throughput?: string; latency?: string; cost: string }[];
  reliability: string[];
  failureCost: { system: string; seconds: number }[];
  /** 3.8: each card is a link to its page. */
  cards: { text: string; url: string }[];
  /** 3.4: the note under the run without faults. */
  baselineNote: string;
  curveNote: string;
}

/** Scene 4: the Config 2.0 callback. Paraphrased: no quote marks, no spoken lines on screen. */
export interface ConfigContent {
  headings: { beat: string; text: string }[];
  asked: string;
  answer: string;
  /** Kafka Streams setting names, all among the paper's nine; their sliders drive the probe on the map. */
  knobs: string[];
  workloads: [string, string];
  students: string;
  /** The search's three phases with what each brought, and the overall gain. */
  paper: { authors: string; venue: string; topic: string; steps: { name: string; result: string }[]; gain: string };
  proposal: { venue: string; line: string; tradeoff: { setting: string; ends: [string, string] }; agent: string; loop: string[] };
  legend: { throughput: string; failure: string; note: string };
}

/** A limitation of the first Challenger (the red tag) and what Challenger 2.0 made of it (the green one). */
export interface Pain {
  red: string;
  green: string;
}

/** Scene 5: Challenger 2.0 (DEBS '24). Finish times from the deck (slide 6), in seconds. */
export interface ChallengerContent {
  headings: { beat: string; text: string }[];
  intro: string;
  /** 5.1: where Challenger is on the world map, as [lat, lon]. */
  hub: { name: string; at: [number, number] };
  /** 5.1: places of teams, as [lat, lon]; an illustration, never named on the slide. */
  teams: [number, number][];
  /** What each part of the platform is: the API, the storage, where solutions run. */
  slots: string[];
  /** The label of the people outside the platform. */
  participants: string;
  old: {
    parts: string[];
    /** 5.2b: the calls of one benchmark run, in order. */
    calls: string[];
    /** 5.2c–5.2f: each part's pain; `faults` is what the platform lacked (fixed on 5.4). */
    pains: { api: Pain; store: Pain; runtime: Pain[]; faults: { untested: string[]; tested: string } };
    /** 5.2d: the label of the migration scripts. */
    migrations: string;
    /** 5.2e: the VMs' cap: how many fit in the fixed resources, and how many teams wait. */
    capacity: { label: string; vms: number; waiting: number };
    /** 5.2a, and again on 5.2e: each VM's manual setup steps. */
    setup: string[];
  };
  new: { parts: string[]; yaml: string; finished: string };
  fault: string;
  /** 5.4: the tool that injects the faults. */
  faultTool: string;
  finish: { cores: number; vm: number; container: number }[];
  /** 5.5: how to read the chart, under its legend. */
  finishHint: string;
  outcomes: string[];
}

/** Scene 6: AIRel. The benchmark is from the draft post "Every Megabyte Counts" (2 runs per setting). */
export interface AirelContent {
  headings: { beat: string; text: string }[];
  /** 6.1: the question; its bracketed letters fold into the frame's label. */
  name: string;
  /** Where AIRel runs, after its name on the frame. */
  where: string;
  posting: { label: string; title: string };
  /** The posting's requirements, each with how many pieces of evidence it finds. */
  requirements: { name: string; verdict: "met" | "partial" | "not met"; evidence: number }[];
  /** 6.1: what is uploaded into the profile and broken into chunks. */
  sources: [string, string, string];
  store: { title: string; tool: string; note: string };
  match: { title: string; steps: string };
  writer: { title: string; rule: string; dropped: string };
  grounding: { text: string; cites?: string; supported: boolean }[];
  /** 6.4: to the owner's public match page. */
  match_link: { text: string; url: string };
  /** The tier that fails, then the one that takes over; `before` is its state on 6.3, `after` on 6.4. */
  failover: { name: string; before: string; after: string }[];
  bench: { label: string; setting: string; total_label: string; wait_label: string; total_min: number[]; saved: string; wait_s: number[]; cost: string; note: string; link: { text: string; url: string } };
}

/** Scene 7: the close. The four threads join; QR codes to the owner's public pages. No e-mail. */
export interface CloseContent {
  joined: string;
  thanks: string;
  links: { label: string; url: string }[];
}
