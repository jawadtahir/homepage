// The talk page's model (src/lib/talk.ts), tested directly: pure functions, no page. The data
// tests pin the values the talk shows to the ones in the design (docs/superpowers/specs/
// 2026-12-21-jku-talk-design.md), so a slip in src/data/jku.yaml fails here.
import { expect, test } from "@playwright/test";
import { type AirelContent, type CloseContent, type ChallengerContent, type ConfigContent, beatFromHash, beatIds, isShown, litThreads, sceneContent, step, talk, type DaisytunerContent, type JourneyContent, type PgvalContent, type TalkScene } from "../src/lib/talk";

const scenes = [
  { id: "0", title: "T", threads: [], beats: [{ id: "0.1" }, { id: "0.2" }], content: {} },
  { id: "3", title: "P", threads: ["bench", "stream"], beats: [{ id: "3.5a" }, { id: "3.5b", threads: ["stream"] }], content: {} },
] as TalkScene[];

test("beatIds lists every beat in talk order", () => {
  expect(beatIds(scenes)).toEqual(["0.1", "0.2", "3.5a", "3.5b"]);
});

test("beatFromHash finds a beat and falls back to the first", () => {
  const ids = beatIds(scenes);
  expect(beatFromHash("#3.5b", ids)).toBe(3);
  for (const bad of ["", "#", "#3.5", "#9.9", "#nope"]) expect(beatFromHash(bad, ids)).toBe(0);
});

test("step moves one beat and stops at both ends", () => {
  expect(step(0, -1, 4)).toBe(0);
  expect(step(3, 1, 4)).toBe(3);
  expect(step(1, 1, 4)).toBe(2);
});

test("isShown honours on and off", () => {
  const ids = beatIds(scenes);
  expect(isShown("0.2", undefined, 1, ids)).toBe(true);
  expect(isShown("0.2", undefined, 0, ids)).toBe(false);
  expect(isShown("0.1", "3.5a", 2, ids)).toBe(false);
  expect(isShown("0.1", "3.5a", 1, ids)).toBe(true);
});

test("litThreads uses the beat's threads, else the scene's", () => {
  expect(litThreads(scenes, "3.5a")).toEqual(["bench", "stream"]);
  expect(litThreads(scenes, "3.5b")).toEqual(["stream"]);
});

test("the real talk has the agreed scenes and beats", () => {
  expect(talk.scenes.map((s) => s.id)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7"]);
  expect(talk.scenes.map((s) => s.beats.length)).toEqual([5, 7, 7, 10, 5, 6, 7, 2]);
  expect(beatIds(talk.scenes)).toContain("3.5b");
  expect(talk.threads.map((t) => t.label)).toEqual(["reliable benchmarking", "stream processing", "cloud-native systems"]);
});

test("journey data is latest first and makes no ranking claim", () => {
  const content = sceneContent<JourneyContent>("1");
  expect(content.stops.map((s) => s.city)).toEqual(["Darmstadt", "Munich", "New York", "Toronto", "Munich", "Lahore"]);
  expect(content.stops.map((s) => s.beat)).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"]);
  expect(content.summary).toBe("10+ years · research, industry, academia");
  expect(JSON.stringify(content)).not.toMatch(/120th|cited/);
  expect(content.stops[1].lines).toContain("ACM DEBS Grand Challenge co-chair 2021–2026");
  expect(content.legs.map((l) => `${l.beat} ${l.from}→${l.to}${l.back ? " and back" : ""}`)).toEqual([
    "1.2 Darmstadt→Munich", "1.3 Munich→New York and back", "1.4 Munich→Toronto and back", "1.6 Munich→Lahore",
  ]);
});

test("daisytuner data: the pipeline, the toggles as beats, and no invented number", () => {
  const content = sceneContent<DaisytunerContent>("2");
  expect(content.pipeline).toEqual(["Code", "GitHub Actions", "message queue", "build pool", "object store", "benchmark pool", "statistical analysis"]);
  expect(content.toggles).toEqual([
    { beat: "2.4", label: "whole GPU" },
    { beat: "2.5", label: "clocks locked" },
    { beat: "2.6", label: "boost off" },
  ]);
  expect(content.note).toBe("illustration, not measured data");
  expect(content.verdict).toBe("regression alert you can trust");
  expect(content.headings[0]).toEqual({ beat: "2.1", text: "A compiler that makes code faster" });
  // Every shown string but the illustrative source code and the beat ids: no digits at all.
  const { code: _code, ...shown } = content;
  const strings = JSON.stringify(shown, (key, value) => (key === "beat" ? undefined : value));
  expect(strings).not.toMatch(/\d/);
});

test("PGVal numbers are the paper's, and the talk keeps to its own work", () => {
  const content = sceneContent<PgvalContent>("3");
  expect(content.failureCost).toEqual([
    { system: "Kafka Streams", seconds: 29 },
    { system: "Flink", seconds: 81 },
    { system: "Storm", seconds: 440 },
  ]);
  expect(content.faults.map((f) => [f.beat, f.label])).toEqual([["3.5a", "crash"], ["3.5b", "delay > timeout"], ["3.5c", "delay < timeout"]]);
  const [crash, longDelay, shortDelay] = content.faults;
  for (const fault of [crash, longDelay]) {
    expect(fault.throughput).toBe("−3–7 %");
    expect(fault.cost).toBe("2–4 s");
  }
  expect(shortDelay.latency).toBe("up to 11×");
  expect(shortDelay.cost).toBe("27–29 s");
  expect(content.timeline.marks.map((m) => m.t)).toEqual(["T0", "T1", "T2", "T3", "T4"]);
  expect(content.timeline.phases).toEqual(["control", "failure", "recovery"]);
  expect(content.cards).toContain("github.com/jawadtahir/DSPF-BM");
  expect(content.architecture.flow).toContain("Kafka Streams");
  expect(JSON.stringify(content)).not.toMatch(/90 s|30 s|Vogel|\[47\]/);
});

test("the callback paraphrases: no quote marks and no spoken lines", () => {
  const content = sceneContent<ConfigContent>("4");
  const strings: string[] = [];
  JSON.stringify(content, (_key, value) => (typeof value === "string" && strings.push(value), value));
  for (const text of strings) {
    expect(text).not.toMatch(/["“”„]/);
    expect(text).not.toMatch(/great to see|avenue we could explore/i);
  }
  expect(content.paper.authors).toBe("Chen, Henning, Matteussi, Rabiser");
  expect(content.paper.venue).toBe("HotCloudPerf @ ICPE '26");
  expect(content.paper.facts).toEqual(["9 parameters", "LHS → simulated annealing → hill climbing", "up to +23 % throughput over default"]);
  expect(content.proposal.venue).toBe("Middleware Doctoral Symposium '21");
  expect(content.proposal.loop).toEqual(["observe", "configure", "reward"]);
});

test("only the callback names the lab's work", () => {
  for (const scene of talk.scenes.filter((s) => s.id !== "4")) {
    expect(JSON.stringify(scene), `scene ${scene.id}`).not.toMatch(/Rabiser|Henning|Vogel|ShuffleBench|Chen|Matteussi|Dynatrace/);
  }
});

test("Challenger numbers are the deck's", () => {
  const content = sceneContent<ChallengerContent>("5");
  expect(content.finish).toEqual([
    { cores: 1, vm: 68, container: 49 },
    { cores: 2, vm: 47, container: 31 },
    { cores: 4, vm: 32, container: 27 },
    { cores: 8, vm: 26, container: 24 },
  ]);
  expect(content.old.parts).toEqual(["RPC", "PostgreSQL", "participants' own VMs"]);
  expect(content.new.parts).toEqual(["REST", "MongoDB", "containers on Kubernetes"]);
  expect(content.outcomes).toContain("challenge2025.debs.org");
});

test("AIRel's benchmark numbers are the draft's", () => {
  const content = sceneContent<AirelContent>("6");
  expect(content.bench.order).toEqual([1, 2, 3, 4, 4, 3, 2, 1]);
  expect(content.bench.total_min).toEqual([17.6, 15.4, 14.9, 14.0]);
  expect(content.bench.wait_s).toEqual([11, 18, 25, 31]);
  expect(content.bench.saved).toBe("−21 %");
  expect(content.bench.note).toContain("two runs per setting, ≤ 43 s apart");
  expect(content.bench.label).toBe("the GPU behind AIRel's local tier");
  expect(content.verdicts).toEqual(["met", "partial", "not met"]);
  expect(content.grounding.filter((line) => !line.supported)).toHaveLength(1);
});

test("the close links to GitHub, Scholar and the homepage, and the talk names no e-mail", () => {
  const content = sceneContent<CloseContent>("7");
  expect(content.links).toEqual([
    { label: "GitHub", url: "https://github.com/jawadtahir" },
    { label: "Google Scholar", url: "https://scholar.google.com/citations?user=7bbJS58AAAAJ" },
    { label: "Homepage", url: "https://jawadtahir.de" },
  ]);
  expect(content.joined).toBe("reliable benchmarking · stream processing · cloud-native systems");
  expect(JSON.stringify(talk)).not.toMatch(/instagram|@gmail|mailto|120th/i);
});
