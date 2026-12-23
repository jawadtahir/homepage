// The talk page's model (src/lib/talk.ts), tested directly: pure functions, no page. The data
// tests pin the values the talk shows to the ones in the design (docs/superpowers/specs/
// 2026-12-21-jku-talk-design.md), so a slip in src/data/jku.yaml fails here.
import { expect, test } from "@playwright/test";
import { type AirelContent, type CloseContent, type ChallengerContent, type ConfigContent, beatFromHash, beatIds, isShown, litThreads, sceneContent, step, talk, type DaisytunerContent, type JourneyContent, type PgvalContent, type TalkScene } from "../src/lib/talk";
import { AGENT, annealing, failureCost, PEAK, samples, throughput } from "../src/lib/config-map";

const scenes = [
  { id: "0", title: "T", threads: [], beats: [{ id: "0.1" }, { id: "0.2" }], content: {} },
  { id: "3", title: "P", threads: ["ds", "bench"], beats: [{ id: "3.5a" }, { id: "3.5b", threads: ["ds"] }], content: {} },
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
  expect(litThreads(scenes, "3.5a")).toEqual(["ds", "bench"]);
  expect(litThreads(scenes, "3.5b")).toEqual(["ds"]);
});

test("the real talk has the agreed scenes and beats", () => {
  expect(talk.scenes.map((s) => s.id)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7"]);
  expect(talk.scenes.map((s) => s.beats.length)).toEqual([2, 7, 8, 10, 5, 13, 5, 1]);
  expect(beatIds(talk.scenes)).toContain("3.5b");
  expect(talk.threads.map((t) => t.label)).toEqual(["distributed systems", "performance benchmarking", "cloud-native systems", "GenAI / ML"]);
});

test("each scene lights the threads the owner chose", () => {
  const all = ["ds", "bench", "cloud", "ai"];
  const lit = (id: string) => litThreads(talk.scenes, id);
  expect(["1.1", "1.7", "2.1a", "6.1", "6.5", "7.1"].map(lit)).toEqual(Array(6).fill(all));
  for (const id of ["1.2", "1.3", "3.1", "5.1"]) expect(lit(id), id).toEqual(["ds", "bench", "cloud"]);
  expect(lit("1.4")).toEqual(["ds", "bench"]);
  expect(lit("1.5")).toEqual(["ds", "ai"]);
  expect(lit("4.1")).toEqual(["ds", "ai"]);
});

test("the title's subtitle and threads", () => {
  expect(sceneContent<{ subtitle: string }>("0").subtitle).toBe("Researcher & Software Engineer");
});

test("journey data is latest first and makes no ranking claim", () => {
  const content = sceneContent<JourneyContent>("1");
  expect(content.stops.map((s) => s.city)).toEqual(["Darmstadt", "Munich", "New York", "Toronto", "Munich", "Lahore"]);
  expect(content.stops.map((s) => s.beat)).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"]);
  // 9 papers: publications.yaml lists 10 entries, one of them the PhD thesis.
  expect(content.summary).toEqual(["13 years · research, industry, academia", "9 papers at venues like VLDB, Middleware, DataEd and DEBS"]);
  expect(JSON.stringify(content)).not.toMatch(/120th|cited/);
  expect(content.stops.map((s) => [s.heading, s.role])).toEqual([
    ["Daisytuner", "Distributed Systems Engineer"],
    ["TU Munich", "Scientific Researcher"],
    ["IBM T.J. Watson Research Center", "Visiting Researcher"],
    ["University of Toronto", "Visiting Graduate Student"],
    ["Munich, Pre-PhD", "Software Engineer, Intel"],
    ["Lahore, early career", "Software Engineer, NETSOL"],
  ]);
  // The city is on the map, so no card opens with it but the pre-PhD and Lahore ones (no single employer).
  for (const stop of content.stops.slice(0, 4)) expect(stop.heading.startsWith(stop.city), stop.heading).toBe(false);
  expect(content.stops[1].lines).toContain("Co-chair, ACM DEBS Grand Challenge, 2021–2026");
  // pTA's numbers are from its paper (DataEd '23): staff workload −75 % across TUM and Toronto.
  expect(content.stops[3].lines.join(" ")).toMatch(/at least 75 %/);
  // Lahore's degrees are spelled out, each with its university.
  expect(content.stops[5].lines).toEqual(["4 years in industry", "MS in Computer Science, LUMS", "BS in Computer Engineering, UET"]);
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
  expect(content.headings[0]).toEqual({ beat: "2.1a", text: "A compiler that makes code faster" });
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
    expect(fault.throughput).toBe("3–7 % lower");
    expect(fault.cost).toBe("2–4 s");
  }
  expect(shortDelay.latency).toBe("up to 11×");
  expect(shortDelay.cost).toBe("27–29 s");
  expect(content.timeline.marks.map((m) => m.t)).toEqual(["T0", "T1", "T2", "T3", "T4"]);
  expect(content.timeline.phases).toEqual(["control", "failure", "recovery"]);
  expect(content.cards.map((card) => card.text)).toContain("github.com/jawadtahir/DSPF-BM");
  expect(content.architecture.flow).toEqual(["data generator", "source", "Kafka Streams", "sink"]);
  expect(content.architecture.checks).toEqual(["oracle", "PG validation", "performance calculator"]);
  // The repo's Infra/ folder: Terraform for AWS and OpenNebula, Ansible to set the machines up.
  expect(content.rigor.at(-1)).toBe("reproducible on AWS or OpenNebula (Terraform + Ansible)");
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
  // From the paper (arXiv 2603.04027, §4.2): hill climbing brought no noticeable gain, so it gets no number.
  expect(content.paper.steps.map((step) => `${step.name}: ${step.result}`)).toEqual([
    "Latin Hypercube Sampling: 30 samples, 18 stopped early",
    "simulated annealing: finds the best region",
    "hill climbing: fine-tuning",
  ]);
  expect(content.paper.gain).toBe("up to +23 % throughput over default");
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
  expect(content.old.parts).toEqual(["gRPC", "PostgreSQL", "our infrastructure: one VM per team"]);
  expect(content.new.parts).toEqual(["REST", "MongoDB", "our infrastructure: containers on Kubernetes"]);
  // Every pain has its fix.
  const { api, store, runtime, faults } = content.old.pains;
  for (const pain of [api, store, ...runtime]) expect(pain.red && pain.green).toBeTruthy();
  expect(faults.tested).toBeTruthy();
  expect(content.old.setup).toEqual(["ssh", "install", "deploy"]);
  // No URL on 5.6, just the two outcomes.
  expect(content.outcomes).toEqual(["better resource utilisation", "more participants"]);
});

test("AIRel's benchmark numbers are the draft's", () => {
  const content = sceneContent<AirelContent>("6");
  expect(content.bench.total_min).toEqual([17.6, 15.4, 14.9, 14.0]);
  expect(content.bench.wait_s).toEqual([11, 18, 25, 31]);
  expect(content.bench.saved).toBe("−21 % total time");
  expect(content.bench.note).toContain("run order 1-2-3-4-4-3-2-1");
  expect(content.bench.note).toContain("two runs per setting, ≤ 43 s apart");
  expect(content.bench.label).toBe("the GPU behind AIRel's local tier");
  expect(content.requirements.map((r) => r.verdict)).toEqual(["met", "met", "partial", "not met"]);
  expect(content.grounding.filter((line) => !line.supported)).toHaveLength(1);
});

test("the close links to GitHub, Scholar and the homepage, and the talk names no e-mail", () => {
  const content = sceneContent<CloseContent>("7");
  expect(content.links).toEqual([
    { label: "Homepage", url: "https://jawadtahir.de" },
    { label: "Google Scholar", url: "https://scholar.google.com/citations?user=7bbJS58AAAAJ" },
    { label: "GitHub", url: "https://github.com/jawadtahir" },
  ]);
  expect(content.joined).toBe("distributed systems · performance benchmarking · cloud-native systems · GenAI / ML");
  expect(JSON.stringify(talk)).not.toMatch(/instagram|@gmail|mailto|120th/i);
});

test("scene 4's landscape: a Latin Hypercube, one walk to the peak, an agent good on both goals", () => {
  const drawn = samples();
  expect(new Set(drawn.map((p) => p.x)).size).toBe(30);
  expect(new Set(drawn.map((p) => p.y)).size).toBe(30);
  expect(drawn.filter((p) => p.stopped)).toHaveLength(18);
  const walks = annealing(drawn);
  expect(walks).toHaveLength(6);
  // The winning walk has a visible way to climb: a fifth of the map or more.
  expect(Math.hypot(walks[0][0].x - PEAK.x, walks[0][0].y - PEAK.y)).toBeGreaterThan(0.2);
  const ends = walks.map((walk) => throughput(walk.at(-1)!));
  expect(ends[0]).toBeCloseTo(throughput(PEAK), 2);
  expect(Math.max(...ends.slice(1))).toBeLessThan(ends[0]);
  // Annealing accepts worse steps on the way.
  expect(walks.some((walk) => walk.some((p, i) => i > 0 && throughput(p) < throughput(walk[i - 1])))).toBe(true);
  const chosen = AGENT.at(-1)!;
  expect(throughput(chosen)).toBeGreaterThan(0.75);
  expect(failureCost(chosen)).toBeLessThan(0.15);
});
