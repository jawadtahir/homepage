// The stack's content, checked in site.yaml itself: six layers, one story each (two for the
// platform), told in
// generic terms and with only claims the CV and the code back. No page is needed.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parse } from "yaml";
import type { Site } from "../src/lib/data";
import { BANNED } from "./helpers/terms";

const site = parse(readFileSync("src/data/site.yaml", "utf8")) as Site;
const layer = (id: string) => site.stack.find((l) => l.id === id)!;

test("every layer tells its stories", () => {
  expect(site.stack.map((l) => l.id)).toEqual(["product", "ai", "data", "platform", "network", "hardware"]);
  expect(site.stack.map((l) => l.stories.length)).toEqual([1, 1, 1, 2, 1, 1]);
  for (const l of site.stack) {
    for (const story of l.stories) {
      expect(["built", "researched"]).toContain(story.kind);
      expect(story.title?.trim(), `${l.id}: title`).toBeTruthy();
      expect(story.intro?.trim(), `${l.id}: intro`).toBeTruthy();
      expect(story.beats.length, `${l.id}: ${story.title}`).toBeGreaterThanOrEqual(3);
      expect(story.beats.length, `${l.id}: ${story.title}`).toBeLessThanOrEqual(6);
      for (const beat of story.beats) expect(beat.trim()).toBeTruthy();
    }
  }
});

test("the kinds follow the spec", () => {
  expect(site.stack.map((l) => l.stories.map((s) => s.kind))).toEqual([
    ["built"], ["built"], ["researched"], ["researched", "researched"], ["researched"], ["built"],
  ]);
});

test("researched stories name a venue and link to it", () => {
  for (const l of site.stack) {
    for (const story of l.stories.filter((s) => s.kind === "researched")) {
      expect(story.venue?.trim(), story.title).toBeTruthy();
      expect(story.link?.url, story.title).toMatch(/^https:\/\//);
    }
  }
});

test("figures and beats use generic terms", () => {
  for (const l of site.stack) {
    for (const story of l.stories) expect(`${story.title} ${story.beats.join(" ")}`, story.title).not.toMatch(BANNED);
  }
});

test("the stack keeps its claims sized-free", () => {
  const text = JSON.stringify(site.stack);
  expect(text).not.toMatch(/\b\d+\s*(GB|CPU|cores?|nodes?|workers?|machines?|networks?|GPUs)\b/i);
  expect(text).not.toMatch(/wireguard|case study|under my desk/i);
  expect(text).not.toMatch(/\bGPUs\b/);
  expect(text).not.toMatch(/GPU (workers|machines|nodes)/i); // one GPU worker, not a fleet
});

test("the hero has no ticker lines", () => {
  for (const l of site.stack) expect(l, l.id).not.toHaveProperty("ticker");
  expect(site.intro).not.toHaveProperty("return_step");
});

test("the AI pipeline is the real one", () => {
  expect(layer("ai").stories[0].beats.join(" ")).toMatch(/meaning.*keyword.*fused.*reranker.*gap.*LLM.*[Gg]rounding/s);
});

test("PGVal's throughput stays down until the worker restarts", () => {
  const beats = layer("data").stories[0].beats.join(" ");
  expect(beats).toMatch(/crash/);
  expect(beats).toMatch(/restarts/);
});

test("teaching lives in the journey", () => {
  const researcher = site.chapters.flatMap((c) => c.entries).find((e) => e.title === "Scientific Researcher");
  expect(researcher?.note).toContain("Cloud Databases");
});

test("each layer tells the story agreed for it", () => {
  expect(site.stack.map((l) => l.stories.map((s) => s.title))).toEqual([
    ["Building and shipping AIRel, end to end"],
    ["A RAG pipeline: evidence first, then words"],
    ["Do stream processors keep their promises?"],
    ["Challenger: benchmarking distributed systems on a shared cluster", "pTA: my programmable teaching assistant"],
    ["What a network fault does to a message broker"],
    ["A cloud goes down; the cluster stays up"],
  ]);
});

test("the AI story points to the blog for more", () => {
  expect(layer("ai").stories[0].link).toEqual({ label: "Read the blog", url: site.links.blog });
});

test("the headline and the availability line", () => {
  expect(site.intro.headline).toBe("I study failure in distributed systems, and build AI stacks that survive it.");
  expect(site.intro.headline_mark).toBe("survive it");
  expect(site.intro.headline).toContain(site.intro.headline_mark);
  // Not limited to one city, and open to forward-deployed and consulting work.
  for (const line of [site.availability, site.contact_line, site.description]) expect(line).not.toMatch(/Munich/);
  expect(site.availability).toMatch(/FDE/);
  expect(site.availability).toMatch(/consulting/);
  // Open worldwide, and to research roles too (2026-12-08).
  expect(site.availability).toMatch(/research/);
  expect(site.availability).toMatch(/worldwide/);
  expect(site.availability).not.toMatch(/remote or on-site/);
  expect(site.contact_line).toMatch(/research/);
  expect(site.links.cv).toBe("https://cv.jawadtahir.de/");
});

test("story links say what they lead to, briefly", () => {
  const labels = site.stack.flatMap((layer) => layer.stories.flatMap((s) => (s.link ? [s.link.label] : [])));
  expect(labels).toEqual(["Try AIRel", "Read the blog", "Read the paper", "Read the paper", "Read the paper", "Read the paper"]);
});

const KAFKA_DOI = "https://doi.org/10.1145/3491086.3492470";

test("the network story and the publications link to the Kafka paper itself", () => {
  expect(layer("network").stories[0].link?.url).toBe(KAFKA_DOI);
  const pubs = parse(readFileSync("src/data/publications.yaml", "utf8")) as { title: string; url: string }[];
  expect(pubs.find((p) => p.title === "Benchmarking Apache Kafka under Network Faults")?.url).toBe(KAFKA_DOI);
});

test("the agreed copy of the 2026-12-08 round", () => {
  const product = layer("product").stories[0].beats;
  expect(product).toContain("A push to GitHub queues the job.");
  expect(product.join(" ")).toMatch(/runs the integration tests/);
  expect(product.join(" ")).toMatch(/rolls out with zero downtime/);
  expect(product.at(-1)).toBe("From local to prod, with no friction.");
  const ai = layer("ai").stories[0];
  expect(ai.intro).toMatch(/cites/);
  expect(ai.beats[0]).toBe("The requirements are extracted from the job ad.");
  expect(ai.beats[1]).toMatch(/^Each requirement is searched two ways.*Meaning catches/);
  const data = layer("data").stories[0];
  expect(data.intro).toMatch(/Apache Flink and Kafka Streams/);
  expect(data.beats[0]).toMatch(/data source.*data sink/);
  const [challenger, pta] = layer("platform").stories;
  expect(challenger.intro).toMatch(/international programming competition/);
  expect(challenger.beats.join(" ")).toMatch(/Kubernetes cluster/);
  expect(pta.intro).toMatch(/Cloud Databases.*University of Toronto/s);
  expect(layer("hardware").stories[0].intro).toMatch(/every app on this page/);
});
